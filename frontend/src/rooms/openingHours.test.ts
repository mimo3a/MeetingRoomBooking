import type { OpeningHours } from '@/api/rooms';
import {
  daysLabel,
  groupWeek,
  hoursLabel,
  nextOpening,
  openingText,
  parseTime,
  weekHours,
} from '@/rooms/openingHours';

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

  it('weiß, wann der Raum das nächste Mal öffnet', () => {
    const week = weekHours([], building);
    // Mittwoch früh: heute; Mittwoch spät: morgen; Samstag spät: am Montag (Sonntag zu)
    const wednesdayEarly = new Date(2026, 9, 14, 6, 30);
    const wednesdayLate = new Date(2026, 9, 14, 22, 15);
    const saturdayLate = new Date(2026, 9, 17, 19, 0);

    expect(nextOpening(week, wednesdayEarly)).toEqual(new Date(2026, 9, 14, 7, 0));
    expect(openingText(nextOpening(week, wednesdayEarly)!, wednesdayEarly)).toBe('heute um 07:00');
    expect(openingText(nextOpening(week, wednesdayLate)!, wednesdayLate)).toBe('morgen um 07:00');
    expect(openingText(nextOpening(week, saturdayLate)!, saturdayLate)).toBe('am Montag um 07:00');
    expect(nextOpening(weekHours([], []), wednesdayEarly)).toBeNull();
  });
});
