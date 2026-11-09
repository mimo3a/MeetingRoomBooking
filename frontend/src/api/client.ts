import { tokenStore } from '@/auth/tokenStore';
import {
  currentNetworkChoice,
  SIMULATED_LOCATION_HEADER,
  simulatedLocationValue,
} from '@/booking/network';

/** Basis aller Pfade der API; `apiFetch` und Downloads (`api/file.ts`) hängen ihren Pfad an. */
export const API_BASE_URL: string = import.meta.env.VITE_API_BASE_URL ?? '/api/v1';

/**
 * Zeitlimit jeder Anfrage. `fetch` wartet sonst unbegrenzt: Hängt eine Antwort (Captive Portal im
 * WLAN, blockierter Server), blieben die Seiten für immer im Laden-Zustand statt ihre Fehlermeldung
 * mit „Erneut laden“ zu zeigen (Bug INT-80). Türanzeige und Anmeldung setzen kürzere eigene Limits;
 * ein eigenes Signal (etwa das von TanStack Query zum Abbrechen) kommt zum Zeitlimit dazu, statt es
 * zu ersetzen (`withTimeout`).
 */
export const API_TIMEOUT_MS = 20_000;

/** Die Anfrage brach am Zeitlimit ab (`API_TIMEOUT_MS` oder das kürzere der Türanzeige). */
export function isTimeoutError(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'TimeoutError';
}

/**
 * Standard für Wiederholungen aller Abfragen (`main.tsx`): einmal nachfassen, aber nicht nach dem
 * Zeitlimit. Ein Server, der 20 s nicht antwortete, tut es beim zweiten Versuch meist auch nicht;
 * mit Wiederholung stand die Fehlermeldung erst nach rund 41 s da statt nach 20 s. „Erneut laden“
 * bleibt der Weg für einen neuen Versuch, das Polling versucht es ohnehin wieder.
 */
export function retryOnceUnlessTimeout(failureCount: number, error: unknown): boolean {
  return failureCount < 1 && !isTimeoutError(error);
}

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly body: unknown,
  ) {
    super(`API-Fehler ${status}`);
    this.name = 'ApiError';
  }
}

let onUnauthorized: (() => void) | null = null;

/** Wird aufgerufen, wenn die API ein Token ablehnt (abgelaufen, ungültig). Setzt der AuthProvider. */
export function setUnauthorizedHandler(handler: (() => void) | null) {
  onUnauthorized = handler;
}

/**
 * Nach einem 401 auf eine Anfrage mit `token`: abmelden, solange es noch das aktuelle ist. Eine
 * späte Antwort auf ein altes Token darf eine neuere Anmeldung nicht beenden. Auch für Anfragen
 * außerhalb von `apiFetch` (Downloads, `api/file.ts`).
 */
export function signOutIfCurrent(token: string | null) {
  if (token && tokenStore.get() === token) onUnauthorized?.();
}

/**
 * Das Signal einer Anfrage: das eigene des Aufrufers und das Zeitlimit, was zuerst abbricht. Bis
 * INT-25 ersetzte ein eigenes Signal das Zeitlimit; die Vorschau der Alternativen (TanStack reicht
 * sein Signal zum Abbrechen weiter) stand dann bei einem hängenden Server für immer auf „werden
 * gesucht“. Browser ohne `AbortSignal.any` behalten nur das eigene Signal, ohne
 * `AbortSignal.timeout` warten sie wie bisher.
 */
function withTimeout(signal: AbortSignal | null | undefined): AbortSignal | undefined {
  const timeout = AbortSignal.timeout?.(API_TIMEOUT_MS);
  if (!signal) return timeout;
  if (!timeout || typeof AbortSignal.any !== 'function') return signal;
  return AbortSignal.any([signal, timeout]);
}

export interface ApiFetchOptions {
  /** `false` für Anfragen ohne Sitzung (Login): kein Bearer-Token, ein 401 meldet niemanden ab. */
  auth?: boolean;
}

/**
 * Dünner Wrapper um fetch: Basis-URL, JSON, Bearer-Token, Fehler als ApiError.
 * Ein 401 auf eine Anfrage mit Token meldet den Nutzer ab, solange dieses Token noch das aktuelle ist.
 *
 * Jede Anfrage trägt den simulierten Standort aus dem Standort-Dialog als Header
 * `X-Simulated-Location` (`building:<id>` oder `remote`, INT-29); ohne Wahl und für ein Gebäude, das
 * es nicht mehr gibt, `remote` (`booking/network.ts`). Ausgewertet wird er beim Buchen
 * (Mindestvorlauf); an einer Stelle gesetzt, damit keine Anfrage ihn vergisst.
 */
export async function apiFetch<T>(
  path: string,
  init: RequestInit = {},
  { auth = true }: ApiFetchOptions = {},
): Promise<T> {
  const token = auth ? tokenStore.get() : null;
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    signal: withTimeout(init.signal),
    headers: {
      Accept: 'application/json',
      ...(init.body ? { 'Content-Type': 'application/json' } : {}),
      [SIMULATED_LOCATION_HEADER]: simulatedLocationValue(currentNetworkChoice()),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...init.headers,
    },
  });

  const text = await response.text();
  let body: unknown;
  try {
    body = text ? JSON.parse(text) : undefined;
  } catch {
    body = text;
  }

  if (!response.ok) {
    if (response.status === 401) signOutIfCurrent(token);
    throw new ApiError(response.status, body);
  }
  return body as T;
}
