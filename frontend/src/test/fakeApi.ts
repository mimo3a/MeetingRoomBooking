import { vi } from 'vitest';
import type { Role, User } from '@/auth/types';

export const users: Record<Role, User> = {
  ADMIN: { id: 1, name: 'Admin Demo', email: 'admin@demo.mci.local', role: 'ADMIN' },
  USER: { id: 2, name: 'Lena Lehrende', email: 'lena@demo.mci.local', role: 'USER' },
  STUDENT: { id: 4, name: 'Sara Studentin', email: 'sara@demo.mci.local', role: 'STUDENT' },
};

function json(status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

/**
 * Ersetzt fetch durch ein kleines Backend: Login mit Passwort „demo1234“ für die drei Testnutzer,
 * `/me` mit gültigem Token „token-<id>“, sonst 401.
 */
export function installFakeApi() {
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const headers = new Headers(init?.headers);
    if (url.endsWith('/auth/login')) {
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
      const token = headers.get('Authorization')?.replace('Bearer ', '');
      const user = Object.values(users).find((u) => token === `token-${u.id}`);
      return user ? json(200, user) : json(401, {});
    }
    return json(404, {});
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}
