import type { QueryClient } from '@tanstack/react-query';
import { ApiError, apiFetch } from '@/api/client';
import type { Problem } from '@/api/admin';
import type { AccessType } from '@/api/rooms';
import type { BookingStatus } from '@/api/timeline';

/*
 * Buchungen (Backend `booking/BookingController`, `AdminBookingController`; INT-24, INT-26).
 * Typen und Fehler wie in den DTOs von Josef: alle Zeitpunkte als UTC-Text, Regelverstöße als 400
 * mit `errors` an `start` bzw. `end` (lesen mit `fieldError` aus `api/admin.ts`), Konflikte als 409
 * mit `code` (`bookingConflictCode`). Noch nicht im Backend: Check-in (INT-31), Alternativen bei 409
 * (INT-25), Tür-PIN bei DIGITAL (INT-35, bis dahin fehlt `access.code` dort).
 */

export type { BookingStatus };

/** Woher ein Check-in kam (`CheckinSource`): Schaltfläche in der App oder Türsystem. */
export type CheckinSource = 'APP' | 'DOOR_SYSTEM';

/**
 * `code` einer 409-Antwort (`BookingConflictException.Code`): Raum im Zeitraum schon gebucht,
 * Limit gleichzeitiger Buchungen erreicht, Aktion passt nicht zum Status (z. B. Auschecken ohne
 * Check-in, Stornieren nach dem Ende oder nach Ablauf der Check-in-Frist).
 */
export type BookingConflictCode = 'ROOM_TAKEN' | 'LIMIT_REACHED' | 'INVALID_STATUS';

/** Neue Buchung (`CreateBookingRequest`); der Beginn liegt auf einer vollen Viertelstunde. */
export interface NewBooking {
  roomId: number;
  start: Date;
  end: Date;
  /**
   * Gebäude, in dessen Netz das Gerät laut Standort-Pop-up ist (INT-29); fehlt es, gilt „nicht im
   * MCI-Netz“ und damit `booking.min-lead-minutes-remote` (60 Minuten) als Mindestvorlauf. Nur im
   * Gebäude des Raums reicht die Gehzeit.
   */
  networkBuildingId?: number | null;
}

/** `BookingResponse`: Antwort auf Anlegen (201) und vorzeitiges Auschecken (200). */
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
}

/** Zutritt je Zugangsart des Raums (`MyBookingResponse.Access`). */
export interface BookingAccess {
  type: AccessType;
  /**
   * Boxcode (KEYBOX) bzw. Tür-PIN (DIGITAL, erst mit INT-35); nur solange die Buchung aktiv ist,
   * sonst fehlt das Feld.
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

/** Bucht einen Raum (`POST /bookings`); Status RESERVED, Raum ab sofort in Timeline und Suche belegt. */
export function createBooking({
  roomId,
  start,
  end,
  networkBuildingId = null,
}: NewBooking): Promise<Booking> {
  return apiFetch<Booking>('/bookings', {
    method: 'POST',
    body: JSON.stringify({
      roomId,
      start: start.toISOString(),
      end: end.toISOString(),
      networkBuildingId,
    }),
  });
}

/** Eigene Buchungen in allen Status, chronologisch (`GET /bookings/me`). */
export async function fetchMyBookings({ from, to }: BookingRange = {}): Promise<MyBooking[]> {
  const path = `/bookings/me${query({ from, to })}`;
  const list = await apiFetch<unknown>(path);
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

/** Antwort einer 409 mit Konfliktcode (`BookingExceptionHandler`). */
export interface BookingProblem extends Problem {
  code?: BookingConflictCode;
}

const CONFLICT_CODES: readonly string[] = ['ROOM_TAKEN', 'LIMIT_REACHED', 'INVALID_STATUS'];

/** Konfliktcode einer 409-Antwort der Buchungs-API, sonst `undefined`. */
export function bookingConflictCode(error: unknown): BookingConflictCode | undefined {
  if (!(error instanceof ApiError) || error.status !== 409) return undefined;
  const code = (error.body as BookingProblem | undefined)?.code;
  return typeof code === 'string' && CONFLICT_CODES.includes(code)
    ? (code as BookingConflictCode)
    : undefined;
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
