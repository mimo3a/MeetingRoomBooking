import { availabilityText } from '@/rooms/roomTime';

const now = new Date('2026-10-13T08:00:00');

describe('availabilityText', () => {
  it('nennt bei freien Räumen, bis wann sie frei sind', () => {
    const nextBooking = {
      start: new Date('2026-10-13T14:00:00').toISOString(),
      end: new Date('2026-10-13T15:00:00').toISOString(),
    };

    expect(availabilityText({ status: 'FREE', nextBooking }, now)).toBe('Frei bis 14:00');
  });

  it('setzt an anderen Tagen das Datum dazu', () => {
    const nextBooking = {
      start: new Date('2026-10-15T09:00:00').toISOString(),
      end: new Date('2026-10-15T10:00:00').toISOString(),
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
