import { tokenStore } from '@/auth/tokenStore';

const baseUrl = import.meta.env.VITE_API_BASE_URL ?? '/api/v1';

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
 * Dünner Wrapper um fetch: Basis-URL, JSON, Bearer-Token, Fehler als ApiError.
 * Ein 401 auf eine Anfrage mit Token meldet den Nutzer ab.
 */
export async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = tokenStore.get();
  const response = await fetch(`${baseUrl}${path}`, {
    ...init,
    headers: {
      Accept: 'application/json',
      ...(init.body ? { 'Content-Type': 'application/json' } : {}),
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
    if (response.status === 401 && token) {
      onUnauthorized?.();
    }
    throw new ApiError(response.status, body);
  }
  return body as T;
}
