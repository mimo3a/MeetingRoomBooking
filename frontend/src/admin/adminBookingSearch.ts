import type { AdminBookingFilter } from '@/api/bookings';
import type { AdminRoom } from '@/api/admin';
import { addDays, parseIsoDate } from '@/lib/zone';

/*
 * Filter der Admin-Liste „Alle Buchungen“ in der Adresse, damit Zurück, Neu laden und ein geteilter
 * Link dieselbe Liste zeigen. Die Namen sind deutsch wie in der Raumliste (`gebaeude`, `datum`):
 * `raum` und `person` sind IDs (wie `room` und `user` in `GET /admin/bookings`, Vorgabe Josef),
 * `von` und `bis` Kalendertage in Wien (`JJJJ-MM-TT`, `bis` einschließlich), `seite` ab 1.
 * Fehlt `von`, gilt heute: Die Liste ist nach Beginn aufsteigend sortiert, ohne Untergrenze stünden
 * vorn die ältesten Buchungen. Ein leeres `von=` heißt „ohne Untergrenze“.
 */

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Seitengröße der Liste (Standard des Backends, höchstens `ADMIN_BOOKINGS_MAX_SIZE`). */
export const ADMIN_PAGE_SIZE = 20;

export interface AdminBookingSearch {
  room?: number;
  user?: number;
  /** Erster Tag (`JJJJ-MM-TT`) oder leer für „ohne Untergrenze“. */
  fromDay: string;
  /** Letzter Tag einschließlich oder leer. */
  toDay: string;
  /** Seite ab 0. */
  page: number;
}

function positiveId(value: string | null): number | undefined {
  const id = Number(value);
  return value && Number.isInteger(id) && id > 0 ? id : undefined;
}

function day(value: string | null, fallback: string): string {
  if (value === null) return fallback;
  return ISO_DATE.test(value) ? value : '';
}

/** Filter aus der Adresse; Unbrauchbares fällt weg (dann gilt der Standard bzw. kein Filter). */
export function readAdminBookingSearch(params: URLSearchParams, today: string): AdminBookingSearch {
  const page = Number(params.get('seite'));
  return {
    room: positiveId(params.get('raum')),
    user: positiveId(params.get('person')),
    fromDay: day(params.get('von'), today),
    toDay: day(params.get('bis'), ''),
    page: Number.isInteger(page) && page > 1 ? page - 1 : 0,
  };
}

/** Ob die Filter vom Standard abweichen (dann gibt es „Filter zurücksetzen“). */
export function isDefaultSearch(search: AdminBookingSearch, today: string): boolean {
  return (
    search.room === undefined &&
    search.user === undefined &&
    search.fromDay === today &&
    search.toDay === ''
  );
}

/**
 * Abfrage für `GET /admin/bookings`: `from` ist Mitternacht in Wien am ersten Tag, `to` Mitternacht
 * nach dem letzten (die API filtert nach Überschneidung, `to` ausschließlich). Liegt „Bis“ vor
 * „Von“, gibt es keine Abfrage, sondern einen Fehler am Feld (die API antwortete 400 an `to`).
 */
export function adminBookingFilter(
  search: AdminBookingSearch,
): { filter: AdminBookingFilter } | { error: string } {
  const from = search.fromDay ? parseIsoDate(search.fromDay) : undefined;
  const to = search.toDay ? addDays(parseIsoDate(search.toDay), 1) : undefined;
  if (from && to && to <= from) {
    return { error: '„Bis“ liegt vor „Von“. Wähle einen Tag ab dem ersten.' };
  }
  return {
    filter: {
      room: search.room,
      user: search.user,
      from,
      to,
      page: search.page,
      size: ADMIN_PAGE_SIZE,
    },
  };
}

export interface RoomOptionGroup {
  label: string;
  options: { value: number; label: string }[];
}

/**
 * Räume für die Auswahl „Raum“, nach Gebäude gruppiert und nach Name sortiert. Deaktivierte bleiben
 * drin (ihre Buchungen gibt es weiter) und sagen das.
 */
export function roomOptionGroups(rooms: readonly AdminRoom[]): RoomOptionGroup[] {
  const byName = (a: string, b: string) => a.localeCompare(b, 'de', { numeric: true });
  const groups = new Map<number, RoomOptionGroup>();
  for (const room of [...rooms].sort((a, b) => byName(a.name, b.name))) {
    const group = groups.get(room.buildingId) ?? { label: room.buildingName, options: [] };
    group.options.push({
      value: room.id,
      label: room.active ? room.name : `${room.name} (deaktiviert)`,
    });
    groups.set(room.buildingId, group);
  }
  return [...groups.values()].sort((a, b) => byName(a.label, b.label));
}
