import type { RoomStatus } from '@/components/ui/StatusBadge';
import {
  buildRow,
  gridBounds,
  minutesInDay,
  selectionForGap,
  SLOT_MINUTES,
  type FreeGap,
  type SlotSelection,
  type TimelineBlock,
  type TimelineRowInput,
} from '@/timeline/slots';

/*
 * Der Raum jetzt: was gerade läuft, bis wann er frei ist, wann er wieder frei wird und was „Jetzt
 * buchen“ vorschlägt. Rechnet mit derselben Zeile wie die Timeline (ein Tag, `slots.ts`), damit
 * Raumseite und Zeitplan dasselbe sagen.
 */

/**
 * Kürzeste Spontanbuchung; reicht die freie Zeit nicht, bleibt „Jetzt buchen“ aus. Die längste ist
 * die Stunde, die die Timeline beim Wählen vorschlägt (`DEFAULT_BOOKING_MINUTES`).
 */
export const SPONTANEOUS_MIN_MINUTES = 30;

export interface RoomNow {
  /** Jetzt liegt in der Öffnungszeit von heute. */
  open: boolean;
  /** Die Buchung, die gerade läuft (reserviert, belegt oder die eigene); sonst `null`. */
  current: TimelineBlock | null;
  /**
   * Geöffnet und gerade keine Buchung: frei bis zum Beginn der nächsten Buchung oder bis zum
   * Schluss. Sonst `null`.
   */
  freeUntil: Date | null;
  /** Die nächste freie, buchbare Zeit heute (ab der nächsten Viertelstunde); sonst `null`. */
  nextFree: FreeGap | null;
  /**
   * Vorschlag für „Jetzt buchen“: ab jetzt, auf die nächste Viertelstunde aufgerundet, eine Stunde,
   * höchstens bis zur nächsten Buchung. `null`, wenn der Raum jetzt nicht frei ist oder weniger als
   * 30 Minuten frei bleibt.
   */
  spontaneous: SlotSelection | null;
}

const CLOSED: RoomNow = {
  open: false,
  current: null,
  freeUntil: null,
  nextFree: null,
  spontaneous: null,
};

/** `today` ist die Zeile von heute (Raumansicht, ein Tag); `now` liegt an diesem Tag. */
export function roomNow(today: TimelineRowInput, now: Date): RoomNow {
  const bounds = gridBounds([today]);
  if (!bounds || !today.opening) return CLOSED;

  const model = buildRow(today, bounds, now);
  const time = now.getTime();
  const open = today.opening.open.getTime() <= time && time < today.opening.close.getTime();
  // Vergangene Blöcke enden spätestens jetzt; eine abgeschlossene Buchung ist ab jetzt frei
  const upcoming = model.blocks.filter((block) => block.kind !== 'past');
  const current =
    upcoming.find((block) => block.start.getTime() <= time && time < block.end.getTime()) ?? null;
  const next = upcoming.find((block) => block.start.getTime() > time);
  const freeUntil = open && !current ? (next?.start ?? today.opening.close) : null;

  // Freie Zeiten beginnen nie vor jetzt (slots.ts); die erste ist die nächste
  const nextFree = model.gaps[0] ?? null;
  const startsNow =
    Math.ceil(minutesInDay(now, today.day) / SLOT_MINUTES) * SLOT_MINUTES === nextFree?.from;
  const spontaneous =
    freeUntil && nextFree && startsNow && nextFree.to - nextFree.from >= SPONTANEOUS_MIN_MINUTES
      ? selectionForGap(model, nextFree)
      : null;

  return { open, current, freeUntil, nextFree, spontaneous };
}

/**
 * Frei laut Server, aber außerhalb der Öffnungszeit von heute. Der Server rechnet den Status nur
 * aus Buchungen; „frei“ hieße um 23 Uhr sonst, man könne jetzt hinein.
 */
export function isClosedNow(status: RoomStatus, state: RoomNow | null): boolean {
  return status === 'FREE' && state !== null && !state.open && state.current === null;
}
