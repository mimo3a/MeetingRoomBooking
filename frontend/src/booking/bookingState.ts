import type { BookingStatus } from '@/api/bookings';
import { zonedFormat } from '@/lib/time';
import { addDays, isSameDay, wallClock } from '@/lib/zone';
import { timeRange } from '@/timeline/labels';

/*
 * Wo eine Buchung gerade steht, gerechnet mit der Uhr der Seite. Das Backend liefert in
 * `/bookings/me` und `/admin/bookings` den gespeicherten Status (Annahme 4 bei INT-26): Eine
 * Reservierung mit abgelaufener Check-in-Frist steht dort weiter als RESERVED, bis der Freigabe-Job
 * (INT-30) läuft, eine eingecheckte nach ihrem Ende weiter als CHECKED_IN. Die Oberfläche zeigt sie
 * so, wie der Raumstatus sie rechnet (CLAUDE.md, „Raumstatus“): freigegeben bzw. abgeschlossen.
 * Die Regeln sind die von `Booking.isActiveAt` und `BookingService` (Josef, INT-24/INT-26).
 */

/** Die Felder einer Buchung, die für Status und Aktionen zählen (alle Listen der API haben sie). */
export interface BookingTimes {
  status: BookingStatus;
  start: string;
  end: string;
  checkinDeadline: string;
}

const time = (value: string) => new Date(value).getTime();

/**
 * Blockiert die Buchung ihren Raum noch (`Booking.isActiveAt`)? Eingecheckt bis zum Ende, reserviert
 * bis zum Ende, solange die Check-in-Frist läuft. Nur solche Buchungen lassen sich stornieren.
 */
export function isActive(booking: BookingTimes, now: Date): boolean {
  const at = now.getTime();
  if (time(booking.end) <= at) return false;
  if (booking.status === 'CHECKED_IN') return true;
  return booking.status === 'RESERVED' && time(booking.checkinDeadline) > at;
}

/**
 * Status, wie ihn die Oberfläche zeigt: Eine Reservierung, deren Frist (oder deren Ende) vorbei
 * ist, gilt als freigegeben; eine eingecheckte nach ihrem Ende als abgeschlossen.
 */
export function shownStatus(booking: BookingTimes, now: Date): BookingStatus {
  if (isActive(booking, now)) return booking.status;
  if (booking.status === 'RESERVED') return 'RELEASED';
  if (booking.status === 'CHECKED_IN') return 'COMPLETED';
  return booking.status;
}

/** Wort zu jedem Status, wie in „Meine Buchungen“ und der Admin-Liste. */
export const bookingStatusWord: Record<BookingStatus, string> = {
  RESERVED: 'Reserviert',
  CHECKED_IN: 'Eingecheckt',
  COMPLETED: 'Abgeschlossen',
  CANCELLED: 'Storniert',
  RELEASED: 'Freigegeben, kein Check-in',
};

/** Reiter von „Meine Buchungen“. */
export type BookingPhase = 'current' | 'upcoming' | 'past';

/**
 * - `current` (Aktuell): läuft gerade oder das Check-in-Fenster ist offen, also aktiv und begonnen
 *   (eingecheckt zählt immer dazu, auch falls ein Check-in vor dem Beginn kommt)
 * - `upcoming` (Kommend): reserviert und noch nicht begonnen
 * - `past` (Vergangen): nicht mehr aktiv, also beendet, ausgecheckt, storniert oder freigegeben,
 *   auch eine stornierte Buchung von morgen
 */
export function bookingPhase(booking: BookingTimes, now: Date): BookingPhase {
  if (!isActive(booking, now)) return 'past';
  if (booking.status === 'CHECKED_IN' || time(booking.start) <= now.getTime()) return 'current';
  return 'upcoming';
}

/** Check-in-Fenster offen: reserviert, begonnen, Frist läuft (`CheckInService`, INT-31). */
export function checkinOpen(booking: BookingTimes, now: Date): boolean {
  return (
    booking.status === 'RESERVED' && isActive(booking, now) && time(booking.start) <= now.getTime()
  );
}

/** Auschecken geht nur für die eigene eingecheckte Buchung, die begonnen und nicht geendet hat. */
export function canCheckout(booking: BookingTimes, now: Date): boolean {
  const at = now.getTime();
  return booking.status === 'CHECKED_IN' && time(booking.start) < at && time(booking.end) > at;
}

/**
 * Teilt die eigenen Buchungen auf die Reiter auf. Aktuell und kommend nach Beginn aufsteigend (das
 * Nächste zuerst), vergangen absteigend (das Letzte zuerst); bei gleichem Beginn nach ID.
 */
export function groupByPhase<T extends BookingTimes & { id: number }>(
  bookings: readonly T[],
  now: Date,
): Record<BookingPhase, T[]> {
  const groups: Record<BookingPhase, T[]> = { current: [], upcoming: [], past: [] };
  for (const booking of bookings) groups[bookingPhase(booking, now)].push(booking);
  const ascending = (a: T, b: T) => time(a.start) - time(b.start) || a.id - b.id;
  groups.current.sort(ascending);
  groups.upcoming.sort(ascending);
  groups.past.sort((a, b) => ascending(b, a));
  return groups;
}

const shortDay = zonedFormat({ weekday: 'short', day: 'numeric', month: 'short' });
const shortDayWithYear = zonedFormat({
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});

/**
 * Tag einer Buchung kurz: „Heute“, „Morgen“, „Gestern“, sonst „Do., 15. Okt.“ (mit Jahr, wenn es
 * nicht das Jahr von `now` ist). Alles in Wiener Zeit.
 */
export function bookingDay(start: Date, now: Date): string {
  if (isSameDay(start, now)) return 'Heute';
  if (isSameDay(start, addDays(now, 1))) return 'Morgen';
  if (isSameDay(start, addDays(now, -1))) return 'Gestern';
  return wallClock(start).year === wallClock(now).year
    ? shortDay.format(start)
    : shortDayWithYear.format(start);
}

/** „heute“, „morgen“, „gestern“ oder „am Do., 15. Okt.“: der Tag mitten in einem Satz. */
export function dayPhrase(start: Date, now: Date): string {
  const day = bookingDay(start, now);
  return /\d/.test(day) ? `am ${day}` : day.toLowerCase();
}

/**
 * Name der Schaltfläche „Stornieren“ für Screenreader: sichtbar steht nur das Verb, in einer Liste
 * mit mehreren Buchungen muss der Name sagen, welche (WCAG 2.4.6). Er enthält das sichtbare Wort
 * (2.5.3: Sprachsteuerung „Stornieren klicken“ findet sie). `owner` nur in der Admin-Liste.
 */
export function cancelButtonLabel(
  booking: { roomName: string; start: string; end: string; owner?: string | null },
  now: Date,
): string {
  const who = booking.owner ? `von ${booking.owner} in ` : '';
  return `Buchung ${who}${bookingSummary(booking, now)} stornieren`;
}

/**
 * Name von „Auschecken“ für Screenreader, aus demselben Grund wie bei `cancelButtonLabel`: Bis zu
 * zwei Buchungen laufen gleichzeitig (`booking.max-parallel-per-user`), beide hätten sonst denselben
 * Namen. Enthält das sichtbare Wort.
 */
export function checkoutButtonLabel(booking: { roomName: string }): string {
  return `Aus ${booking.roomName} auschecken`;
}

/**
 * Restzeit bis `until`, auf volle Minuten aufgerundet: „45 Min“, „1 Std“, „2 Std 18 Min“ (wie auf
 * der Zeichenfläche „Meine Buchungen“). Höchstens bis jetzt, also nie negativ.
 */
export function remainingText(until: Date, now: Date): string {
  const minutes = Math.max(0, Math.ceil((until.getTime() - now.getTime()) / 60_000));
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest} Min`;
  return rest === 0 ? `${hours} Std` : `${hours} Std ${rest} Min`;
}

/**
 * „I-0.15 Projektraum heute von 09:00 bis 10:30“, „… am Do., 15. Okt. von 09:00 bis 10:30“: eine
 * Buchung, wie sie mitten im Satz steht (Rückfrage, Toast, Name von „Stornieren“).
 */
export function bookingSummary(
  booking: { roomName: string; start: string; end: string },
  now: Date,
): string {
  const start = new Date(booking.start);
  return `${booking.roomName} ${dayPhrase(start, now)} von ${timeRange(start, new Date(booking.end))}`;
}

/**
 * Warum Stornieren mit 409 (`INVALID_STATUS`) abgelehnt wurde, aus Sicht der Seite: Die Meldungen
 * des Backends nennen den Status als Code („Status CANCELLED“). Gerechnet mit dem Stand, den die
 * Seite zuletzt kannte, und der Uhr zum Zeitpunkt der Antwort.
 */
export function cancelConflictText(booking: BookingTimes, now: Date): string {
  if (time(booking.end) <= now.getTime()) {
    return 'Die Buchung ist schon vorbei. Stornieren geht nur bis zu ihrem Ende.';
  }
  if (booking.status === 'RESERVED' && time(booking.checkinDeadline) <= now.getTime()) {
    return 'Die Check-in-Frist ist abgelaufen, der Raum ist schon wieder frei. Eine freigegebene Buchung lässt sich nicht mehr stornieren.';
  }
  return 'Die Buchung ist nicht mehr aktiv: Sie wurde inzwischen storniert, beendet oder freigegeben.';
}

/** Dasselbe für das Auschecken (409 `INVALID_STATUS`). */
export function checkoutConflictText(booking: BookingTimes, now: Date): string {
  if (time(booking.end) <= now.getTime()) return 'Die Buchung ist schon zu Ende.';
  if (booking.status !== 'CHECKED_IN') {
    return 'Auschecken geht nur nach dem Check-in. Die Buchung ist nicht eingecheckt.';
  }
  return 'Die Buchung ist nicht mehr aktiv: Sie wurde inzwischen storniert oder beendet.';
}

/** Ab hier wird der Countdown dringlich (Farbe und Text, CLAUDE.md: Farbe nie allein). */
export const CHECKIN_URGENT_MS = 2 * 60_000;

/** Millisekunden bis zur Check-in-Frist, nie negativ. */
export function msUntilDeadline(booking: BookingTimes, now: Date): number {
  return Math.max(0, time(booking.checkinDeadline) - now.getTime());
}

/**
 * Restzeit bis zur Frist als Uhr: „4:32“, „0:09“. Auf volle Sekunden aufgerundet, damit „0:00“ erst
 * erscheint, wenn die Frist wirklich vorbei ist.
 */
export function countdownText(ms: number): string {
  const seconds = Math.ceil(ms / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

/**
 * Restzeit zum Vorlesen, grob genug, dass eine Live-Region sie nicht jede Sekunde ansagt: „noch 4
 * Minuten“ (aufgerundet) und in der letzten Minute „noch weniger als eine Minute“.
 */
export function countdownSpoken(ms: number): string {
  if (ms <= 0) return 'Die Check-in-Frist ist abgelaufen.';
  if (ms < 60_000) return 'Noch weniger als eine Minute bis zur Freigabe.';
  const minutes = Math.ceil(ms / 60_000);
  return `Noch ${minutes} ${minutes === 1 ? 'Minute' : 'Minuten'} bis zur Freigabe.`;
}

/** Name von „Einchecken“ für Screenreader, wie bei `checkoutButtonLabel`; enthält das sichtbare Wort. */
export function checkInButtonLabel(booking: { roomName: string }): string {
  return `In ${booking.roomName} einchecken`;
}
