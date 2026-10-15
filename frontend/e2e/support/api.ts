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
