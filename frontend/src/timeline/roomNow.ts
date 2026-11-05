import { ceilToGrid } from '@/booking/rules';
import type { RoomStatus } from '@/components/ui/StatusBadge';
import {
  buildRow,
  DEFAULT_BOOKING_MINUTES,
  gridBounds,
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

const MS_PER_MINUTE = 60_000;

/**
 * Ende einer Spontanbuchung ab `start` (die Regel von „Jetzt buchen“, an einer Stelle): eine Stunde
 * (`DEFAULT_BOOKING_MINUTES`), höchstens bis `freeUntil` (nächste Buchung oder Schluss); `null`,
 * wenn bis dahin keine `SPONTANEOUS_MIN_MINUTES` bleiben. `roomNow` bietet dann „Jetzt buchen“ nicht
 * an; der Buchungsdialog rückt einen Vorschlag trotzdem nach (`booking/preview.ts` `followProposal`).
 */
export function spontaneousEnd(start: Date, freeUntil: Date): Date | null {
  const from = start.getTime();
  if (freeUntil.getTime() - from < SPONTANEOUS_MIN_MINUTES * MS_PER_MINUTE) return null;
  return new Date(Math.min(from + DEFAULT_BOOKING_MINUTES * MS_PER_MINUTE, freeUntil.getTime()));
}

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
  /** Die nächste Buchung heute nach jetzt (auch die eigene); sonst `null`. */
  next: TimelineBlock | null;
  /**
   * Die nächste freie, buchbare Zeit ab der nächsten Viertelstunde: heute, sonst an einem der
   * Folgetage. `null`, wenn in den bekannten Tagen nichts mehr frei ist.
   */
  nextFree: FreeGap | null;
  /**
   * Vorschlag für „Jetzt buchen“: ab jetzt plus Mindestvorlauf (Gehzeit bzw. 60 Minuten außerhalb
   * des Gebäudenetzes, `booking/rules.ts`), auf die nächste Viertelstunde aufgerundet, eine Stunde,
   * höchstens bis zur nächsten Buchung. `null`, wenn der Raum jetzt nicht frei ist oder ab dem
   * Beginn weniger als 30 Minuten frei bleiben.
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
 * frei ist, und die nächste Öffnung. `earliest` ist der früheste Beginn für „Jetzt buchen“ (jetzt
 * plus Vorlauf nach der Netzwerk-Regel, `booking/rules.ts` `proposedStart`); ohne Angabe die
 * nächste Viertelstunde ab jetzt.
 */
export function roomNow(
  today: TimelineRowInput,
  now: Date,
  later: TimelineRowInput[] = [],
  earliest: Date = ceilToGrid(now),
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
      next: null,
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

  // Freie Zeiten beginnen nie vor jetzt (slots.ts); die erste ist die nächste. „Jetzt buchen“
  // beginnt beim frühesten erlaubten Beginn: jetzt plus Vorlauf, aufgerundet auf die Viertelstunde
  // (der Server lehnt alles davor ab, INT-24). In Millisekunden gerechnet wie das Raster: Mit
  // Minuten galt 10:45 um 10:45:00,003 (Takt der Uhr) als jetzt, im Raster aber als vorbei.
  const nextFreeToday = model.gaps[0] ?? null;
  const from = earliest.getTime();
  const gap = model.gaps.find(
    (candidate) => candidate.start.getTime() <= from && from < candidate.end.getTime(),
  );
  const end = freeUntil && gap ? spontaneousEnd(earliest, gap.end) : null;
  const spontaneous: SlotSelection | null =
    gap && end
      ? { rowId: today.id, start: new Date(from), end, freeFrom: gap.start, freeUntil: gap.end }
      : null;

  return {
    open,
    closes: open ? today.opening.close : null,
    opensAt: open ? null : nextOpening([today, ...later], now),
    current,
    freeUntil,
    next: next ?? null,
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
