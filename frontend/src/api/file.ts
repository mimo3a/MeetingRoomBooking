import { API_BASE_URL, API_TIMEOUT_MS, ApiError, signOutIfCurrent } from '@/api/client';
import { tokenStore } from '@/auth/tokenStore';

/*
 * Dateien aus der API (CSV-Export der Statistik, INT-40). Eigene Datei statt in `client.ts`: Nur
 * die Statistik lädt Dateien, so bleibt der Code aus dem Startpaket.
 */

/** Eine Datei aus der API: Inhalt und der Name, den der Server vorschlägt (`null` ohne Angabe). */
export interface ApiFile {
  blob: Blob;
  filename: string | null;
}

/**
 * Lädt eine Datei mit Token, Zeitlimit und Abmelden bei 401 wie `apiFetch`, aber als Blob: Ein
 * einfacher Link schickte keinen Bearer-Token mit. Fehler kommen als Problem Details und werden wie
 * bei `apiFetch` zu einem `ApiError`.
 */
export async function apiFetchFile(path: string, accept: string): Promise<ApiFile> {
  const token = tokenStore.get();
  const response = await fetch(`${API_BASE_URL}${path}`, {
    signal: AbortSignal.timeout?.(API_TIMEOUT_MS),
    headers: {
      // Problem Details mit erlauben, sonst kann Spring einen Fehler nicht als JSON schicken (406)
      Accept: `${accept}, application/problem+json`,
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });
  if (!response.ok) {
    const text = await response.text();
    let body: unknown;
    try {
      body = text ? JSON.parse(text) : undefined;
    } catch {
      body = text;
    }
    if (response.status === 401) signOutIfCurrent(token);
    throw new ApiError(response.status, body);
  }
  return {
    blob: await response.blob(),
    filename: filenameFrom(response.headers.get('Content-Disposition')),
  };
}

/**
 * Dateiname aus `Content-Disposition` (`attachment; filename="statistik.csv"`, auch `filename*`
 * mit UTF-8). Pfadteile fallen weg, damit kein Name aus der Antwort ein Verzeichnis vorgibt.
 */
export function filenameFrom(header: string | null): string | null {
  if (!header) return null;
  const encoded = /filename\*\s*=\s*utf-8''([^;]+)/i.exec(header)?.[1];
  let name: string | undefined;
  if (encoded) {
    try {
      name = decodeURIComponent(encoded.trim());
    } catch {
      name = undefined;
    }
  }
  name ??=
    /filename\s*=\s*"([^"]*)"/i.exec(header)?.[1] ?? /filename\s*=\s*([^;\s]+)/i.exec(header)?.[1];
  const base = name?.split(/[/\\]/).pop()?.trim();
  return base || null;
}
