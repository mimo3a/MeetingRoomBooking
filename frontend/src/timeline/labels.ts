import { dateFormat, timeFormat } from '@/lib/time';
import type { BlockKind, TimelineBlock, TimelineSlot } from '@/timeline/slots';

/** Wort zu jeder Art, wie in Legende, Liste und Blöcken. */
export const kindWord: Record<BlockKind | 'free', string> = {
  free: 'Frei',
  reserved: 'Reserviert',
  occupied: 'Belegt',
  mine: 'Deine Buchung',
  past: 'Vorbei',
};

const weekdayShort = new Intl.DateTimeFormat('de-AT', { weekday: 'short' });
const dayMonth = new Intl.DateTimeFormat('de-AT', { day: '2-digit', month: '2-digit' });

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

const blockPhrase: Record<BlockKind, string> = {
  occupied: 'belegt von',
  reserved: 'reserviert von',
  mine: 'deine Buchung von',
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
