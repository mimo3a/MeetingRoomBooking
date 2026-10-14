import { ApiError, apiFetch } from '@/api/client';
import type { Tag } from '@/api/rooms';

/**
 * Raum aus der Admin-Liste (`GET /admin/rooms`): alle Räume, auch deaktivierte. Nur die Felder,
 * die das Frontend bisher braucht; die Antwort enthält mehr (siehe `RoomResponse` im Backend).
 */
export interface AdminRoom {
  id: number;
  name: string;
  buildingName: string;
  floorName: string;
  active: boolean;
  tags: Tag[];
}

/** Fehlerantwort des Backends (Problem Details, RFC 9457); `errors` nur bei 400: Feld → Meldung. */
export interface Problem {
  status?: number;
  title?: string;
  detail?: string;
  errors?: Record<string, string>;
}

export async function fetchAdminRooms(): Promise<AdminRoom[]> {
  const rooms = await apiFetch<unknown>('/admin/rooms');
  // Eine Liste, kein Seitenobjekt wie bei der Raumsuche (`GET /rooms`). Ändert sich das Format,
  // fehlt die Zählung mit Hinweis, statt die Seite beim Zählen abstürzen zu lassen.
  if (!Array.isArray(rooms)) throw new Error('GET /admin/rooms lieferte keine Liste.');
  return rooms as AdminRoom[];
}

/** Neuer Tag; das Backend legt ihn immer als nicht vordefiniert an. */
export function createTag(name: string): Promise<Tag> {
  return apiFetch<Tag>('/admin/tags', { method: 'POST', body: JSON.stringify({ name }) });
}

export function renameTag(id: number, name: string): Promise<Tag> {
  return apiFetch<Tag>(`/admin/tags/${id}`, { method: 'PUT', body: JSON.stringify({ name }) });
}

/** Löscht den Tag; die Datenbank entfernt ihn dabei aus allen Räumen (auch deaktivierten). */
export function deleteTag(id: number): Promise<void> {
  return apiFetch<void>(`/admin/tags/${id}`, { method: 'DELETE' });
}

/** Meldung des Backends zu einem Feld aus einer 400-Antwort, sonst `undefined`. */
export function fieldError(error: unknown, field: string): string | undefined {
  if (!(error instanceof ApiError) || error.status !== 400) return undefined;
  const body = error.body as Problem | undefined;
  return body?.errors?.[field];
}
