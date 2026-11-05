import type { BookingStatus } from '@/api/timeline';
import { atMinutes, isSameDay, minutesInDay } from '@/lib/zone';

/*
 * Rechnen für die Timeline, ohne React. Alles in Wiener Zeit (`lib/zone.ts`), egal in welcher Zone
 * das Gerät läuft: Die API liefert UTC-Zeitpunkte, und ein „Tag“ ist dort ein Kalendertag in
 * Europe/Vienna.
 *
 * Das Raster rechnet mit Minuten seit Mitternacht nach der Wanduhr, nicht mit Millisekunden seit
 * Mitternacht: Am Tag der Zeitumstellung hat der Tag 23 oder 25 Stunden, 07:00 bleibt aber 420.
 */

/** Raster der Timeline: Buchungen beginnen und enden auf Viertelstunden. */
export const SLOT_MINUTES = 15;
/** Vorschlag für die Dauer, wenn jemand eine freie Lücke wählt. */
export const DEFAULT_BOOKING_MINUTES = 60;

const MINUTES_PER_DAY = 24 * 60;

/** Art eines Blocks: belegt (eingecheckt), reserviert, eigene Buchung, vorbei. */
export type BlockKind = 'occupied' | 'reserved' | 'mine' | 'past';

/**
 * Zustand einer Viertelstunde: frei und buchbar, schon vorbei (frei gewesen), frei, aber wegen des
 * Mindestvorlaufs erst später buchbar (`tooSoon`, INT-29), außerhalb der Öffnungszeit oder von
 * einem Block bedeckt.
 */
export type SlotState = 'free' | 'elapsed' | 'tooSoon' | 'closed' | BlockKind;

export interface TimelineBookingInput {
  start: Date;
  end: Date;
  status: BookingStatus;
  /** Eigene Buchung; nur die API weiß das (Feld `mine`). */
  mine: boolean;
}

/** Eine Zeile: ein Raum an einem Tag (Gebäudeansicht) oder ein Tag eines Raums (Raumansicht). */
export interface TimelineRowInput {
  id: string;
  /** Name der Zeile für Screenreader und Liste: Raumname oder ausgeschriebener Tag. */
  name: string;
  /** Kalendertag der Zeile, Mitternacht in Wien. */
  day: Date;
  /** Öffnungszeit an diesem Tag; `null` = geschlossen. */
  opening: { open: Date; close: Date } | null;
  bookings: TimelineBookingInput[];
}

/** Zusammengefasster Block auf der Spur; `from`/`to` in Minuten seit Mitternacht. */
export interface TimelineBlock {
  kind: BlockKind;
  start: Date;
  end: Date;
  from: number;
  to: number;
}

export interface TimelineSlot {
  index: number;
  from: number;
  to: number;
  start: Date;
  end: Date;
  state: SlotState;
  /** Der Block, der die Viertelstunde bedeckt (bei mehreren der wichtigste). */
  block?: TimelineBlock;
  /**
   * Nur bei `tooSoon`: ab wann in dieser Zeile gebucht werden kann. Fehlt, wenn an diesem Tag
   * danach nichts Buchbares mehr kommt (der früheste Beginn liegt am Schluss oder danach, oder der
   * Rest ist belegt): „erst ab 22:30“ klänge bei Schluss um 22:00 wie eine Möglichkeit.
   */
  bookableFrom?: Date;
}

/** Zusammenhängend freie, buchbare Zeit. */
export interface FreeGap {
  start: Date;
  end: Date;
  from: number;
  to: number;
}

export interface TimelineRowModel {
  row: TimelineRowInput;
  slots: TimelineSlot[];
  blocks: TimelineBlock[];
  /** Freie, buchbare Zeit (ab dem frühesten Beginn). */
  gaps: FreeGap[];
  /** Freie Zeit, die der Mindestvorlauf noch sperrt (`tooSoon`), zusammengefasst wie `gaps`. */
  soon: FreeGap[];
  /**
   * Frühester Beginn, den die Zeile anbietet (jetzt oder jetzt plus Vorlauf). Auch dann, wenn an
   * diesem Tag nichts mehr buchbar ist (`gaps` leer); die Viertelstunden davor tragen ihn dann nicht.
   */
  bookableFrom: Date;
  /** Öffnungszeit in Minuten seit Mitternacht; `null` = geschlossen. */
  open: { from: number; to: number } | null;
  /** Jetzt in Minuten seit Mitternacht, wenn die Zeile heute ist und jetzt im Raster liegt. */
  now: number | null;
  isToday: boolean;
  /** Der Tag liegt ganz vor heute: nichts mehr buchbar. */
  isPast: boolean;
}

export interface TimelineModel {
  /** Beginn und Ende des Rasters in Minuten seit Mitternacht, auf Viertelstunden gerundet. */
  from: number;
  to: number;
  /** Volle Stunden im Raster (für die Beschriftung). */
  hours: number[];
  rows: TimelineRowModel[];
}

/** Was eine Wahl im Raster oder in der Liste vorausfüllt. */
export interface SlotSelection {
  rowId: string;
  start: Date;
  end: Date;
  /** Die freie Lücke, in der die Wahl liegt. */
  freeFrom: Date;
  freeUntil: Date;
}

// ----- Öffnungszeit, Blöcke, Raster -----

/** Öffnungszeit der Zeile in Minuten, begrenzt auf den Tag; `null` = geschlossen. */
export function openingMinutes(row: TimelineRowInput): { from: number; to: number } | null {
  if (!row.opening) return null;
  const from = Math.max(0, minutesInDay(row.opening.open, row.day));
  const to = Math.min(MINUTES_PER_DAY, minutesInDay(row.opening.close, row.day));
  return to > from ? { from, to } : null;
}

/** Je höher, desto wichtiger, wenn sich Blöcke überlagern: die eigene Buchung vor allem anderen. */
const PRIORITY: Record<BlockKind, number> = { past: 0, reserved: 1, occupied: 2, mine: 3 };

function kindOf(booking: TimelineBookingInput, end: Date, now: Date): BlockKind {
  if (end.getTime() <= now.getTime()) return 'past';
  if (booking.mine) return 'mine';
  return booking.status === 'CHECKED_IN' ? 'occupied' : 'reserved';
}

function strongest(blocks: TimelineBlock[]): TimelineBlock | undefined {
  let best: TimelineBlock | undefined;
  for (const block of blocks) {
    if (!best || PRIORITY[block.kind] > PRIORITY[best.kind]) best = block;
  }
  return best;
}

/**
 * Buchungen als Blöcke: auf die Öffnungszeit des Tages beschnitten, aneinanderstoßende oder
 * überlappende Blöcke derselben Art zu einem zusammengefasst. Überlagern sich verschiedene Arten
 * (eine abgeschlossene Buchung und eine neue Reservierung), zeigt jeder Abschnitt die wichtigere;
 * die andere Buchung bleibt davor und danach sichtbar, auch wenn sie die wichtigere umschließt.
 */
export function blocksFor(row: TimelineRowInput, now: Date): TimelineBlock[] {
  const opening = row.opening;
  if (!opening || !openingMinutes(row)) return [];

  const candidates: TimelineBlock[] = [];
  for (const booking of row.bookings) {
    if (booking.status === 'CANCELLED' || booking.status === 'RELEASED') continue;
    // Abgeschlossen heißt ausgecheckt: ab jetzt ist der Raum frei, auch wenn das Ende später läge
    const end =
      booking.status === 'COMPLETED' && booking.end.getTime() > now.getTime() ? now : booking.end;
    const start = new Date(Math.max(booking.start.getTime(), opening.open.getTime()));
    const clippedEnd = new Date(Math.min(end.getTime(), opening.close.getTime()));
    if (clippedEnd.getTime() <= start.getTime()) continue;
    candidates.push({
      kind: kindOf(booking, end, now),
      start,
      end: clippedEnd,
      from: minutesInDay(start, row.day),
      to: minutesInDay(clippedEnd, row.day),
    });
  }

  // Alle Grenzen der Buchungen; zwischen zwei Grenzen gilt die wichtigste Art, die dort liegt
  const points = new Map<number, Date>();
  for (const candidate of candidates) {
    points.set(candidate.from, candidate.start);
    points.set(candidate.to, candidate.end);
  }
  const sorted = [...points.entries()].sort(([a], [b]) => a - b);

  const blocks: TimelineBlock[] = [];
  for (let index = 0; index + 1 < sorted.length; index += 1) {
    const [from, start] = sorted[index]!;
    const [to, end] = sorted[index + 1]!;
    const kind = strongest(candidates.filter((block) => block.from < to && block.to > from))?.kind;
    if (!kind) continue;
    const last = blocks.at(-1);
    if (last && last.kind === kind && last.to === from) {
      last.to = to;
      last.end = end;
    } else {
      blocks.push({ kind, start, end, from, to });
    }
  }
  return blocks;
}

/** Beginn und Ende des Rasters: alle Öffnungszeiten der Zeilen, auf Viertelstunden gerundet. */
export function gridBounds(rows: TimelineRowInput[]): { from: number; to: number } | null {
  let from = Infinity;
  let to = -Infinity;
  for (const row of rows) {
    const open = openingMinutes(row);
    if (!open) continue;
    from = Math.min(from, Math.floor(open.from / SLOT_MINUTES) * SLOT_MINUTES);
    to = Math.max(to, Math.ceil(open.to / SLOT_MINUTES) * SLOT_MINUTES);
  }
  return from < to ? { from, to } : null;
}

/** Viertelstunden eines Zustands zu zusammenhängenden Abschnitten (freie Lücken, gesperrte Zeit). */
function runsOf(slots: TimelineSlot[], state: SlotState): FreeGap[] {
  const runs: FreeGap[] = [];
  for (const slot of slots) {
    if (slot.state !== state) continue;
    const last = runs.at(-1);
    // Schließt der Abschnitt direkt an, hatte die Viertelstunde davor denselben Zustand
    if (last && last.to === slot.from) {
      last.to = slot.to;
      last.end = slot.end;
    } else {
      runs.push({ start: slot.start, end: slot.end, from: slot.from, to: slot.to });
    }
  }
  return runs;
}

/**
 * Eine Zeile im Raster `bounds`: jede Viertelstunde mit Zustand, die Blöcke und die freien Lücken.
 * Buchbar ist eine Viertelstunde nur ganz innerhalb der Öffnungszeit, ohne jede Überschneidung
 * mit einer Buchung und mit Beginn ab `bookableFrom`: das ist jetzt oder, mit der Netzwerk-Regel,
 * der früheste Beginn nach dem Mindestvorlauf (jetzt plus Gehzeit bzw. 60 Minuten, auf die
 * Viertelstunde aufgerundet; `booking/rules.ts` `proposedStart`, INT-29). Freie Viertelstunden
 * davor (ab jetzt) sind `tooSoon`: frei, aber noch nicht buchbar. Gerechnet wird mit Zeitpunkten,
 * nicht mit der Wanduhr, damit es auch am Tag der Zeitumstellung stimmt.
 */
export function buildRow(
  row: TimelineRowInput,
  bounds: { from: number; to: number },
  now: Date,
  bookableFrom: Date = now,
): TimelineRowModel {
  const earliest = Math.max(now.getTime(), bookableFrom.getTime());
  const open = openingMinutes(row);
  const blocks = blocksFor(row, now);
  const slots: TimelineSlot[] = [];

  for (let from = bounds.from, index = 0; from < bounds.to; from += SLOT_MINUTES, index += 1) {
    const to = from + SLOT_MINUTES;
    const start = atMinutes(row.day, from);
    const end = atMinutes(row.day, to);
    let state: SlotState;
    let block: TimelineBlock | undefined;
    if (!open || from < open.from || to > open.to) {
      state = 'closed';
    } else {
      block = strongest(blocks.filter((candidate) => candidate.from < to && candidate.to > from));
      if (block) state = block.kind;
      else if (start.getTime() < now.getTime()) state = 'elapsed';
      else state = start.getTime() < earliest ? 'tooSoon' : 'free';
    }
    slots.push({
      index,
      from,
      to,
      start,
      end,
      state,
      block,
      ...(state === 'tooSoon' ? { bookableFrom: new Date(earliest) } : {}),
    });
  }

  const gaps = runsOf(slots, 'free');
  const soon = runsOf(slots, 'tooSoon');
  // Kommt nach dem frühesten Beginn an diesem Tag nichts Buchbares mehr (Schluss, belegt), nennt
  // keine Viertelstunde davor ein „erst ab …“ (INT-29)
  if (gaps.length === 0) {
    for (const slot of slots) delete slot.bookableFrom;
  }

  const isToday = isSameDay(now, row.day);
  const nowMinutes = isToday ? minutesInDay(now, row.day) : null;
  return {
    row,
    slots,
    blocks,
    gaps,
    soon,
    bookableFrom: new Date(earliest),
    open,
    now:
      nowMinutes !== null && nowMinutes >= bounds.from && nowMinutes <= bounds.to
        ? nowMinutes
        : null,
    isToday,
    isPast: !isToday && row.day.getTime() < now.getTime(),
  };
}

/**
 * Das ganze Raster; `null`, wenn an keinem Tag und in keinem Raum geöffnet ist. `bookableFrom`
 * nennt je Zeile den frühesten Beginn nach dem Mindestvorlauf (ohne Angabe: jetzt), in der
 * Gebäudeansicht je Raum verschieden (Gehzeit).
 */
export function buildTimeline(
  rows: TimelineRowInput[],
  now: Date,
  bookableFrom?: (row: TimelineRowInput) => Date,
): TimelineModel | null {
  const bounds = gridBounds(rows);
  if (!bounds) return null;
  const hours: number[] = [];
  for (let hour = Math.ceil(bounds.from / 60); hour * 60 <= bounds.to; hour += 1) {
    hours.push(hour);
  }
  return {
    ...bounds,
    hours,
    rows: rows.map((row) => buildRow(row, bounds, now, bookableFrom?.(row) ?? now)),
  };
}

/**
 * Spaltenköpfe des Rasters: je angebrochene Stunde die erste Viertelstunden-Spalte und wie viele
 * Spalten zu ihr gehören (beginnt das Raster um 07:30, hat die erste Stunde zwei).
 */
export function hourColumns(
  model: Pick<TimelineModel, 'from' | 'to'>,
): { hour: number; first: number; span: number }[] {
  const columns: { hour: number; first: number; span: number }[] = [];
  for (let from = model.from, index = 0; from < model.to; from += SLOT_MINUTES, index += 1) {
    const hour = Math.floor(from / 60);
    const last = columns.at(-1);
    if (last && last.hour === hour) last.span += 1;
    else columns.push({ hour, first: index, span: 1 });
  }
  return columns;
}

/** Lage einer Minute im Raster als Anteil zwischen 0 und 1. */
export function fractionOf(minutes: number, model: Pick<TimelineModel, 'from' | 'to'>): number {
  return (minutes - model.from) / (model.to - model.from);
}

// ----- Auswahl -----

function selectionFrom(model: TimelineRowModel, from: number, gap: FreeGap): SlotSelection {
  const to = Math.min(from + DEFAULT_BOOKING_MINUTES, gap.to);
  return {
    rowId: model.row.id,
    start: atMinutes(model.row.day, from),
    end: atMinutes(model.row.day, to),
    freeFrom: gap.start,
    freeUntil: gap.end,
  };
}

/**
 * Vorausgefüllte Zeit, wenn jemand eine freie Viertelstunde wählt: ab ihrem Beginn eine Stunde,
 * höchstens bis zum Ende der freien Lücke. `null` für alles, was nicht frei ist.
 */
export function selectionAt(model: TimelineRowModel, slotIndex: number): SlotSelection | null {
  const slot = model.slots[slotIndex];
  if (!slot || slot.state !== 'free') return null;
  const gap = model.gaps.find(
    (candidate) => candidate.from <= slot.from && slot.to <= candidate.to,
  );
  return gap ? selectionFrom(model, slot.from, gap) : null;
}

/** Vorausgefüllte Zeit für eine ganze freie Lücke (Listenansicht): ab ihrem Beginn. */
export function selectionForGap(model: TimelineRowModel, gap: FreeGap): SlotSelection {
  return selectionFrom(model, gap.from, gap);
}

// ----- Liste -----

export type ListEntry =
  | { kind: BlockKind; start: Date; end: Date; from: number }
  | { kind: 'free'; start: Date; end: Date; from: number; gap: FreeGap }
  | { kind: 'tooSoon'; start: Date; end: Date; from: number; bookableFrom?: Date };

/**
 * Blöcke, freie Lücken und freie Zeit, die der Vorlauf noch sperrt, einer Zeile in zeitlicher
 * Reihenfolge: die Liste neben dem Raster.
 */
export function listEntries(model: TimelineRowModel): ListEntry[] {
  const entries: ListEntry[] = [
    ...model.blocks.map((block) => ({
      kind: block.kind,
      start: block.start,
      end: block.end,
      from: block.from,
    })),
    ...model.soon.map((run) => ({
      kind: 'tooSoon' as const,
      start: run.start,
      end: run.end,
      from: run.from,
      // Ohne buchbare Zeit danach kein „erst ab …“ (wie im Raster)
      bookableFrom: model.gaps.length > 0 ? model.bookableFrom : undefined,
    })),
    ...model.gaps.map((gap) => ({
      kind: 'free' as const,
      start: gap.start,
      end: gap.end,
      from: gap.from,
      gap,
    })),
  ];
  return entries.sort((a, b) => a.from - b.from);
}
