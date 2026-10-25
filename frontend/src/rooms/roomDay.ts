import type { BuildingTimeline } from '@/api/timeline';
import type { DayTrackBlock, DayTrackBlockKind } from '@/components/ui/DayTrack';
import { isSameDay, minutesInDay, parseIsoDate } from '@/lib/zone';
import { buildingRows } from '@/timeline/fromApi';
import { blockLabel } from '@/timeline/labels';
import { blocksFor, gridBounds, type TimelineRowInput } from '@/timeline/slots';

/*
 * Der Tag der Raumliste: je Raum die Zeile aus der Timeline seines Gebäudes und die Blöcke für die
 * Tagesleiste. Alle Leisten der Liste teilen sich eine Achse, damit die Stunden untereinander
 * stehen wie auf einer Abfahrtstafel.
 */

/** Ohne bekannte Öffnungszeit: 07 bis 22 Uhr wie auf den Zeichenflächen. */
const DEFAULT_START = 7 * 60;
const DEFAULT_END = 22 * 60;
const KIND_ORDER: DayTrackBlockKind[] = ['occupied', 'reserved', 'mine', 'past'];

export interface ListDay {
  /** Kalendertag der Liste ist heute (Status und Jetzt-Linie gelten nur dann). */
  today: boolean;
  /** Zeile des Tages je Raum-ID. */
  rows: ReadonlyMap<number, TimelineRowInput>;
  /** Blöcke der Tagesleiste je Raum-ID. */
  blocks: ReadonlyMap<number, DayTrackBlock[]>;
  /** Gemeinsame Achse in Minuten seit Mitternacht, auf volle Stunden gerundet. */
  dayStart: number;
  dayEnd: number;
  /**
   * Jetzt in Minuten seit Mitternacht: nur heute und nur, solange es auf der Achse liegt (sonst
   * zeigte die Legende „Jetzt“ ohne Linie, etwa um 23 Uhr).
   */
  now?: number;
  /** Arten, die vorkommen, für die Legende (feste Reihenfolge). */
  kinds: DayTrackBlockKind[];
}

/** Der Tag `date` (`JJJJ-MM-TT`) aus den Timelines der Gebäude; fehlende Antworten bleiben leer. */
export function listDay(
  timelines: readonly (BuildingTimeline | undefined)[],
  date: string,
  now: Date,
): ListDay {
  const day = parseIsoDate(date);
  const today = isSameDay(day, now);
  const rows = new Map<number, TimelineRowInput>();
  for (const timeline of timelines) {
    if (!timeline) continue;
    for (const row of buildingRows(timeline, date)) rows.set(Number(row.id), row);
  }

  const blocks = new Map<number, DayTrackBlock[]>();
  const kinds = new Set<DayTrackBlockKind>();
  for (const [id, row] of rows) {
    const list = blocksFor(row, now).map((block) => ({
      from: block.from,
      to: block.to,
      kind: block.kind,
      label: blockLabel(block),
    }));
    for (const block of list) kinds.add(block.kind);
    blocks.set(id, list);
  }

  const bounds = gridBounds([...rows.values()]);
  const dayStart = bounds ? Math.floor(bounds.from / 60) * 60 : DEFAULT_START;
  const dayEnd = bounds ? Math.ceil(bounds.to / 60) * 60 : DEFAULT_END;
  const minutes = today ? minutesInDay(now, day) : undefined;
  return {
    today,
    rows,
    blocks,
    dayStart,
    dayEnd,
    now: minutes !== undefined && minutes >= dayStart && minutes <= dayEnd ? minutes : undefined,
    kinds: KIND_ORDER.filter((kind) => kinds.has(kind)),
  };
}
