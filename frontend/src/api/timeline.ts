import { apiFetch } from '@/api/client';

/** Lebenszyklus einer Buchung (Backend `BookingStatus`). Die Timeline liefert nur die ersten drei. */
export type BookingStatus = 'RESERVED' | 'CHECKED_IN' | 'COMPLETED' | 'CANCELLED' | 'RELEASED';

/** Öffnungszeit an einem Kalendertag; fehlt ein Tag in der Liste, ist der Raum dort geschlossen. */
export interface OpeningWindow {
  /** Kalendertag in MCI-Ortszeit, `JJJJ-MM-TT`. */
  date: string;
  /** Beginn und Ende als UTC-Zeitpunkt. */
  open: string;
  close: string;
}

/**
 * Belegter Zeitraum. Fremde Buchungen kommen ohne Personendaten und ohne `id`; nur bei eigenen ist
 * `mine` gesetzt und `id` gefüllt.
 */
export interface TimelineBooking {
  id: number | null;
  start: string;
  end: string;
  status: BookingStatus;
  mine: boolean;
}

/** `GET /rooms/{id}/timeline`: Öffnungszeiten und Buchungen eines Raums von `from` bis `to` (UTC). */
export interface RoomTimeline {
  roomId: number;
  roomName: string;
  from: string;
  to: string;
  openingHours: OpeningWindow[];
  bookings: TimelineBooking[];
}

/** `GET /buildings/{id}/timeline`: ein Tag für alle Räume eines Gebäudes, sortiert nach Stockwerk und Name. */
export interface BuildingTimeline {
  buildingId: number;
  buildingName: string;
  from: string;
  to: string;
  rooms: RoomTimeline[];
}

/** Ein Tag (`days` 1) oder eine Woche ab `date` (`days` 7); `date` ist ein Kalendertag `JJJJ-MM-TT`. */
export function fetchRoomTimeline(
  roomId: number,
  date: string,
  days: 1 | 7,
): Promise<RoomTimeline> {
  const query = new URLSearchParams({ date, days: String(days) });
  return apiFetch<RoomTimeline>(`/rooms/${roomId}/timeline?${query}`);
}

/** Tages-Timeline aller Räume eines Gebäudes; `date` ist ein Kalendertag `JJJJ-MM-TT`. */
export function fetchBuildingTimeline(buildingId: number, date: string): Promise<BuildingTimeline> {
  const query = new URLSearchParams({ date });
  return apiFetch<BuildingTimeline>(`/buildings/${buildingId}/timeline?${query}`);
}
