import { dateFormat, timeFormat, zonedFormat } from '@/lib/time';
import {
  addDays,
  atClockTime,
  atMinutes,
  isoDate,
  isSameDay,
  minutesInDay,
  parseIsoDate,
  startOfDay,
  startOfWeek,
  viennaTime,
  wallClock,
  weekIndex,
  ZONE,
} from '@/lib/zone';

const HOUR = 3_600_000;

describe('Zone der Tests', () => {
  it('läuft in einer Zone außerhalb Wiens, und die gilt wirklich (vite.config.ts)', () => {
    // Vitest reicht `env` des Projekts auch an `import.meta.env` weiter
    const zone: unknown = import.meta.env.TZ;
    expect(zone).toBeTruthy();
    expect(zone).not.toBe(ZONE);
    // eslint-disable-next-line no-restricted-syntax -- liest absichtlich die Zone des Geräts
    expect(Intl.DateTimeFormat().resolvedOptions().timeZone).toBe(zone);
    // 12:00 UTC ist in Wien 14:00; ein Gerät in Los Angeles oder Tokio zeigt etwas anderes
    // eslint-disable-next-line no-restricted-properties -- prüft absichtlich die Uhr des Geräts
    expect(new Date(Date.UTC(2026, 9, 14, 12)).getHours()).not.toBe(14);
  });
});

describe('Wiener Wanduhr', () => {
  it('liest Datum und Uhrzeit in Wien, im Sommer und im Winter', () => {
    expect(wallClock(new Date('2026-10-14T08:42:30Z'))).toEqual({
      year: 2026,
      month: 10,
      day: 14,
      hour: 10,
      minute: 42,
      second: 30,
      weekday: 2,
    });
    expect(wallClock(new Date('2026-12-31T23:30:00Z'))).toMatchObject({
      year: 2027,
      month: 1,
      day: 1,
      hour: 0,
      minute: 30,
      weekday: 4,
    });
  });

  it('macht aus der Wiener Uhrzeit den richtigen Zeitpunkt', () => {
    expect(viennaTime(2026, 10, 14, 10, 42).toISOString()).toBe('2026-10-14T08:42:00.000Z');
    expect(viennaTime(2026, 12, 24, 18).toISOString()).toBe('2026-12-24T17:00:00.000Z');
    // Überläufe rechnet die Wanduhr weiter: Minute 1500 ist 01:00 am Folgetag, der 32.10. der 1.11.
    expect(viennaTime(2026, 10, 14, 0, 1500).toISOString()).toBe('2026-10-14T23:00:00.000Z');
    expect(isoDate(viennaTime(2026, 10, 32))).toBe('2026-11-01');
  });

  it('nimmt am 25.10.2026 die frühere von zwei gleichen Uhrzeiten (Umstellung auf Winterzeit)', () => {
    // 03:00 Sommerzeit wird 02:00 Winterzeit: 02:30 gibt es zweimal, um 00:30 und um 01:30 UTC
    expect(viennaTime(2026, 10, 25, 2, 30).toISOString()).toBe('2026-10-25T00:30:00.000Z');
    expect(viennaTime(2026, 10, 25, 1, 59).toISOString()).toBe('2026-10-24T23:59:00.000Z');
    expect(viennaTime(2026, 10, 25, 3, 0).toISOString()).toBe('2026-10-25T02:00:00.000Z');
    expect(wallClock(new Date('2026-10-25T01:30:00Z'))).toMatchObject({ hour: 2, minute: 30 });
  });

  it('rückt am 28.03.2027 eine Uhrzeit in der Lücke vor (Umstellung auf Sommerzeit)', () => {
    // 02:00 Winterzeit wird 03:00 Sommerzeit: 02:30 gibt es nicht und wird 03:30
    expect(viennaTime(2027, 3, 28, 1, 59).toISOString()).toBe('2027-03-28T00:59:00.000Z');
    expect(viennaTime(2027, 3, 28, 2, 30).toISOString()).toBe('2027-03-28T01:30:00.000Z');
    expect(wallClock(viennaTime(2027, 3, 28, 2, 30))).toMatchObject({ hour: 3, minute: 30 });
    expect(viennaTime(2027, 3, 28, 3, 0).toISOString()).toBe('2027-03-28T01:00:00.000Z');
  });
});

describe('Kalendertage in Wien', () => {
  it('nimmt den Wiener Tag, auch wenn das Gerät schon oder noch einen anderen hat', () => {
    // 00:30 in Wien ist in Los Angeles noch der Vortag, 23:30 in Wien in Tokio schon der Folgetag
    const earlyMorning = viennaTime(2026, 10, 14, 0, 30);
    const lateEvening = viennaTime(2026, 10, 14, 23, 30);
    expect(isoDate(earlyMorning)).toBe('2026-10-14');
    expect(isoDate(lateEvening)).toBe('2026-10-14');
    expect(isSameDay(earlyMorning, lateEvening)).toBe(true);
    expect(isSameDay(lateEvening, viennaTime(2026, 10, 15, 0, 0))).toBe(false);
    expect(startOfDay(lateEvening).toISOString()).toBe('2026-10-13T22:00:00.000Z');
    expect(weekIndex(lateEvening)).toBe(2);
  });

  it('liest `JJJJ-MM-TT` als Mitternacht in Wien, im Sommer und im Winter', () => {
    expect(parseIsoDate('2026-10-14').toISOString()).toBe('2026-10-13T22:00:00.000Z');
    expect(parseIsoDate('2026-12-01').toISOString()).toBe('2026-11-30T23:00:00.000Z');
    expect(isoDate(parseIsoDate('2027-03-28'))).toBe('2027-03-28');
  });

  it('zählt Tage über beide Umstellungen hinweg: 25 Stunden im Herbst, 23 im Frühling', () => {
    const autumn = parseIsoDate('2026-10-25');
    expect(addDays(autumn, 1).getTime() - autumn.getTime()).toBe(25 * HOUR);
    expect(isoDate(addDays(autumn, 1))).toBe('2026-10-26');
    expect(addDays(autumn, -1).toISOString()).toBe('2026-10-23T22:00:00.000Z');

    const spring = parseIsoDate('2027-03-28');
    expect(addDays(spring, 1).getTime() - spring.getTime()).toBe(23 * HOUR);
    expect(addDays(spring, 1).toISOString()).toBe('2027-03-28T22:00:00.000Z');
  });

  it('beginnt die Woche am Montag in Wien, auch am späten Sonntagabend', () => {
    // Sonntag, 25.10.2026, 23:30 in Wien: in Tokio ist schon Montag
    const sunday = viennaTime(2026, 10, 25, 23, 30);
    expect(isoDate(startOfWeek(sunday))).toBe('2026-10-19');
    expect(isoDate(startOfWeek(addDays(sunday, 1)))).toBe('2026-10-26');
    expect(wallClock(startOfWeek(sunday))).toMatchObject({ weekday: 0, hour: 0, minute: 0 });
  });
});

describe('Uhrzeiten nach der Wanduhr', () => {
  it('rechnet 07:00 und 22:00 an beiden Umstellungstagen als 420 und 1320 Minuten', () => {
    for (const date of ['2026-10-25', '2027-03-28']) {
      const day = parseIsoDate(date);
      expect(minutesInDay(atMinutes(day, 420), day)).toBe(420);
      expect(minutesInDay(atMinutes(day, 1320), day)).toBe(1320);
      expect(minutesInDay(addDays(day, 1), day)).toBe(1440);
    }
    expect(atMinutes(parseIsoDate('2026-10-25'), 420).toISOString()).toBe(
      '2026-10-25T06:00:00.000Z',
    );
    expect(atMinutes(parseIsoDate('2027-03-28'), 420).toISOString()).toBe(
      '2027-03-28T05:00:00.000Z',
    );
  });

  it('liest Zeitfelder als Wiener Zeit am Tag von `day`', () => {
    const day = viennaTime(2026, 10, 14, 23, 30);
    expect(atClockTime(day, '09:00')?.toISOString()).toBe('2026-10-14T07:00:00.000Z');
    expect(atClockTime(parseIsoDate('2026-12-01'), '09:00')?.toISOString()).toBe(
      '2026-12-01T08:00:00.000Z',
    );
    expect(atClockTime(day, '')).toBeNull();
    expect(atClockTime(day, '9:00')).toBeNull();
    expect(atClockTime(day, '24:00')).toBeNull();
  });
});

describe('Formate', () => {
  it('zeigen Uhrzeit und Datum in Wiener Zeit', () => {
    const lateEvening = viennaTime(2026, 10, 14, 23, 30);
    expect(timeFormat.format(lateEvening)).toBe('23:30');
    expect(dateFormat.format(lateEvening)).toBe('Mittwoch, 14. Oktober');
    expect(zonedFormat({ weekday: 'long' }).resolvedOptions().timeZone).toBe(ZONE);
  });
});
