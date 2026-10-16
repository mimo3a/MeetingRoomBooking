import type {
  BuildingTimeline,
  OpeningWindow,
  RoomTimeline,
  TimelineBooking,
} from '@/api/timeline';
import { addDays, isoDate, parseIsoDate } from '@/lib/zone';
import { longDay } from '@/timeline/labels';
import type { TimelineBookingInput, TimelineRowInput } from '@/timeline/slots';

/*
 * Antworten der Timeline-API als Zeilen für die Komponente. Die API liefert Zeitpunkte in UTC; hier
 * werden sie zu Date-Objekten, gerechnet wird danach in Wiener Zeit (slots.ts, lib/zone.ts).
 */

function toBookings(bookings: TimelineBooking[]): TimelineBookingInput[] {
  return bookings.map((booking) => ({
    start: new Date(booking.start),
    end: new Date(booking.end),
    status: booking.status,
    mine: booking.mine,
  }));
}

function openingOn(hours: OpeningWindow[], date: string): TimelineRowInput['opening'] {
  const opening = hours.find((candidate) => candidate.date === date);
  return opening ? { open: new Date(opening.open), close: new Date(opening.close) } : null;
}

/** Gebäudeansicht: eine Zeile je Raum, alle am Tag `date` (`JJJJ-MM-TT`), Reihenfolge der API. */
export function buildingRows(timeline: BuildingTimeline, date: string): TimelineRowInput[] {
  const day = parseIsoDate(date);
  return timeline.rooms.map((room) => ({
    id: String(room.roomId),
    name: room.roomName,
    day,
    opening: openingOn(room.openingHours, date),
    bookings: toBookings(room.bookings),
  }));
}

/**
 * Raumansicht: eine Zeile je Tag ab `firstDay` (`JJJJ-MM-TT`), `days` Tage. Jede Zeile bekommt nur
 * die Buchungen, die in ihren Tag fallen.
 */
export function roomDayRows(
  timeline: RoomTimeline,
  firstDay: string,
  days: number,
): TimelineRowInput[] {
  const bookings = toBookings(timeline.bookings);
  const first = parseIsoDate(firstDay);
  return Array.from({ length: days }, (_, offset) => {
    const day = addDays(first, offset);
    const next = addDays(first, offset + 1);
    const date = isoDate(day);
    return {
      id: date,
      name: longDay(day),
      day,
      opening: openingOn(timeline.openingHours, date),
      bookings: bookings.filter(
        (booking) =>
          booking.start.getTime() < next.getTime() && booking.end.getTime() > day.getTime(),
      ),
    };
  });
}
