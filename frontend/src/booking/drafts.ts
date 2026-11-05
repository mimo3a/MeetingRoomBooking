import { proposedStart, type LeadTime } from '@/booking/rules';
import { addDays, atMinutes } from '@/lib/zone';
import {
  buildRow,
  DEFAULT_BOOKING_MINUTES,
  gridBounds,
  type TimelineRowInput,
} from '@/timeline/slots';

/*
 * Vorschläge, mit denen der Buchungsdialog öffnet, wenn ihn keine gewählte Zeit öffnet (Raumliste:
 * „Buchen“ in einer Zeile). Rechnet mit derselben Zeile wie die Tagesleiste (`rooms/roomDay.ts`).
 */

const MS_PER_MINUTE = 60_000;
/** Ohne Belegung (lädt noch): ab 08:00, damit der Dialog etwas vorschlägt; er prüft selbst. */
const FALLBACK_START_MINUTES = 8 * 60;

/**
 * Erste freie Stunde eines Raums an einem Tag: ab dem frühesten erlaubten Beginn (jetzt plus
 * Vorlauf und eine Minute Luft, auf die Viertelstunde aufgerundet) in der ersten freien Zeit, eine Stunde, höchstens bis
 * zur nächsten Buchung. Heute ist das die Spontanbuchung, an einem anderen Tag die erste freie Zeit
 * des Tages. Ist nichts frei oder die Belegung unbekannt, der früheste Beginn bzw. 08:00 mit einer
 * Stunde; dann sagt der Dialog, was nicht geht.
 *
 * Liegt der früheste Beginn erst nach Schluss des Tages (abends mit dem Vorlauf außerhalb des
 * MCI-Netzes, INT-29), der nächste Tag ab 08:00. Sonst öffnete der Dialog mit einer Zeit nach
 * Schluss, die nie gehen kann, und ohne andere Zeiten. Den nächsten Tag prüft der Dialog selbst.
 */
export function firstFreeHour(
  row: TimelineRowInput | undefined,
  day: Date,
  now: Date,
  lead: LeadTime,
): { start: Date; end: Date } {
  const earliest = proposedStart(now, lead).getTime();
  const hour = DEFAULT_BOOKING_MINUTES * MS_PER_MINUTE;
  if (row?.opening && earliest >= row.opening.close.getTime()) {
    const start = atMinutes(addDays(day, 1), FALLBACK_START_MINUTES);
    return { start, end: new Date(start.getTime() + hour) };
  }
  const bounds = row ? gridBounds([row]) : null;
  if (row && bounds) {
    // Freie Zeiten beginnen nie vor jetzt und liegen auf dem Raster (slots.ts)
    for (const gap of buildRow(row, bounds, now).gaps) {
      const start = Math.max(gap.start.getTime(), earliest);
      if (start < gap.end.getTime()) {
        return { start: new Date(start), end: new Date(Math.min(start + hour, gap.end.getTime())) };
      }
    }
  }
  const start = Math.max(earliest, atMinutes(day, FALLBACK_START_MINUTES).getTime());
  return { start: new Date(start), end: new Date(start + hour) };
}
