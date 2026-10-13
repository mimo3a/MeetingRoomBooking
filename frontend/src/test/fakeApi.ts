import { vi } from 'vitest';
import type { Role, User } from '@/auth/types';

export const users: Record<Role, User> = {
  ADMIN: { id: 1, name: 'Admin Demo', email: 'admin@demo.mci.local', role: 'ADMIN' },
  USER: { id: 2, name: 'Lena Lehrende', email: 'lena@demo.mci.local', role: 'USER' },
  STUDENT: { id: 4, name: 'Sara Studentin', email: 'sara@demo.mci.local', role: 'STUDENT' },
};

export function json(status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

/** Wie fetch bei fehlender Verbindung: kein Response, das Promise wird abgelehnt. */
export function networkError(): Promise<never> {
  return Promise.reject(new TypeError('Failed to fetch'));
}

type FakeAnswer = Response | undefined | Promise<Response | undefined>;
type FakeHandler = (request: { url: string; init?: RequestInit; headers: Headers }) => FakeAnswer;

/** Eigene Antworten je Route. Gibt ein Handler `undefined` zurück, gilt die Standardantwort. */
export interface FakeApiOverrides {
  login?: FakeHandler;
  me?: FakeHandler;
  /** Alle übrigen Pfade (Standard: 404). */
  other?: FakeHandler;
}

/**
 * Ersetzt fetch durch ein kleines Backend: Login mit Passwort „demo1234“ für die drei Testnutzer,
 * `/me` mit gültigem Token „token-<id>“, sonst 401. Mit `overrides` lassen sich einzelne Routen
 * für Fehlerfälle ersetzen (5xx, keine Verbindung, verzögerte Antwort).
 */
export function installFakeApi(overrides: FakeApiOverrides = {}) {
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const headers = new Headers(init?.headers);
    const request = { url, init, headers };
    if (url.endsWith('/auth/login')) {
      const override = await overrides.login?.(request);
      if (override) return override;
      const { email, password } = JSON.parse(String(init?.body)) as Record<string, string>;
      const user = Object.values(users).find((u) => u.email === (email ?? '').toLowerCase());
      if (!user || password !== 'demo1234') {
        return json(401, { detail: 'E-Mail oder Passwort ist falsch.' });
      }
      return json(200, {
        accessToken: `token-${user.id}`,
        tokenType: 'Bearer',
        expiresAt: new Date(Date.now() + 3_600_000).toISOString(),
        user,
      });
    }
    if (url.endsWith('/me')) {
      const override = await overrides.me?.(request);
      if (override) return override;
      const token = headers.get('Authorization')?.replace('Bearer ', '');
      const user = Object.values(users).find((u) => token === `token-${u.id}`);
      return user ? json(200, user) : json(401, {});
    }
    return (await overrides.other?.(request)) ?? json(404, {});
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}
