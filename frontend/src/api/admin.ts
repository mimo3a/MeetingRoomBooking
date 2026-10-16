import { ApiError, apiFetch } from '@/api/client';
import type { Tag } from '@/api/rooms';

/** Wochentage wie `java.time.DayOfWeek` im Backend, Montag zuerst (ISO 8601). */
export const WEEKDAYS = [
  'MONDAY',
  'TUESDAY',
  'WEDNESDAY',
  'THURSDAY',
  'FRIDAY',
  'SATURDAY',
  'SUNDAY',
] as const;
export type Weekday = (typeof WEEKDAYS)[number];

/**
 * Öffnungszeit an einem Wochentag (`OpeningHoursDto`). Kein Eintrag für einen Tag heißt beim
 * Gebäude „geschlossen“, beim Raum „wie das Gebäude“. Zeiten kommen als „07:00“ oder „07:00:00“
 * (Jackson, `LocalTime`) und gehen als „07:00“ zurück.
 */
export interface OpeningHours {
  weekday: Weekday;
  open: string;
  close: string;
}

/** Zugangsart (`AccessType`), siehe CLAUDE.md „Zugangsarten pro Raum“. */
export type AccessType = 'DIGITAL' | 'KEYBOX' | 'OPEN';
/** Anzeigegerät im Raum (`DisplayType`). */
export type DisplayType = 'NONE' | 'SCREEN' | 'PROJECTOR' | 'INTERACTIVE_DISPLAY';
/** Himmelsrichtung der Fensterseite (`Orientation`). */
export type Orientation = 'N' | 'NE' | 'E' | 'SE' | 'S' | 'SW' | 'W' | 'NW';

/** Stockwerk (`FloorResponse`); `name` darf fehlen, dann zählt nur die Ebene. */
export interface AdminFloor {
  id: number;
  buildingId: number;
  level: number;
  name: string | null;
}

/** Gebäude aus `GET /admin/buildings` (`BuildingResponse`): auch deaktivierte, mit Stockwerken. */
export interface AdminBuilding {
  id: number;
  name: string;
  address: string | null;
  active: boolean;
  floors: AdminFloor[];
  openingHours: OpeningHours[];
}

/**
 * Raum aus der Admin-Liste (`GET /admin/rooms`, `RoomResponse`): alle Räume, auch deaktivierte,
 * mit Boxcode. `openingHours` sind nur die abweichenden Zeiten des Raums.
 */
export interface AdminRoom {
  id: number;
  name: string;
  buildingId: number;
  buildingName: string;
  floorId: number;
  floorLevel: number;
  floorName: string | null;
  seats: number;
  doors: number;
  displayType: DisplayType;
  hasVentilation: boolean;
  hasShading: boolean;
  orientation: Orientation | null;
  accessible: boolean;
  walkMinutes: number;
  accessType: AccessType;
  studentBookable: boolean;
  keyPickupInfo: string | null;
  /** Fehlt, wenn kein Boxcode hinterlegt ist (`@JsonInclude(NON_NULL)`). */
  keyboxPin?: string;
  active: boolean;
  tags: Tag[];
  openingHours: OpeningHours[];
}

/** `BuildingRequest`: PUT ersetzt das Gebäude vollständig, auch die Öffnungszeiten. */
export interface BuildingRequest {
  name: string;
  address: string | null;
  active: boolean;
  openingHours: OpeningHours[];
}

/** `FloorRequest`: das Gebäude lässt sich nach dem Anlegen nicht mehr ändern. */
export interface FloorRequest {
  buildingId: number;
  level: number;
  name: string | null;
}

/**
 * `RoomRequest`: PUT ersetzt den Raum vollständig. Fehlende `tagIds` oder `openingHours` hießen
 * „keine“, deshalb schickt das Formular immer alles mit.
 */
export interface RoomRequest {
  floorId: number;
  name: string;
  seats: number;
  doors: number;
  displayType: DisplayType;
  hasVentilation: boolean;
  hasShading: boolean;
  orientation: Orientation | null;
  accessible: boolean;
  walkMinutes: number;
  accessType: AccessType;
  studentBookable: boolean;
  keyPickupInfo: string | null;
  /** Nur bei KEYBOX; sonst `null`, das Backend lehnt einen Code bei anderen Zugangsarten ab (400). */
  keyboxPin: string | null;
  active: boolean;
  openingHours: OpeningHours[];
  tagIds: number[];
}

/** Fehlerantwort des Backends (Problem Details, RFC 9457); `errors` nur bei 400: Feld → Meldung. */
export interface Problem {
  status?: number;
  title?: string;
  detail?: string;
  errors?: Record<string, string>;
}

/** Eine Liste, kein Seitenobjekt; ändert sich das Format, gibt es einen Fehler statt eines Absturzes. */
async function fetchList<T>(path: string): Promise<T[]> {
  const list = await apiFetch<unknown>(path);
  if (!Array.isArray(list)) throw new Error(`GET ${path} lieferte keine Liste.`);
  return list as T[];
}

/** Alle Räume, auch deaktivierte; eine Liste, kein Seitenobjekt wie bei der Raumsuche. */
export function fetchAdminRooms(): Promise<AdminRoom[]> {
  return fetchList<AdminRoom>('/admin/rooms');
}

/** Alle Gebäude, auch deaktivierte, mit Stockwerken und Öffnungszeiten. */
export function fetchAdminBuildings(): Promise<AdminBuilding[]> {
  return fetchList<AdminBuilding>('/admin/buildings');
}

function send<T>(method: 'POST' | 'PUT', path: string, body: unknown): Promise<T> {
  return apiFetch<T>(path, { method, body: JSON.stringify(body) });
}

export function createBuilding(request: BuildingRequest): Promise<AdminBuilding> {
  return send('POST', '/admin/buildings', request);
}

export function updateBuilding(id: number, request: BuildingRequest): Promise<AdminBuilding> {
  return send('PUT', `/admin/buildings/${id}`, request);
}

/** Deaktiviert das Gebäude (`active=false`); mit laufenden oder künftigen Buchungen 409. */
export function deactivateBuilding(id: number): Promise<void> {
  return apiFetch<void>(`/admin/buildings/${id}`, { method: 'DELETE' });
}

export function createFloor(request: FloorRequest): Promise<AdminFloor> {
  return send('POST', '/admin/floors', request);
}

export function updateFloor(id: number, request: FloorRequest): Promise<AdminFloor> {
  return send('PUT', `/admin/floors/${id}`, request);
}

/** Löscht das Stockwerk endgültig; mit Räumen (auch deaktivierten) 409. */
export function deleteFloor(id: number): Promise<void> {
  return apiFetch<void>(`/admin/floors/${id}`, { method: 'DELETE' });
}

export function createRoom(request: RoomRequest): Promise<AdminRoom> {
  return send('POST', '/admin/rooms', request);
}

export function updateRoom(id: number, request: RoomRequest): Promise<AdminRoom> {
  return send('PUT', `/admin/rooms/${id}`, request);
}

/** Deaktiviert den Raum (`active=false`), gelöscht wird nie; mit laufenden oder künftigen Buchungen 409. */
export function deactivateRoom(id: number): Promise<void> {
  return apiFetch<void>(`/admin/rooms/${id}`, { method: 'DELETE' });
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

/** Alle Feldmeldungen einer 400-Antwort (`errors`: Feld → Meldung), sonst `undefined`. */
export function fieldErrors(error: unknown): Record<string, string> | undefined {
  if (!(error instanceof ApiError) || error.status !== 400) return undefined;
  const errors = (error.body as Problem | undefined)?.errors;
  return errors && typeof errors === 'object' ? errors : undefined;
}

/** Text der Fehlerantwort (`detail` der Problem Details), sonst `undefined`. */
export function problemDetail(error: unknown): string | undefined {
  if (!(error instanceof ApiError)) return undefined;
  const detail = (error.body as Problem | undefined)?.detail;
  return typeof detail === 'string' && detail.trim() ? detail.trim() : undefined;
}

/**
 * Ob die Meldung des Servers diesen Text nennt, ohne auf Groß- und Kleinschreibung zu achten
 * (Tag-Namen sind ohne sie eindeutig). Damit erkennt die Oberfläche, ob ein 409 den gesendeten Namen
 * meint oder einen anderen Konflikt.
 */
export function detailMentions(error: unknown, text: string): boolean {
  const detail = problemDetail(error);
  return detail !== undefined && detail.toLowerCase().includes(text.toLowerCase());
}

/** Meldung des Backends zu einem Feld aus einer 400-Antwort, sonst `undefined`. */
export function fieldError(error: unknown, field: string): string | undefined {
  return fieldErrors(error)?.[field];
}
