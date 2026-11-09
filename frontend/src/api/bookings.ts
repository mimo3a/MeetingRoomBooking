import type { QueryClient } from '@tanstack/react-query';
import { ApiError, apiFetch } from '@/api/client';
import type { Problem } from '@/api/admin';
import type { AccessType } from '@/api/rooms';
import type { BookingSeriesRef } from '@/api/series';
import type { BookingStatus } from '@/api/timeline';

/*
 * Buchungen (Backend `booking/BookingController`, `AdminBookingController`; INT-24, INT-26).
 * Typen und Fehler wie in den DTOs von Josef: alle Zeitpunkte als UTC-Text, Regelverstöße als 400
 * mit `errors` an `start` bzw. `end` (lesen mit `fieldError` aus `api/admin.ts`), Konflikte als 409
 * mit `code` (`bookingConflictCode`). Ein 409 `ROOM_TAKEN` oder `LIMIT_REACHED` trägt
 * Alternativvorschläge (`conflictAlternatives`), dieselben liefert `GET /bookings/alternatives`
 * (`fetchAlternatives`, INT-25). Eine einzelne eigene Buchung mit Zutritt liefert auch `GET /bookings/{id}` (INT-35).
 */

export type { BookingStatus };

/** Woher ein Check-in kam (`CheckinSource`): Schaltfläche in der App oder Türsystem. */
export type CheckinSource = 'APP' | 'DOOR_SYSTEM';

/**
 * `code` einer 409-Antwort (`BookingConflictException.Code`): Raum im Zeitraum schon gebucht,
 * Limit gleichzeitiger Buchungen erreicht, Aktion passt nicht zum Status (z. B. Auschecken ohne
 * Check-in, Stornieren nach dem Ende oder nach Ablauf der Check-in-Frist), Einchecken vor dem
 * Beginn.
 */
export type BookingConflictCode =
  'ROOM_TAKEN' | 'LIMIT_REACHED' | 'INVALID_STATUS' | 'CHECKIN_NOT_OPEN';

/**
 * Neue Buchung (`CreateBookingRequest`); der Beginn liegt auf einer vollen Viertelstunde. Den
 * Standort für den Mindestvorlauf schickt jede Anfrage als Header `X-Simulated-Location`
 * (`api/client.ts`, INT-29); das alte Feld `networkBuildingId` im Body schickt die App nicht mehr.
 */
export interface NewBooking {
  roomId: number;
  start: Date;
  end: Date;
}

/** `BookingResponse`: Antwort auf Anlegen (201), Einchecken und vorzeitiges Auschecken (200). */
export interface Booking {
  id: number;
  roomId: number;
  roomName: string;
  start: string;
  /** Nach dem Auschecken der Zeitpunkt des Auscheckens. */
  end: string;
  status: BookingStatus;
  /** Bis hierhin muss eingecheckt werden, sonst gilt der Raum als frei. */
  checkinDeadline: string;
  /** Nur nach dem Check-in. */
  checkedInAt?: string;
  /** Serie des Termins (INT-93); fehlt bei Einzelbuchungen. */
  seriesId?: number;
}

/** Zutritt je Zugangsart des Raums (`MyBookingResponse.Access`). */
export interface BookingAccess {
  type: AccessType;
  /**
   * Boxcode des Raums (KEYBOX, 4 Ziffern, vom Admin gepflegt) bzw. Tür-PIN der Buchung (DIGITAL,
   * 6 Ziffern, INT-35); nur solange die Buchung aktiv ist, sonst fehlt das Feld.
   */
  code?: string;
  /** Abholhinweis für den Schlüssel, nur bei KEYBOX (und nur, wenn hinterlegt). */
  keyPickupInfo?: string;
}

/**
 * Eigene Buchung (`GET /bookings/me`, `MyBookingResponse`). `status` ist der gespeicherte Status:
 * RESERVED mit abgelaufener `checkinDeadline` gilt als freigegeben, auch wenn der Freigabe-Job
 * (INT-30) noch nicht gelaufen ist; das muss die Oberfläche selbst erkennen.
 */
export interface MyBooking {
  id: number;
  roomId: number;
  roomName: string;
  /** Ohne Namen des Stockwerks `null`. */
  floorName: string | null;
  buildingName: string;
  walkMinutes: number;
  start: string;
  end: string;
  status: BookingStatus;
  checkinDeadline: string;
  /** Fehlt ohne Check-in. */
  checkedInAt?: string;
  access: BookingAccess;
  /** Termin einer Serie (INT-93): Serie, Stelle im Plan, Zahl der Termine; fehlt bei Einzelbuchungen. */
  series?: BookingSeriesRef;
}

/** Buchung in der Admin-Übersicht (`AdminBookingResponse`): mit Person, ohne PIN und Boxcode. */
export interface AdminBooking {
  id: number;
  roomId: number;
  roomName: string;
  buildingName: string;
  /** `null` nach der Anonymisierung (12 Monate). */
  userId: number | null;
  userName: string | null;
  userEmail: string | null;
  start: string;
  end: string;
  status: BookingStatus;
  checkinDeadline: string;
  /** Fehlt ohne Check-in, ebenso `checkinSource`. */
  checkedInAt?: string;
  checkinSource?: CheckinSource;
  createdAt: string;
  /** Serie des Termins (INT-93); fehlt bei Einzelbuchungen. Die Liste zeigt sie nicht an. */
  seriesId?: number;
}

/** Seite der Admin-Liste (`AdminBookingPageResponse`, wie die Raumsuche). */
export interface AdminBookingPage {
  content: AdminBooking[];
  /** Seitennummer ab 0. */
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

/**
 * Zeitraum der Listen: Buchungen, die nach `from` enden und vor `to` beginnen (Überschneidung;
 * angrenzende zählen nicht). Beide optional; `to` muss nach `from` liegen, sonst 400.
 */
export interface BookingRange {
  from?: Date;
  to?: Date;
}

/** Filter der Admin-Liste; `room` und `user` sind IDs, `size` 1 bis 100 (Standard 20). */
export interface AdminBookingFilter extends BookingRange {
  room?: number;
  user?: number;
  page?: number;
  size?: number;
}

/** Größte Seite der Admin-Liste (`BookingListService.MAX_SIZE`). */
export const ADMIN_BOOKINGS_MAX_SIZE = 100;

/** Abfrage-Parameter ohne leere Werte; Zeitpunkte als UTC-Text. */
function query(params: Record<string, number | Date | undefined>): string {
  const search = new URLSearchParams();
  for (const [name, value] of Object.entries(params)) {
    if (value === undefined) continue;
    search.set(name, value instanceof Date ? value.toISOString() : String(value));
  }
  const text = search.toString();
  return text ? `?${text}` : '';
}

/**
 * Bucht einen Raum (`POST /bookings`); Status RESERVED, Raum ab sofort in Timeline und Suche belegt.
 * Der Mindestvorlauf hängt am Standort im Header (`api/client.ts`).
 */
export function createBooking({ roomId, start, end }: NewBooking): Promise<Booking> {
  return apiFetch<Booking>('/bookings', {
    method: 'POST',
    body: JSON.stringify({ roomId, start: start.toISOString(), end: end.toISOString() }),
  });
}

/** Zeitlimit für das Nachsehen nach einem gescheiterten Anlegen (`bookRoom`). */
const LOOKUP_TIMEOUT_MS = 8_000;

/**
 * Ob die Buchung gelten kann, obwohl `POST /bookings` scheiterte: Die Antwort fehlt (Zeitlimit,
 * Verbindung abgebrochen), der Server meldete einen Fehler nach dem Anlegen (5xx, etwa ein Proxy),
 * oder er sagt bei einem zweiten Versuch 409, weil die erste Buchung schon steht: `ROOM_TAKEN`,
 * oder `LIMIT_REACHED`, wenn noch eine andere eigene Buchung zur selben Zeit läuft (der Server
 * prüft das Limit vor der Überschneidung, `BookingService.create`).
 */
function mayHaveBooked(error: unknown): boolean {
  if (!(error instanceof ApiError)) return true;
  const code = bookingConflictCode(error);
  return error.status >= 500 || code === 'ROOM_TAKEN' || code === 'LIMIT_REACHED';
}

/**
 * Die eigene aktive Buchung genau dieses Raums und dieser Zeit (`GET /bookings/me` für den
 * Zeitraum), als `BookingResponse`; sonst `null`.
 */
async function findOwnBooking({ roomId, start, end }: NewBooking): Promise<Booking | null> {
  const now = Date.now();
  // Kürzer als das übliche Zeitlimit: Wer schon 20 s auf das Anlegen gewartet hat, soll nicht
  // noch einmal so lange warten
  const signal = AbortSignal.timeout?.(LOOKUP_TIMEOUT_MS);
  const match = (await fetchMyBookings({ from: start, to: end }, { signal })).find(
    (booking) =>
      booking.roomId === roomId &&
      Date.parse(booking.start) === start.getTime() &&
      Date.parse(booking.end) === end.getTime() &&
      (booking.status === 'CHECKED_IN' ||
        (booking.status === 'RESERVED' && Date.parse(booking.checkinDeadline) > now)),
  );
  if (!match) return null;
  const { id, roomName, status, checkinDeadline } = match;
  return { id, roomId, roomName, start: match.start, end: match.end, status, checkinDeadline };
}

/**
 * `POST /bookings` scheiterte ohne verwertbare Antwort, und auch das Nachsehen ging nicht: Ob die
 * Buchung angelegt ist, weiß niemand. `original` ist der Fehler des Anlegens.
 */
export class BookingOutcomeUnknown extends Error {
  constructor(readonly original: unknown) {
    super('Ob die Buchung angelegt wurde, ist unbekannt.');
    this.name = 'BookingOutcomeUnknown';
  }
}

/**
 * Bucht wie `createBooking` und klärt dabei, was nach einem Fehler gilt. Ging die Antwort verloren
 * (Zeitlimit, Verbindung, 5xx) oder meldet ein zweiter Versuch 409 (`ROOM_TAKEN`, `LIMIT_REACHED`), kann die Buchung
 * trotzdem bestehen; dann sieht die Funktion unter `GET /bookings/me` nach und liefert sie, wenn
 * genau diese Buchung dort steht. Sonst wirft sie den ursprünglichen Fehler, oder
 * `BookingOutcomeUnknown`, wenn auch das Nachsehen ohne Antwort blieb.
 */
export async function bookRoom(request: NewBooking): Promise<Booking> {
  try {
    return await createBooking(request);
  } catch (error) {
    if (!mayHaveBooked(error)) throw error;
    let found: Booking | null;
    try {
      found = await findOwnBooking(request);
    } catch {
      // Ein 409 bleibt ein Konflikt; ohne jede Antwort ist offen, ob die Buchung gilt
      if (error instanceof ApiError && error.status < 500) throw error;
      throw new BookingOutcomeUnknown(error);
    }
    if (found) return found;
    throw error;
  }
}

/** Eigene Buchungen in allen Status, chronologisch (`GET /bookings/me`). */
export async function fetchMyBookings(
  { from, to }: BookingRange = {},
  { signal }: { signal?: AbortSignal } = {},
): Promise<MyBooking[]> {
  const path = `/bookings/me${query({ from, to })}`;
  const list = await apiFetch<unknown>(path, signal ? { signal } : {});
  if (!Array.isArray(list)) throw new Error(`GET ${path} lieferte keine Liste.`);
  return list as MyBooking[];
}

/**
 * Storniert eine Buchung (`DELETE /bookings/{id}`, 204): eigene, als Admin jede. Nur aktive vor
 * ihrem Ende (RESERVED mit laufender Frist oder CHECKED_IN), sonst 409 `INVALID_STATUS`.
 */
export function cancelBooking(id: number): Promise<void> {
  return apiFetch<void>(`/bookings/${id}`, { method: 'DELETE' });
}

/**
 * Checkt über die App ein (`POST /bookings/{id}/checkin`): Status CHECKED_IN, Quelle APP. Nur die
 * buchende Person (auch Admins nicht fremd: 403), ab Beginn bis vor der Frist; davor 409
 * `CHECKIN_NOT_OPEN`, danach 410 (siehe `isCheckinExpired`), schon eingecheckt 409 `INVALID_STATUS`.
 */
export function checkInBooking(id: number): Promise<Booking> {
  return apiFetch<Booking>(`/bookings/${id}/checkin`, { method: 'POST' });
}

/** 410 vom Check-in: Frist abgelaufen, die Buchung ist freigegeben. */
export function isCheckinExpired(error: unknown): boolean {
  return error instanceof ApiError && error.status === 410;
}

/**
 * Checkt vorzeitig aus (`POST /bookings/{id}/checkout`): Status COMPLETED, Ende = jetzt, Raum frei.
 * Nur die eigene eingecheckte, laufende Buchung (auch Admins nicht fremde: 403).
 */
export function checkoutBooking(id: number): Promise<Booking> {
  return apiFetch<Booking>(`/bookings/${id}/checkout`, { method: 'POST' });
}

/** Alle Buchungen für Admins, chronologisch nach Beginn, seitenweise (`GET /admin/bookings`). */
export function fetchAdminBookings({
  room,
  user,
  from,
  to,
  page,
  size,
}: AdminBookingFilter = {}): Promise<AdminBookingPage> {
  return apiFetch<AdminBookingPage>(
    `/admin/bookings${query({ room, user, from, to, page, size })}`,
  );
}

/** Vorschlag „andere Zeit, gleicher Raum“ (`BookingAlternatives.TimeOption`, UTC). */
export interface AlternativeTime {
  start: string;
  end: string;
}

/**
 * Vorschlag „anderer Raum“ bzw. „größerer Raum“ zur Wunschzeit (`BookingAlternatives.RoomOption`):
 * `start`/`end` sind die Wunschzeit, das Gebäude ist das des Wunschraums.
 */
export interface AlternativeRoom {
  roomId: number;
  roomName: string;
  buildingName: string;
  seats: number;
  /** Gehzeit vom Haupteingang; im Netz des Gebäudes der Mindestvorlauf. */
  walkMinutes: number;
  /**
   * Tags des Wunschraums, die dieser Raum nicht hat, nach Name (`String.CASE_INSENSITIVE_ORDER`);
   * unter `otherRooms` immer leer, unter `largerRooms` möglich („ohne Whiteboard“).
   */
  missingTags: string[];
  start: string;
  end: string;
}

/**
 * Alternativvorschläge des Servers (INT-25, `BookingAlternatives`), je Gruppe höchstens 3, jeder
 * jetzt buchbar: (a) `sameRoom` gleicher Raum, gleiche Dauer, selber Tag, der Wunschzeit am
 * nächsten; (b) `otherRooms` selbes Gebäude, mindestens dieselben Tags, Plätze ±2, nach Gehzeit;
 * (c) `largerRooms` selbes Gebäude, mehr Plätze und nicht schon unter (b), der kleinste zuerst, mit
 * den fehlenden Tags. Nach einem 409 `LIMIT_REACHED` sind (b) und (c) leer: Das Limit gilt zur
 * Wunschzeit in jedem Raum.
 */
export interface BookingAlternatives {
  sameRoom: AlternativeTime[];
  otherRooms: AlternativeRoom[];
  largerRooms: AlternativeRoom[];
}

const isText = (value: unknown): value is string => typeof value === 'string';

function isTime(value: unknown): value is AlternativeTime {
  const option = value as Partial<AlternativeTime> | null;
  return (
    typeof option === 'object' && option !== null && isText(option.start) && isText(option.end)
  );
}

function isRoom(value: unknown): value is AlternativeRoom {
  const option = value as Partial<AlternativeRoom> | null;
  return (
    isTime(value) &&
    typeof option?.roomId === 'number' &&
    isText(option.roomName) &&
    isText(option.buildingName) &&
    typeof option.seats === 'number' &&
    typeof option.walkMinutes === 'number' &&
    Array.isArray(option.missingTags) &&
    option.missingTags.every(isText)
  );
}

/** Hat die Antwort die Form von `BookingAlternatives`? Sonst rechnet der Dialog selbst. */
export function isBookingAlternatives(value: unknown): value is BookingAlternatives {
  const groups = value as Partial<BookingAlternatives> | null;
  return (
    typeof groups === 'object' &&
    groups !== null &&
    Array.isArray(groups.sameRoom) &&
    groups.sameRoom.every(isTime) &&
    Array.isArray(groups.otherRooms) &&
    groups.otherRooms.every(isRoom) &&
    Array.isArray(groups.largerRooms) &&
    groups.largerRooms.every(isRoom)
  );
}

/**
 * Alternativvorschläge zu einer Wunschzeit, ohne zu buchen (`GET /bookings/alternatives`, INT-25),
 * für die Vorschau im Buchungsdialog. Den Standort für den Vorlauf trägt der Header
 * (`api/client.ts`). 400 bei unlesbaren Zeiten oder einer Wunschzeit, die keine Buchung sein kann,
 * 404 für einen Raum, den die Person nicht buchen darf.
 */
export async function fetchAlternatives(
  { roomId, start, end }: NewBooking,
  { signal }: { signal?: AbortSignal } = {},
): Promise<BookingAlternatives> {
  const path = `/bookings/alternatives${query({ roomId, start, end })}`;
  const answer = await apiFetch<unknown>(path, signal ? { signal } : {});
  if (!isBookingAlternatives(answer)) {
    throw new Error(`GET ${path} lieferte keine Alternativen.`);
  }
  return answer;
}

/** Antwort einer 409 mit Konfliktcode (`BookingExceptionHandler`). */
export interface BookingProblem extends Problem {
  code?: BookingConflictCode;
  /**
   * Bei `ROOM_TAKEN` und `LIMIT_REACHED` von `POST /bookings` (INT-25); fehlt, wenn die Suche
   * scheiterte.
   */
  alternatives?: BookingAlternatives;
}

const CONFLICT_CODES: readonly string[] = [
  'ROOM_TAKEN',
  'LIMIT_REACHED',
  'INVALID_STATUS',
  'CHECKIN_NOT_OPEN',
];

/** Konfliktcode einer 409-Antwort der Buchungs-API, sonst `undefined`. */
export function bookingConflictCode(error: unknown): BookingConflictCode | undefined {
  if (!(error instanceof ApiError) || error.status !== 409) return undefined;
  const code = (error.body as BookingProblem | undefined)?.code;
  return typeof code === 'string' && CONFLICT_CODES.includes(code)
    ? (code as BookingConflictCode)
    : undefined;
}

/** Alternativvorschläge aus einer 409 `ROOM_TAKEN` oder `LIMIT_REACHED`, sonst `undefined`. */
export function conflictAlternatives(error: unknown): BookingAlternatives | undefined {
  const code = bookingConflictCode(error);
  if (code !== 'ROOM_TAKEN' && code !== 'LIMIT_REACHED') return undefined;
  const alternatives = ((error as ApiError).body as BookingProblem | undefined)?.alternatives;
  return isBookingAlternatives(alternatives) ? alternatives : undefined;
}

/** Zeitpunkt als Teil eines Abfrage-Schlüssels (gleiche Zeit, gleicher Schlüssel). */
const keyTime = (date: Date | undefined) => date?.toISOString() ?? null;

/**
 * Schlüssel der Abfragen. Alle eigenen Listen liegen unter `['bookings']`, alle Admin-Listen unter
 * `['admin', 'bookings']` (neben `['admin', 'rooms']` und `['admin', 'buildings']` der Verwaltung).
 */
export const bookingKeys = {
  all: ['bookings'] as const,
  mine: ({ from, to }: BookingRange = {}) =>
    ['bookings', 'me', keyTime(from), keyTime(to)] as const,
  /**
   * Vorschläge zu einer Wunschzeit vom Standort `location` aus (Wert des Headers, ein anderer
   * Standort gibt andere Vorschläge). Unter `['bookings']`: neu geladen nach jeder Änderung an
   * Buchungen (`refreshAfterBookingChange`).
   */
  alternatives: ({ roomId, start, end }: NewBooking, location: string) =>
    ['bookings', 'alternatives', roomId, keyTime(start), keyTime(end), location] as const,
  adminAll: ['admin', 'bookings'] as const,
  admin: ({ room, user, from, to, page, size }: AdminBookingFilter = {}) =>
    [
      'admin',
      'bookings',
      {
        room: room ?? null,
        user: user ?? null,
        from: keyTime(from),
        to: keyTime(to),
        page: page ?? 0,
        size: size ?? 20,
      },
    ] as const,
};

/**
 * Nach Anlegen, Stornieren oder Auschecken neu laden, was Buchungen zeigt: Raumsuche (Status,
 * nächste Buchung), Raumseiten, alle Timelines (Raum und Gebäude), Türanzeigen, eigene Buchungen
 * und die Admin-Liste. Inaktive Abfragen werden nur als veraltet markiert.
 */
export function refreshAfterBookingChange(client: QueryClient) {
  for (const queryKey of [
    ['rooms'],
    ['room'],
    ['timeline'],
    ['display'],
    bookingKeys.all,
    bookingKeys.adminAll,
  ] as const) {
    void client.invalidateQueries({ queryKey });
  }
}
