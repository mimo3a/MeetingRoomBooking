import type { BuildingTimeline } from '@/api/timeline';
import { viennaTime } from '@/lib/zone';
import { listDay } from '@/rooms/roomDay';

/** Mittwoch, 14. Oktober 2026: ein Raum, geöffnet 07:00 bis 22:00, belegt 09:00 bis 12:00. */
const timeline: BuildingTimeline = {
  buildingId: 1,
  buildingName: 'MCI I',
  from: viennaTime(2026, 10, 14).toISOString(),
  to: viennaTime(2026, 10, 15).toISOString(),
  rooms: [
    {
      roomId: 12,
      roomName: 'I-2.01 Konferenz',
      from: viennaTime(2026, 10, 14).toISOString(),
      to: viennaTime(2026, 10, 15).toISOString(),
      openingHours: [
        {
          date: '2026-10-14',
          open: viennaTime(2026, 10, 14, 7).toISOString(),
          close: viennaTime(2026, 10, 14, 22).toISOString(),
        },
      ],
      bookings: [
        {
          id: null,
          start: viennaTime(2026, 10, 14, 9).toISOString(),
          end: viennaTime(2026, 10, 14, 12).toISOString(),
          status: 'CHECKED_IN',
          mine: false,
        },
      ],
    },
  ],
};

describe('listDay', () => {
  it('legt alle Leisten auf die Öffnungszeit und setzt die Jetzt-Linie, solange sie darauf liegt', () => {
    const day = listDay([timeline], '2026-10-14', viennaTime(2026, 10, 14, 10, 42));
    expect(day.today).toBe(true);
    expect([day.dayStart, day.dayEnd]).toEqual([7 * 60, 22 * 60]);
    expect(day.now).toBe(10 * 60 + 42);
    expect(day.blocks.get(12)?.map((block) => block.kind)).toEqual(['occupied']);
  });

  it('zeigt nach dem Schluss keine Jetzt-Linie (die Legende nennt sie dann nicht), bleibt aber heute', () => {
    const day = listDay([timeline], '2026-10-14', viennaTime(2026, 10, 14, 23, 30));
    expect(day.today).toBe(true);
    expect(day.now).toBeUndefined();
  });
});
