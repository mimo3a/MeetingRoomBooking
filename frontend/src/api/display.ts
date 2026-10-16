import { apiFetch } from '@/api/client';
import type { OpeningWindow } from '@/api/timeline';
import type { RoomStatus } from '@/components/ui/StatusBadge';

/** Belegter Zeitraum von heute auf der Türanzeige: nur Zeiten und Status, keine ID, keine Person. */
export interface DisplayBooking {
  start: string;
  end: string;
  /** Die Türanzeige bekommt nur RESERVED, CHECKED_IN und COMPLETED (wie die Timeline). */
  status: 'RESERVED' | 'CHECKED_IN' | 'COMPLETED';
}

/**
 * `GET /display/rooms/{id}`: öffentlich, ohne Anmeldung und ohne Personendaten (Backend
 * `DisplayRoomResponse`). Alle Zeitpunkte als UTC-Zeitpunkt; „heute“ ist ein Kalendertag in
 * Europe/Vienna.
 */
export interface DisplayRoom {
  roomId: number;
  roomName: string;
  buildingName: string;
  /** Ohne Namen `null`; die Ebene liefert die Türanzeige nicht, dann steht nur das Gebäude da. */
  floorName: string | null;
  /** Status jetzt, gerechnet wie in der Raumsuche. */
  status: RoomStatus;
  /** Laufende Buchung (reserviert oder belegt); `null`, wenn der Raum frei ist. */
  currentStart: string | null;
  currentEnd: string | null;
  /** Check-in-Frist der laufenden Reservierung; nur bei `RESERVED`. */
  checkinDeadline: string | null;
  /** Nächste Buchung nach jetzt, auch an einem späteren Tag; `null`, wenn keine ansteht. */
  nextStart: string | null;
  nextEnd: string | null;
  /** Öffnungszeit heute; `null` = heute geschlossen. */
  openToday: OpeningWindow | null;
  /** Nächste Öffnung nach jetzt in den kommenden sieben Tagen; `null`, wenn keine. */
  nextOpening: string | null;
  /** Buchungen von heute, sortiert nach Beginn. */
  todayBookings: DisplayBooking[];
  /** Wann der Server die Antwort berechnet hat. */
  generatedAt: string;
}

/**
 * So lange darf ein Abruf dauern. Eine hängende Verbindung (WLAN weg, Captive Portal) hielte sonst
 * alle weiteren Abrufe auf: TanStack Query startet keinen neuen, solange einer läuft.
 */
export const DISPLAY_TIMEOUT_MS = 10_000;

/**
 * Türanzeige eines Raums. Geht ohne Token hinaus: Die Seite läuft auf einem Tablet ohne Anmeldung,
 * und ein 401 darf dort niemanden abmelden oder zum Login schicken. Nach `DISPLAY_TIMEOUT_MS`
 * scheitert der Abruf wie ohne Netz; Browser ohne `AbortSignal.timeout` warten wie bisher.
 */
export function fetchDisplayRoom(roomId: number): Promise<DisplayRoom> {
  return apiFetch<DisplayRoom>(
    `/display/rooms/${roomId}`,
    { signal: AbortSignal.timeout?.(DISPLAY_TIMEOUT_MS) },
    { auth: false },
  );
}
