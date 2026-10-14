import { vi } from 'vitest';
import type { Building, Room, Tag } from '@/api/rooms';
import type { Role, User } from '@/auth/types';

export const users: Record<Role, User> = {
  ADMIN: { id: 1, name: 'Admin Demo', email: 'admin@demo.mci.local', role: 'ADMIN' },
  USER: { id: 2, name: 'Lena Lehrende', email: 'lena@demo.mci.local', role: 'USER' },
  STUDENT: { id: 4, name: 'Sara Studentin', email: 'sara@demo.mci.local', role: 'STUDENT' },
};

const beamer: Tag = { id: 1, name: 'Beamer', predefined: true };
const video: Tag = { id: 2, name: 'Videokonferenz', predefined: true };
const whiteboard: Tag = { id: 3, name: 'Whiteboard', predefined: true };

export const tags: Tag[] = [beamer, video, whiteboard];

export const buildings: Building[] = [
  { id: 1, name: 'MCI I', address: 'Universitätsstraße 15' },
  { id: 4, name: 'MCI IV', address: 'Maximilianstraße 2' },
];

export const rooms: Room[] = [
  {
    id: 11,
    name: 'I-1.04 Meeting',
    buildingId: 1,
    buildingName: 'MCI I',
    floorId: 101,
    floorLevel: 1,
    floorName: '1. Obergeschoss',
    seats: 8,
    accessible: true,
    walkMinutes: 4,
    tags: [beamer, video],
    status: 'FREE',
  },
  {
    id: 12,
    name: 'I-2.01 Konferenz',
    buildingId: 1,
    buildingName: 'MCI I',
    floorId: 102,
    floorLevel: 2,
    floorName: '2. Obergeschoss',
    seats: 20,
    accessible: true,
    walkMinutes: 6,
    tags: [beamer, video, whiteboard],
    status: 'OCCUPIED',
  },
  {
    id: 41,
    name: 'IV-0.01 Altbau Salon',
    buildingId: 4,
    buildingName: 'MCI IV',
    floorId: 400,
    floorLevel: 0,
    floorName: 'Erdgeschoss',
    seats: 10,
    accessible: false,
    walkMinutes: 9,
    tags: [beamer],
    status: 'RESERVED',
  },
];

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
type FakeHandler = (request: { url: URL; init?: RequestInit; headers: Headers }) => FakeAnswer;

/** Eigene Antworten je Route. Gibt ein Handler `undefined` zurück, gilt die Standardantwort. */
export interface FakeApiOverrides {
  login?: FakeHandler;
  me?: FakeHandler;
  /** Alle übrigen Pfade (Standard: Gebäude, Tags und Raumsuche, sonst 404). */
  other?: FakeHandler;
}

/** Raumsuche wie im Backend: alle Filter optional und kombiniert; das Zeitfenster filtert hier nicht. */
function searchRooms(query: URLSearchParams) {
  const building = query.get('building');
  const minSeats = Number(query.get('minSeats') ?? 0);
  const tagIds = (query.get('tags') ?? '').split(',').filter(Boolean).map(Number);
  const content = rooms.filter(
    (room) =>
      (!building || room.buildingId === Number(building)) &&
      room.seats >= minSeats &&
      tagIds.every((id) => room.tags.some((tag) => tag.id === id)) &&
      (query.get('accessible') !== 'true' || room.accessible),
  );
  return { content, page: 0, size: 100, totalElements: content.length, totalPages: 1 };
}

/**
 * Ersetzt fetch durch ein kleines Backend: Login mit Passwort „demo1234“ für die drei Testnutzer,
 * `/me` mit gültigem Token „token-<id>“ (sonst 401), dazu Gebäude, Tags und die Raumsuche. Mit
 * `overrides` lassen sich einzelne Routen für Fehlerfälle ersetzen (5xx, keine Verbindung,
 * verzögerte Antwort).
 */
export function installFakeApi(overrides: FakeApiOverrides = {}) {
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input), 'http://localhost');
    const headers = new Headers(init?.headers);
    const request = { url, init, headers };
    if (url.pathname.endsWith('/auth/login')) {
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
    if (url.pathname.endsWith('/me')) {
      const override = await overrides.me?.(request);
      if (override) return override;
      const token = headers.get('Authorization')?.replace('Bearer ', '');
      const user = Object.values(users).find((u) => token === `token-${u.id}`);
      return user ? json(200, user) : json(401, {});
    }
    const override = await overrides.other?.(request);
    if (override) return override;
    if (url.pathname.endsWith('/buildings')) return json(200, buildings);
    if (url.pathname.endsWith('/tags')) return json(200, tags);
    if (url.pathname.endsWith('/rooms')) return json(200, searchRooms(url.searchParams));
    return json(404, {});
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}
