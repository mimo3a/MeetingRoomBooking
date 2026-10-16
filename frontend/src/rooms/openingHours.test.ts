import type { OpeningHours } from '@/api/rooms';
import {
  daysLabel,
  groupWeek,
  hoursLabel,
  laterText,
  openingText,
  parseTime,
  weekHours,
} from '@/rooms/openingHours';
import { viennaTime } from '@/lib/zone';

// Wie im Demo-Seed: Montag bis Freitag 07:00 bis 22:00, Samstag 08:00 bis 18:00, Sonntag zu
const building: OpeningHours[] = [
  ...(['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY'] as const).map((weekday) => ({
    weekday,
    open: '07:00:00',
    close: '22:00:00',
  })),
  { weekday: 'SATURDAY', open: '08:00:00', close: '18:00:00' },
];

describe('openingHours', () => {
  it('liest Uhrzeiten mit und ohne Sekunden', () => {
    expect(parseTime('07:00')).toBe(420);
    expect(parseTime('22:30:00')).toBe(1350);
    expect(parseTime('7 Uhr')).toBeNull();
  });

  it('nimmt je Wochentag die Zeit des Raums, sonst die des Gebäudes', () => {
    const week = weekHours([{ weekday: 'FRIDAY', open: '08:00', close: '12:00' }], building);

    expect(week[0]).toEqual({ open: 420, close: 1320 });
    expect(week[4]).toEqual({ open: 480, close: 720 });
    expect(week[5]).toEqual({ open: 480, close: 1080 });
    expect(week[6]).toBeNull();
  });

  it('fasst gleiche Tage zusammen und schreibt sie aus', () => {
    const groups = groupWeek(weekHours([], building));

    expect(groups.map((group) => `${daysLabel(group)}: ${hoursLabel(group.hours)}`)).toEqual([
      'Montag bis Freitag: 07:00 bis 22:00',
      'Samstag: 08:00 bis 18:00',
      'Sonntag: geschlossen',
    ]);
    // Ein abweichender Freitag teilt die Woche; zwei Tage heißen „und“
    const split = groupWeek(
      weekHours(
        [{ weekday: 'FRIDAY', open: '08:00', close: '12:00' }],
        [...building, { weekday: 'SUNDAY', open: '08:00', close: '18:00' }],
      ),
    );
    expect(split.map(daysLabel)).toEqual([
      'Montag bis Donnerstag',
      'Freitag',
      'Samstag und Sonntag',
    ]);
  });

  it('nennt eine kommende Zeit mit heute, morgen oder dem Wochentag', () => {
    const wednesday = viennaTime(2026, 10, 14, 22, 15);
    const sameDay = viennaTime(2026, 10, 14, 23, 0);
    const thursday = viennaTime(2026, 10, 15, 7, 0);
    const monday = viennaTime(2026, 10, 19, 7, 0);

    // „öffnet …“
    expect(openingText(sameDay, wednesday)).toBe('heute um 23:00');
    expect(openingText(thursday, wednesday)).toBe('morgen um 07:00');
    expect(openingText(monday, wednesday)).toBe('am Montag um 07:00');
    // „Frei ab …“: heute nur die Uhrzeit
    expect(laterText(sameDay, wednesday)).toBe('23:00');
    expect(laterText(thursday, wednesday)).toBe('morgen um 07:00');
    expect(laterText(monday, wednesday)).toBe('Montag um 07:00');
  });
});
