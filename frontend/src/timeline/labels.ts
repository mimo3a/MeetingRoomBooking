import { dateFormat, timeFormat, zonedFormat } from '@/lib/time';
import { formatWhen } from '@/rooms/roomTime';
import type { BlockKind, TimelineBlock, TimelineSlot } from '@/timeline/slots';

/** Wort zu jeder Art, wie in Legende, Liste und Blöcken. */
export const kindWord: Record<BlockKind | 'free', string> = {
  free: 'Frei',
  reserved: 'Reserviert',
  occupied: 'Belegt',
  mine: 'Meine Buchung',
  past: 'Vorbei',
};

const weekdayShort = zonedFormat({ weekday: 'short' });
const dayMonth = zonedFormat({ day: '2-digit', month: '2-digit' });

export function formatTime(date: Date): string {
  return timeFormat.format(date);
}

/** „09:00 bis 11:30“ */
export function timeRange(start: Date, end: Date): string {
  return `${formatTime(start)} bis ${formatTime(end)}`;
}

/** „Belegt 09:00 bis 11:30“: Name eines Blocks. */
export function blockLabel(block: Pick<TimelineBlock, 'kind' | 'start' | 'end'>): string {
  return `${kindWord[block.kind]} ${timeRange(block.start, block.end)}`;
}

/** Wort der Legende für freie Zeit, die der Mindestvorlauf noch sperrt (INT-29). */
export const soonWord = 'Noch nicht buchbar';

/**
 * „erst ab 11:00 buchbar“: freie Zeit vor dem frühesten Beginn (Mindestvorlauf, INT-29). Liegt der
 * früheste Beginn an einem anderen Tag als `on`, steht der Tag dabei.
 */
export function soonText(bookableFrom: Date, on: Date): string {
  return `erst ab ${formatWhen(bookableFrom, on)} buchbar`;
}

/**
 * Freie Zeit im Vorlauf, nach der an diesem Tag nichts Buchbares mehr kommt (der früheste Beginn
 * liegt am Schluss oder danach, oder der Rest ist belegt; `TimelineSlot.bookableFrom` fehlt dann).
 * Wie der Satz der Liste „Mit dem Vorlauf ist an diesem Tag nichts mehr buchbar.“
 */
export const noLongerText = 'an diesem Tag nicht mehr buchbar';

/** „erst ab 11:00 buchbar“ oder, ohne frühesten Beginn an diesem Tag, `noLongerText`. */
export function tooSoonText(bookableFrom: Date | undefined, on: Date): string {
  return bookableFrom ? soonText(bookableFrom, on) : noLongerText;
}

const blockPhrase: Record<BlockKind, string> = {
  occupied: 'belegt von',
  reserved: 'reserviert von',
  mine: 'meine Buchung von',
  past: 'vorbei, gebucht von',
};

/**
 * Name einer Viertelstunde im Raster: zuerst die Zeit, die sich beim Wandern mit den Pfeiltasten
 * ändert, dann was dort ist. Belegte Zeit nennt die ganze Buchung, nicht nur die Viertelstunde.
 */
export function slotLabel(slot: TimelineSlot): string {
  const range = timeRange(slot.start, slot.end);
  switch (slot.state) {
    case 'free':
      return `${range}, frei`;
    case 'elapsed':
      return `${range}, vorbei`;
    case 'tooSoon':
      return `${range}, frei, ${tooSoonText(slot.bookableFrom, slot.start)}`;
    case 'closed':
      return `${range}, geschlossen`;
    default:
      return slot.block
        ? `${range}, ${blockPhrase[slot.state]} ${timeRange(slot.block.start, slot.block.end)}`
        : `${range}, ${kindWord[slot.state].toLowerCase()}`;
  }
}

/**
 * Raumcode und Name getrennt, damit der Code in der Schildstimme stehen kann:
 * „I-1.04 Meeting“ → „I-1.04“ und „Meeting“. Ohne Ziffer im ersten Wort gibt es keinen Code.
 */
export function splitRoomName(name: string): { code: string; label: string } {
  const [first = '', ...rest] = name.trim().split(/\s+/);
  if (!/\d/.test(first)) return { code: '', label: name.trim() };
  return { code: first, label: rest.join(' ') };
}

/** „Mo.“ und „19.10.“ für den Kopf einer Tageszeile. */
export function dayParts(day: Date): { weekday: string; date: string } {
  return { weekday: weekdayShort.format(day), date: dayMonth.format(day) };
}

/** „Montag, 19. Oktober“ */
export function longDay(day: Date): string {
  return dateFormat.format(day);
}
