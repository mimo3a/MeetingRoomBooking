import { expect, type APIRequestContext } from '@playwright/test';
import { apiToken, authHeaders } from './auth';
import type { SeedUser } from './seed';

export interface ApiRoom {
  id: number;
  name: string;
  buildingName: string;
  studentBookable: boolean;
  active: boolean;
}

/** ID eines Raums, wie ihn die Raumsuche dieser Person liefert (IDs vergibt die Datenbank). */
export async function roomIdFor(
  request: APIRequestContext,
  user: SeedUser,
  name: string,
): Promise<number> {
  const token = await apiToken(request, user);
  const response = await request.get('/api/v1/rooms', {
    params: { size: 100 },
    headers: authHeaders(token),
  });
  expect(response.status(), 'Raumsuche über die API').toBe(200);
  const { content } = (await response.json()) as { content: ApiRoom[] };
  const room = content.find((candidate) => candidate.name === name);
  expect(room, `Raum „${name}“ in der Raumsuche von ${user.email}`).toBeDefined();
  return room!.id;
}

/** ID eines Gebäudes nach seinem Namen (`GET /api/v1/buildings`, IDs vergibt die Datenbank). */
export async function buildingIdFor(
  request: APIRequestContext,
  user: SeedUser,
  name: string,
): Promise<number> {
  const token = await apiToken(request, user);
  const response = await request.get('/api/v1/buildings', { headers: authHeaders(token) });
  expect(response.status(), 'Gebäude über die API').toBe(200);
  const buildings = (await response.json()) as { id: number; name: string }[];
  const building = buildings.find((candidate) => candidate.name === name);
  expect(building, `Gebäude „${name}“ in der Liste von ${user.email}`).toBeDefined();
  return building!.id;
}

/** Alle Räume aus Sicht der Verwaltung, auch deaktivierte (`GET /api/v1/admin/rooms`). */
export async function adminRooms(request: APIRequestContext, admin: SeedUser): Promise<ApiRoom[]> {
  const token = await apiToken(request, admin);
  const response = await request.get('/api/v1/admin/rooms', { headers: authHeaders(token) });
  expect(response.status(), 'Raumliste der Verwaltung über die API').toBe(200);
  return (await response.json()) as ApiRoom[];
}

/** Deaktiviert einen Raum über die API (`DELETE` setzt `active=false`, gelöscht wird nie). */
export async function deactivateRoom(
  request: APIRequestContext,
  admin: SeedUser,
  id: number,
): Promise<void> {
  const token = await apiToken(request, admin);
  const response = await request.delete(`/api/v1/admin/rooms/${id}`, {
    headers: authHeaders(token),
  });
  expect(response.status(), `Raum ${id} deaktivieren`).toBe(204);
}

/** Eigene Buchung aus `GET /api/v1/bookings/me` (nur die Felder, die die Tests brauchen). */
export interface ApiMyBooking {
  id: number;
  roomId: number;
  roomName: string;
  start: string;
  end: string;
  status: string;
  checkinDeadline: string;
}

/** Eigene Buchungen dieser Person (`GET /api/v1/bookings/me`), alle Status. */
export async function myBookings(
  request: APIRequestContext,
  user: SeedUser,
): Promise<ApiMyBooking[]> {
  const token = await apiToken(request, user);
  const response = await request.get('/api/v1/bookings/me', { headers: authHeaders(token) });
  expect(response.status(), 'Eigene Buchungen über die API').toBe(200);
  return (await response.json()) as ApiMyBooking[];
}

/**
 * Bucht einen Raum über die API (`POST /api/v1/bookings`) wie der Buchungsdialog ohne Simulation
 * des MCI-Netzes (ohne Header `X-Simulated-Location`, Mindestvorlauf 60 Minuten). Vorher storniert
 * sie eigene aktive Buchungen dieses Raums, die sich mit dem Zeitraum überschneiden: Reste eines
 * abgebrochenen Laufs gegen eine bleibende Datenbank.
 */
export async function bookRoom(
  request: APIRequestContext,
  user: SeedUser,
  roomId: number,
  start: Date,
  end: Date,
): Promise<ApiMyBooking> {
  const token = await apiToken(request, user);
  const now = Date.now();
  for (const old of await myBookings(request, user)) {
    const active =
      old.status === 'CHECKED_IN' ||
      (old.status === 'RESERVED' && Date.parse(old.checkinDeadline) > now);
    const overlaps = Date.parse(old.start) < end.getTime() && Date.parse(old.end) > start.getTime();
    if (old.roomId === roomId && active && overlaps) {
      await request.delete(`/api/v1/bookings/${old.id}`, { headers: authHeaders(token) });
    }
  }
  const response = await request.post('/api/v1/bookings', {
    headers: authHeaders(token),
    data: { roomId, start: start.toISOString(), end: end.toISOString() },
  });
  expect(response.status(), `Buchung von Raum ${roomId} über die API`).toBe(201);
  const { id } = (await response.json()) as { id: number };
  const booking = (await myBookings(request, user)).find((candidate) => candidate.id === id);
  expect(booking, `Buchung ${id} unter den eigenen Buchungen`).toBeDefined();
  return booking!;
}
