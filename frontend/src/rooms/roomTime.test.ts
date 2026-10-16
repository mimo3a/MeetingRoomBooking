import { availabilityText } from '@/rooms/roomTime';
import { viennaTime } from '@/lib/zone';

const now = viennaTime(2026, 10, 13, 8, 0);

describe('availabilityText', () => {
  it('nennt bei freien Räumen, bis wann sie frei sind', () => {
    const nextBooking = {
      start: viennaTime(2026, 10, 13, 14, 0).toISOString(),
      end: viennaTime(2026, 10, 13, 15, 0).toISOString(),
    };

    expect(availabilityText({ status: 'FREE', nextBooking }, now)).toBe('Frei bis 14:00');
  });

  it('setzt an anderen Tagen das Datum dazu', () => {
    const nextBooking = {
      start: viennaTime(2026, 10, 15, 9, 0).toISOString(),
      end: viennaTime(2026, 10, 15, 10, 0).toISOString(),
    };

    expect(availabilityText({ status: 'FREE', nextBooking }, now)).toBe(
      'Frei bis Do., 15.10., 09:00',
    );
    expect(availabilityText({ status: 'OCCUPIED', nextBooking }, now)).toBe(
      'Nächste Buchung ab Do., 15.10., 09:00',
    );
  });

  it('sagt, wenn keine Buchung ansteht', () => {
    expect(availabilityText({ status: 'FREE' }, now)).toBe('Keine Buchung geplant');
    expect(availabilityText({ status: 'RESERVED' }, now)).toBe('Danach keine Buchung geplant');
  });
});
