import type { OpeningHours } from '@/api/rooms';
import { viennaTime } from '@/lib/zone';
import { weekHours } from '@/rooms/openingHours';
import { listStatus, nextOpening, openDuring } from '@/rooms/roomStatus';
import type { TimelineRowInput } from '@/timeline/slots';

/** Montag bis Freitag 07:00 bis 22:00, Samstag 08:00 bis 18:00, Sonntag zu (wie im Seed). */
const seed: OpeningHours[] = [
  ...(['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY'] as const).map((weekday) => ({
    weekday,
    open: '07:00:00',
    close: '22:00:00',
  })),
  { weekday: 'SATURDAY', open: '08:00:00', close: '18:00:00' },
];
const week = weekHours([], seed);

/** Mittwoch, 14. Oktober 2026, in Wien. */
const at = (hours: number, minutes = 0, day = 14) => viennaTime(2026, 10, day, hours, minutes);

/** Zeile von Mittwoch: belegt 09:00 bis 12:00, reserviert 13:00 bis 15:00. */
const today: TimelineRowInput = {
  id: '12',
  name: 'I-2.01 Konferenz',
  day: viennaTime(2026, 10, 14),
  opening: { open: at(7), close: at(22) },
  bookings: [
    { start: at(9), end: at(12), status: 'CHECKED_IN', mine: false },
    { start: at(13), end: at(15), status: 'RESERVED', mine: false },
  ],
};

describe('listStatus', () => {
  it('nennt bei belegt das Ende der laufenden Buchung, nicht die nächste', () => {
    expect(listStatus({ status: 'OCCUPIED' }, week, today, at(10, 42))).toEqual({
      kind: 'OCCUPIED',
      detail: 'bis 12:00',
    });
  });

  it('nennt bei frei die nächste Buchung als Ende', () => {
    expect(listStatus({ status: 'FREE' }, week, today, at(12, 10))).toEqual({
      kind: 'FREE',
      detail: 'bis 13:00',
    });
  });

  it('sagt außerhalb der Öffnungszeit „geschlossen“ mit der nächsten Öffnung, auch wenn der Server „frei“ sagt', () => {
    expect(listStatus({ status: 'FREE' }, week, today, at(22, 30))).toEqual({
      kind: 'CLOSED',
      detail: 'öffnet morgen um 07:00',
    });
    // Samstag nach 18 Uhr: Sonntag zu, Montag offen
    expect(listStatus({ status: 'FREE' }, week, undefined, at(19, 0, 17))).toEqual({
      kind: 'CLOSED',
      detail: 'öffnet am Montag um 07:00',
    });
  });

  it('nennt ohne Timeline bei frei die nächste Buchung des Servers, sonst keine Zeit', () => {
    const nextBooking = { start: at(14).toISOString(), end: at(15).toISOString() };
    expect(listStatus({ status: 'FREE', nextBooking }, week, undefined, at(10))).toEqual({
      kind: 'FREE',
      detail: 'bis 14:00',
    });
    expect(listStatus({ status: 'OCCUPIED', nextBooking }, null, undefined, at(10))).toEqual({
      kind: 'OCCUPIED',
      detail: null,
    });
  });

  it('nennt ohne Timeline bei belegt und reserviert das Ende der laufenden Buchung des Servers', () => {
    const currentBooking = { start: at(9).toISOString(), end: at(11, 30).toISOString() };
    expect(listStatus({ status: 'OCCUPIED', currentBooking }, week, undefined, at(10))).toEqual({
      kind: 'OCCUPIED',
      detail: 'bis 11:30',
    });
    expect(listStatus({ status: 'RESERVED', currentBooking }, null, undefined, at(9, 2))).toEqual({
      kind: 'RESERVED',
      detail: 'bis 11:30',
    });
  });

  it('bevorzugt mit Timeline deren laufende Buchung; widersprechen sich beide, steht keine Zeit da', () => {
    const currentBooking = { start: at(9).toISOString(), end: at(11, 30).toISOString() };
    expect(listStatus({ status: 'OCCUPIED', currentBooking }, week, today, at(10))).toEqual({
      kind: 'OCCUPIED',
      detail: 'bis 12:00',
    });
    // Timeline von vorhin sagt frei (12:10), Server inzwischen belegt
    expect(listStatus({ status: 'OCCUPIED', currentBooking }, week, today, at(12, 10))).toEqual({
      kind: 'OCCUPIED',
      detail: null,
    });
  });

  it('nennt ohne Timeline höchstens den Schluss heute, auch wenn die nächste Buchung erst morgen ist', () => {
    // Die Belegung des Gebäudes lädt noch oder scheiterte; der Server kennt nur die Buchung morgen
    const tomorrow = { start: at(9, 0, 15).toISOString(), end: at(10, 0, 15).toISOString() };
    expect(listStatus({ status: 'FREE', nextBooking: tomorrow }, week, undefined, at(10))).toEqual({
      kind: 'FREE',
      detail: 'bis 22:00',
    });
    // Ohne Buchung bis zum Schluss, wie auf Raumseite und Türanzeige
    expect(listStatus({ status: 'FREE' }, week, undefined, at(10))).toEqual({
      kind: 'FREE',
      detail: 'bis 22:00',
    });
    // Ohne Öffnungszeiten (Gebäude fehlen) bleibt es bei der Buchung des Servers
    expect(listStatus({ status: 'FREE', nextBooking: tomorrow }, null, undefined, at(10))).toEqual({
      kind: 'FREE',
      detail: 'bis Do., 15.10., 09:00',
    });
  });
});

describe('nextOpening und openDuring', () => {
  it('findet die nächste Öffnung in den kommenden sieben Tagen', () => {
    expect(nextOpening(week, at(6, 0))).toEqual(at(7));
    expect(nextOpening(weekHours([], []), at(6, 0))).toBeNull();
  });

  it('prüft, ob ein Zeitfenster ganz in der Öffnungszeit liegt', () => {
    expect(openDuring(week, at(9), at(10))).toBe(true);
    expect(openDuring(week, at(21), at(23))).toBe(false);
    expect(openDuring(week, at(10, 0, 18), at(11, 0, 18))).toBe(false);
  });
});
