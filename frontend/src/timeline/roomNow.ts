import type { RoomStatus } from '@/components/ui/StatusBadge';
import {
  buildRow,
  gridBounds,
  selectionForGap,
  type FreeGap,
  type SlotSelection,
  type TimelineBlock,
  type TimelineRowInput,
} from '@/timeline/slots';

/*
 * Der Raum jetzt: was gerade läuft, bis wann er frei ist, wann er wieder frei wird und was „Jetzt
 * buchen“ vorschlägt. Rechnet mit denselben Zeilen wie die Timeline (ein Tag je Zeile, `slots.ts`),
 * damit Raumseite und Zeitplan dasselbe sagen.
 */

/**
 * Kürzeste Spontanbuchung; reicht die freie Zeit nicht, bleibt „Jetzt buchen“ aus. Die längste ist
 * die Stunde, die die Timeline beim Wählen vorschlägt (`DEFAULT_BOOKING_MINUTES`).
 */
export const SPONTANEOUS_MIN_MINUTES = 30;

export interface RoomNow {
  /** Jetzt liegt in der Öffnungszeit von heute. */
  open: boolean;
  /** Schluss heute, solange geöffnet ist; sonst `null`. */
  closes: Date | null;
  /** Nächste Öffnung, solange der Raum zu ist (heute oder an einem der Folgetage); sonst `null`. */
  opensAt: Date | null;
  /** Die Buchung, die gerade läuft (reserviert, belegt oder die eigene); sonst `null`. */
  current: TimelineBlock | null;
  /**
   * Geöffnet und gerade keine Buchung: frei bis zum Beginn der nächsten Buchung oder bis zum
   * Schluss. Sonst `null`.
   */
  freeUntil: Date | null;
  /**
   * Die nächste freie, buchbare Zeit ab der nächsten Viertelstunde: heute, sonst an einem der
   * Folgetage. `null`, wenn in den bekannten Tagen nichts mehr frei ist.
   */
  nextFree: FreeGap | null;
  /**
   * Vorschlag für „Jetzt buchen“: ab jetzt, auf die nächste Viertelstunde aufgerundet, eine Stunde,
   * höchstens bis zur nächsten Buchung. `null`, wenn der Raum jetzt nicht frei ist oder weniger als
   * 30 Minuten frei bleibt.
   */
  spontaneous: SlotSelection | null;
}

/** Erste freie Zeit eines Tages, im Raster nur dieses Tages gerechnet. */
function firstGap(row: TimelineRowInput, now: Date): FreeGap | null {
  const bounds = gridBounds([row]);
  return bounds ? (buildRow(row, bounds, now).gaps[0] ?? null) : null;
}

/** Erste freie Zeit an einem der Folgetage. */
function firstGapLater(later: TimelineRowInput[], now: Date): FreeGap | null {
  for (const day of later) {
    const gap = firstGap(day, now);
    if (gap) return gap;
  }
  return null;
}

/** Nächste Öffnung nach jetzt: heute vor der Öffnung, sonst am ersten offenen Folgetag. */
function nextOpening(days: TimelineRowInput[], now: Date): Date | null {
  const time = now.getTime();
  const day = days.find((candidate) => (candidate.opening?.open.getTime() ?? 0) > time);
  return day?.opening?.open ?? null;
}

/**
 * `today` ist die Zeile von heute (Raumansicht, ein Tag); `now` liegt an diesem Tag. `later` sind
 * die Tage danach, in Reihenfolge: aus ihnen kommen die nächste freie Zeit, wenn heute nichts mehr
 * frei ist, und die nächste Öffnung.
 */
export function roomNow(
  today: TimelineRowInput,
  now: Date,
  later: TimelineRowInput[] = [],
): RoomNow {
  const time = now.getTime();
  const bounds = gridBounds([today]);
  if (!bounds || !today.opening) {
    return {
      open: false,
      closes: null,
      opensAt: nextOpening(later, now),
      current: null,
      freeUntil: null,
      nextFree: firstGapLater(later, now),
      spontaneous: null,
    };
  }

  const model = buildRow(today, bounds, now);
  const open = today.opening.open.getTime() <= time && time < today.opening.close.getTime();
  // Vergangene Blöcke enden spätestens jetzt; eine abgeschlossene Buchung ist ab jetzt frei
  const upcoming = model.blocks.filter((block) => block.kind !== 'past');
  const current =
    upcoming.find((block) => block.start.getTime() <= time && time < block.end.getTime()) ?? null;
  const next = upcoming.find((block) => block.start.getTime() > time);
  const freeUntil = open && !current ? (next?.start ?? today.opening.close) : null;

  // Freie Zeiten beginnen nie vor jetzt (slots.ts); die erste ist die nächste. „Jetzt“ beginnt
  // sie, wenn sie bei der ersten Viertelstunde liegt, die nicht vor jetzt beginnt; dieselbe Regel
  // wie im Raster. Mit Minuten statt Millisekunden galt 10:45 um 10:45:00,003 (Takt der Uhr) als
  // jetzt, im Raster aber als vorbei, und „Jetzt buchen“ war eine Minute lang aus.
  const nextFreeToday = model.gaps[0] ?? null;
  const firstQuarter = model.slots.find((slot) => slot.start.getTime() >= time);
  const startsNow = firstQuarter !== undefined && nextFreeToday?.from === firstQuarter.from;
  const spontaneous =
    freeUntil &&
    nextFreeToday &&
    startsNow &&
    nextFreeToday.to - nextFreeToday.from >= SPONTANEOUS_MIN_MINUTES
      ? selectionForGap(model, nextFreeToday)
      : null;

  return {
    open,
    closes: open ? today.opening.close : null,
    opensAt: open ? null : nextOpening([today, ...later], now),
    current,
    freeUntil,
    nextFree: nextFreeToday ?? firstGapLater(later, now),
    spontaneous,
  };
}

/**
 * Frei laut Server, aber außerhalb der Öffnungszeit von heute. Der Server rechnet den Status nur
 * aus Buchungen; „frei“ hieße um 23 Uhr sonst, man könne jetzt hinein.
 */
export function isClosedNow(status: RoomStatus, state: RoomNow | null): boolean {
  return status === 'FREE' && state !== null && !state.open && state.current === null;
}
