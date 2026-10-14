import type { Room } from '@/api/rooms';

const time = new Intl.DateTimeFormat('de-AT', { hour: '2-digit', minute: '2-digit' });
const day = new Intl.DateTimeFormat('de-AT', {
  weekday: 'short',
  day: 'numeric',
  month: 'numeric',
});

export function formatTime(date: Date): string {
  return time.format(date);
}

/** „Mi., 14.10.“ */
export function formatDay(date: Date): string {
  return day.format(date);
}

function isSameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

/** Uhrzeit, an anderen Tagen mit Datum davor: „14:00“ oder „Do., 15.10., 09:00“. */
export function formatWhen(date: Date, now = new Date()): string {
  return isSameDay(date, now) ? formatTime(date) : `${formatDay(date)}, ${formatTime(date)}`;
}

/**
 * Die Zeile unter dem Status: bis wann der Raum frei ist bzw. wann die nächste Buchung beginnt.
 * Die API liefert nur die nächste Buchung nach jetzt, nicht das Ende der laufenden; für
 * reservierte und belegte Räume steht deshalb nur, was danach kommt.
 */
export function availabilityText(
  room: Pick<Room, 'status' | 'nextBooking'>,
  now = new Date(),
): string {
  if (!room.nextBooking) {
    return room.status === 'FREE' ? 'Keine Buchung geplant' : 'Danach keine Buchung geplant';
  }
  const start = formatWhen(new Date(room.nextBooking.start), now);
  return room.status === 'FREE' ? `Frei bis ${start}` : `Nächste Buchung ab ${start}`;
}
