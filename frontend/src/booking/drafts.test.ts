import { firstFreeHour } from '@/booking/drafts';
import type { LeadTime } from '@/booking/rules';
import { viennaTime } from '@/lib/zone';
import { timeRange } from '@/timeline/labels';
import type { TimelineRowInput } from '@/timeline/slots';

const at = (hours: number, minutes = 0, day = 14) => viennaTime(2026, 10, day, hours, minutes);
const walk4: LeadTime = { minutes: 4, basis: 'walk' };

/** Zeile eines Tages, 07 bis 22 Uhr; Buchungen als `[von, bis]` in Minuten seit Mitternacht. */
function row(day: number, bookings: [number, number][]): TimelineRowInput {
  return {
    id: String(day),
    name: `Tag ${day}`,
    day: at(0, 0, day),
    opening: { open: at(7, 0, day), close: at(22, 0, day) },
    bookings: bookings.map(([from, to]) => ({
      start: at(0, from, day),
      end: at(0, to, day),
      status: 'RESERVED',
      mine: false,
    })),
  };
}

const text = (span: { start: Date; end: Date }) => timeRange(span.start, span.end);

describe('Vorschlag aus der Raumliste (booking/drafts)', () => {
  it('heute ab jetzt plus Vorlauf, eine Stunde, höchstens bis zur nächsten Buchung', () => {
    expect(text(firstFreeHour(row(14, []), at(0, 0, 14), at(10, 42), walk4))).toBe(
      '11:00 bis 12:00',
    );
    expect(text(firstFreeHour(row(14, [[690, 780]]), at(0, 0, 14), at(10, 42), walk4))).toBe(
      '11:00 bis 11:30',
    );
  });

  it('an einem anderen Tag die erste freie Zeit', () => {
    expect(text(firstFreeHour(row(15, [[420, 540]]), at(0, 0, 15), at(10, 42), walk4))).toBe(
      '09:00 bis 10:00',
    );
  });

  it('ohne freie Zeit oder ohne Belegung ab dem frühesten Beginn bzw. 08:00', () => {
    expect(text(firstFreeHour(row(15, [[420, 1320]]), at(0, 0, 15), at(10, 42), walk4))).toBe(
      '08:00 bis 09:00',
    );
    expect(text(firstFreeHour(undefined, at(0, 0, 14), at(10, 42), walk4))).toBe('11:00 bis 12:00');
  });

  it('abends nach dem Vorlauf: Geht heute nichts mehr, der nächste Tag ab 08:00 (INT-29)', () => {
    const remote: LeadTime = { minutes: 60, basis: 'remote' };
    // 21:36 nicht im MCI-Netz: frühestens 22:45, der Raum schließt um 22:00
    const late = firstFreeHour(row(14, []), at(0, 0, 14), at(21, 36), remote);
    expect(late).toEqual({ start: at(8, 0, 15), end: at(9, 0, 15) });
    // Im Netz des Gebäudes geht es noch: 21:36 plus 5 Minuten, aufgerundet 21:45, bis Schluss
    expect(text(firstFreeHour(row(14, []), at(0, 0, 14), at(21, 36), walk4))).toBe(
      '21:45 bis 22:00',
    );
  });
});
