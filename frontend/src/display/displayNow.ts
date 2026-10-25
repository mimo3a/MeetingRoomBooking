import type { DisplayBooking, DisplayRoom } from '@/api/display';
import type { DayTrackBlock, DayTrackBlockKind } from '@/components/ui/DayTrack';
import { timeFormat } from '@/lib/time';
import { addDays, isSameDay, minutesInDay, startOfDay, weekIndex } from '@/lib/zone';
import { dayName, openingText } from '@/rooms/openingHours';
import { blockLabel, dayParts, timeRange } from '@/timeline/labels';
import { blocksFor, openingMinutes, type TimelineRowInput } from '@/timeline/slots';

/*
 * Was die Türanzeige zeigt, ohne React: aus der Antwort des Servers und der Uhr des Geräts, in
 * Wiener Zeit auch auf einem Tablet mit falsch eingestellter Zone (`lib/zone.ts`). Den
 * Status liefert der Server (wie in der Raumsuche); hier kommt nur „geschlossen“ dazu, wenn er
 * „frei“ sagt, jetzt aber außerhalb der Öffnungszeit liegt (wie `isClosedNow` auf der Raumseite).
 * Die Tagesleiste rechnet mit denselben Blöcken wie die Timeline (`blocksFor` in slots.ts).
 */

/**
 * Farbe und Wort der Anzeige: die Ampel, dazu „geschlossen“ außerhalb der Öffnungszeit und
 * „unbekannt“, wenn der letzte Stand ohne Verbindung nicht mehr gelten kann (`withoutConnection`).
 */
export type DisplayTone = 'free' | 'reserved' | 'occupied' | 'closed' | 'unknown';

export const toneWord: Record<DisplayTone, string> = {
  free: 'Frei',
  reserved: 'Reserviert',
  occupied: 'Belegt',
  closed: 'Geschlossen',
  unknown: 'Unbekannt',
};

/**
 * So lange darf ein Stand ohne Verbindung stehen bleiben (mit Hinweis), danach heißt es
 * „Unbekannt“: In fünf Minuten kann jemand gebucht oder eingecheckt haben.
 */
export const UNKNOWN_AFTER_MS = 5 * 60_000;

export interface DisplayDay {
  blocks: DayTrackBlock[];
  /** Beginn und Ende der Leiste in Minuten seit Mitternacht: die Öffnungszeit, auf Stunden gerundet. */
  dayStart: number;
  dayEnd: number;
  /** Jetzt in Minuten seit Mitternacht. */
  now: number;
  /** Arten, die heute vorkommen, für die Legende (in fester Reihenfolge). */
  kinds: DayTrackBlockKind[];
}

export interface DisplayNow {
  tone: DisplayTone;
  /** Zeit zum Status: „bis 13:00“ oder „öffnet morgen um 07:00“; `null`, wenn sie nicht bekannt ist. */
  detail: string | null;
  /** Satz unter dem Status, nur bei einer laufenden Reservierung: bis wann man einchecken muss. */
  hint: string | null;
  /** Nächste Buchung: Tag (fehlt bei heute) und Zeitspanne; `null`, wenn keine ansteht. */
  next: { day: string | null; range: string } | null;
  /** Belegung von heute als Tagesleiste; `null`, wenn heute geschlossen ist. */
  day: DisplayDay | null;
  /**
   * Bis wann die Anzeige auch ohne neuen Abruf stimmt: Ende der Buchung, Check-in-Frist, Beginn
   * der nächsten Buchung, Schluss oder nächste Öffnung. `null`, wenn nichts bekannt ist.
   */
  validUntil: Date | null;
}

/** Tag einer späteren Buchung von `now` aus: `null` für heute, sonst „morgen“, „am Montag“, „am 23.10.“. */
export function laterDay(date: Date, now: Date): string | null {
  if (isSameDay(date, now)) return null;
  const today = startOfDay(now);
  if (isSameDay(date, addDays(today, 1))) return 'morgen';
  // Ab einer Woche wäre der Wochentag mehrdeutig, dann steht das Datum da
  return date.getTime() < addDays(today, 7).getTime()
    ? `am ${dayName(weekIndex(date))}`
    : `am ${dayParts(date).date}`;
}

const KIND_ORDER: DayTrackBlockKind[] = ['occupied', 'reserved', 'mine', 'past'];

/**
 * Ende einer Kette direkt aufeinanderfolgender Buchungen ab `end`: Endet die laufende um 12:30 und
 * beginnt um 12:30 die nächste (bis 13:00), ist der Raum erst um 13:00 wieder frei. „Belegt bis
 * 12:30“ verspräche sonst eine Lücke, die es nicht gibt. Vergangene Buchungen (`COMPLETED`) zählen
 * nicht; eine Lücke, auch eine kurze, beendet die Kette.
 */
export function chainEnd(end: Date, bookings: readonly DisplayBooking[]): Date {
  let until = end.getTime();
  for (;;) {
    const following = bookings.find(
      (booking) =>
        booking.status !== 'COMPLETED' &&
        new Date(booking.start).getTime() <= until &&
        new Date(booking.end).getTime() > until,
    );
    if (!following) return new Date(until);
    until = new Date(following.end).getTime();
  }
}

/**
 * Die nächste Buchung, die nach `until` beginnt (dem Ende der laufenden Kette): zuerst unter den
 * Buchungen von heute, sonst die nächste des Servers, wenn sie danach liegt (an einem späteren Tag).
 * Die Buchungen der Kette stecken schon im „bis …“; als „Nächste Buchung“ sagten sie dasselbe
 * zweimal und verschwiegen die wirklich nächste.
 */
function nextAfter(until: Date, room: DisplayRoom): { start: Date; end: Date } | null {
  const time = until.getTime();
  const today = room.todayBookings
    .filter(
      (booking) => booking.status !== 'COMPLETED' && new Date(booking.start).getTime() >= time,
    )
    .sort((a, b) => new Date(a.start).getTime() - new Date(b.start).getTime())[0];
  if (today) return { start: new Date(today.start), end: new Date(today.end) };
  if (room.nextStart && room.nextEnd && new Date(room.nextStart).getTime() >= time) {
    return { start: new Date(room.nextStart), end: new Date(room.nextEnd) };
  }
  return null;
}

function todayRow(room: DisplayRoom, now: Date): TimelineRowInput {
  return {
    id: 'heute',
    name: 'Heute',
    day: startOfDay(now),
    opening: room.openToday
      ? { open: new Date(room.openToday.open), close: new Date(room.openToday.close) }
      : null,
    // Die Türanzeige kennt keine eigenen Buchungen: niemand ist angemeldet
    bookings: room.todayBookings.map((booking) => ({
      start: new Date(booking.start),
      end: new Date(booking.end),
      status: booking.status,
      mine: false,
    })),
  };
}

function dayOf(row: TimelineRowInput, now: Date): DisplayDay | null {
  const open = openingMinutes(row);
  if (!open) return null;
  const blocks = blocksFor(row, now).map((block) => ({
    from: block.from,
    to: block.to,
    kind: block.kind,
    label: blockLabel(block),
  }));
  return {
    blocks,
    dayStart: Math.floor(open.from / 60) * 60,
    dayEnd: Math.ceil(open.to / 60) * 60,
    now: minutesInDay(now, row.day),
    kinds: KIND_ORDER.filter((kind) => blocks.some((block) => block.kind === kind)),
  };
}

/** Die Anzeige jetzt: Ampel, Zeit zum Status, Check-in-Hinweis, nächste Buchung und der Tag. */
export function displayNow(room: DisplayRoom, now: Date): DisplayNow {
  const time = now.getTime();
  const row = todayRow(room, now);
  const opening = row.opening;
  const open = opening !== null && opening.open.getTime() <= time && time < opening.close.getTime();
  const next =
    room.nextStart && room.nextEnd
      ? { start: new Date(room.nextStart), end: new Date(room.nextEnd) }
      : null;
  const describe = (booking: { start: Date; end: Date } | null) =>
    booking
      ? { day: laterDay(booking.start, now), range: timeRange(booking.start, booking.end) }
      : null;
  const nextText = describe(next);
  const day = dayOf(row, now);
  const at = (value: string) => timeFormat.format(new Date(value));

  if (room.status === 'OCCUPIED' || room.status === 'RESERVED') {
    const reserved = room.status === 'RESERVED';
    const deadline = reserved && room.checkinDeadline ? room.checkinDeadline : null;
    // Nach der Frist kann eine Reservierung frei werden, nach dem Ende jede Buchung
    const ends = [deadline, room.currentEnd]
      .filter((value): value is string => value !== null)
      .map((value) => new Date(value))
      .sort((a, b) => a.getTime() - b.getTime());
    // „bis“ nennt das Ende der Kette direkt anschließender Buchungen; `validUntil` bleibt das Ende
    // der laufenden, denn danach kann der Status wechseln (die nächste ist vielleicht nur reserviert)
    const until = room.currentEnd ? chainEnd(new Date(room.currentEnd), room.todayBookings) : null;
    return {
      tone: reserved ? 'reserved' : 'occupied',
      detail: until ? `bis ${timeFormat.format(until)}` : null,
      hint: deadline ? `Check-in bis ${at(deadline)}, sonst wird der Raum frei.` : null,
      next: until ? describe(nextAfter(until, room)) : nextText,
      day,
      validUntil: ends[0] ?? null,
    };
  }

  if (!open || !opening) {
    return {
      tone: 'closed',
      detail: room.nextOpening ? `öffnet ${openingText(new Date(room.nextOpening), now)}` : null,
      hint: null,
      next: nextText,
      day,
      validUntil: room.nextOpening ? new Date(room.nextOpening) : null,
    };
  }

  // Frei bis zur nächsten Buchung, wenn sie vor dem Schluss beginnt; sonst bis zum Schluss
  const until = next && next.start.getTime() < opening.close.getTime() ? next.start : opening.close;
  return {
    tone: 'free',
    detail: `bis ${timeFormat.format(until)}`,
    hint: null,
    next: nextText,
    day,
    validUntil: until,
  };
}

/**
 * Die Anzeige, wenn die letzte Aktualisierung gescheitert ist (`updatedAt`: letzter gelungener
 * Abruf). Der letzte Stand bleibt stehen, solange er stimmen kann; die Seite sagt dazu, von wann er
 * ist. Ist die Zeit abgelaufen, bis zu der er galt („Frei bis 13:00“ um 13:05), oder ist er älter
 * als fünf Minuten, behauptet die Tür keinen Status mehr: „Unbekannt“, ohne nächste Buchung und
 * ohne Tagesleiste.
 */
export function withoutConnection(view: DisplayNow, updatedAt: Date, now: Date): DisplayNow {
  const time = now.getTime();
  const expired = view.validUntil !== null && time >= view.validUntil.getTime();
  if (!expired && time - updatedAt.getTime() < UNKNOWN_AFTER_MS) return view;
  return {
    tone: 'unknown',
    detail: `seit ${timeFormat.format(updatedAt)}`,
    hint: 'Keine Verbindung zum Server. Ob der Raum frei ist, zeigt die App.',
    next: null,
    day: null,
    validUntil: null,
  };
}

/**
 * Gegen Einbrennen (OLED) und Nachbilder: Die Anzeige steht stundenlang still. Jede Minute rückt
 * der Inhalt deshalb um 2 px auf einen anderen Platz in einem Raster von 3 × 3; das fällt aus der
 * Nähe nicht auf und ist ein Sprung, keine Bewegung.
 */
export function screenShift(now: Date): { x: number; y: number } {
  const step = Math.floor(now.getTime() / 60_000) % 9;
  return { x: ((step % 3) - 1) * 2, y: (Math.floor(step / 3) - 1) * 2 };
}
