import { describe, expect, it } from 'vitest';
import type { HeatmapCell, RoomStats } from '@/api/stats';
import {
  bucketEnd,
  bucketLabel,
  bucketTick,
  heatLevel,
  isoWeek,
  lastBucketState,
  minutesText,
  peakGrid,
  percentText,
  periodText,
  rankedPeaks,
  roomsAverageText,
  roomsByUtilization,
  spansYears,
} from '@/stats/statsFormat';
import { fakeHeatmap, statsRooms } from '@/test/fakeStatsApi';

/** Geschützte (auch schmale) Leerzeichen als normale, damit die Erwartung lesbar bleibt. */
const visibleText = (text: string) => text.replace(/[\u00a0\u202f]/g, ' ');

const cell = (weekday: number, hour: number, average: number): HeatmapCell => ({
  weekday,
  hour,
  occupiedHours: average * 4,
  averageOccupiedRooms: average,
});

describe('Zahlen', () => {
  it('schreibt Prozent mit Dezimalkomma und „–“ für nicht berechenbar, nie 0', () => {
    expect(visibleText(percentText(42))).toBe('42 %');
    expect(visibleText(percentText(4.4))).toBe('4,4 %');
    expect(percentText(0)).not.toBe('–');
    expect(percentText(null)).toBe('–');
  });

  it('rundet die Dauer auf ganze Minuten', () => {
    expect(visibleText(minutesText(87.4))).toBe('87 Min');
    expect(minutesText(null)).toBe('–');
  });

  it('zeigt Ø belegte Räume mit einer Nachkommastelle, sehr kleine als „< 0,1“', () => {
    expect(roomsAverageText(0)).toBe('0');
    expect(visibleText(roomsAverageText(0.03))).toBe('< 0,1');
    expect(roomsAverageText(2)).toBe('2,0');
    expect(roomsAverageText(3.25)).toBe('3,3');
  });
});

describe('Zeiteinheiten', () => {
  it.each([
    ['2025-12-29', 1],
    ['2026-11-02', 45],
    ['2026-12-31', 53],
    ['2027-01-03', 53],
    ['2027-01-04', 1],
  ])('rechnet für %s die Kalenderwoche %i nach ISO 8601', (day, week) => {
    expect(isoWeek(day)).toBe(week);
  });

  it('beschriftet Achse und Tabelle je Einheit in Wiener Kalendertagen', () => {
    expect(bucketTick('2026-11-03', 'day')).toBe('3.11.');
    expect(visibleText(bucketTick('2026-11-02', 'week'))).toBe('KW 45');
    expect(bucketTick('2026-11-01', 'month')).toBe('Nov');
    expect(bucketTick('2027-01-01', 'month', true)).toBe('Jän. 27');
    expect(bucketLabel('2026-11-03', 'day')).toBe('Di., 3. Nov.');
    expect(visibleText(bucketLabel('2026-11-02', 'week'))).toBe('KW 45 ab Mo., 2. Nov.');
    expect(bucketLabel('2026-11-01', 'month')).toBe('November 2026');
  });

  it('rechnet das Ende einer Einheit in Wiener Kalendertagen, auch über Monats- und Jahresende', () => {
    // 25.10.2026 endet die Sommerzeit: Die Woche ab 19.10. endet trotzdem um Mitternacht in Wien
    expect(bucketEnd('2026-10-19', 'week').toISOString()).toBe('2026-10-25T23:00:00.000Z');
    expect(bucketEnd('2026-11-04', 'day').toISOString()).toBe('2026-11-04T23:00:00.000Z');
    expect(bucketEnd('2026-11-01', 'month').toISOString()).toBe('2026-11-30T23:00:00.000Z');
    expect(bucketEnd('2026-12-01', 'month').toISOString()).toBe('2026-12-31T23:00:00.000Z');
  });

  it('erkennt eine angebrochene letzte Einheit: läuft noch, endet nach dem Zeitraum oder ganz', () => {
    const series = (...starts: string[]) =>
      starts.map((start) => ({ start, bookings: 1, bookedHours: 1 }));
    // Mittwoch 4.11. 10:42 Wien, Zeitraum bis heute: die KW 45 läuft noch
    const now = '2026-11-04T09:42:00Z';
    expect(lastBucketState(series('2026-10-26', '2026-11-02'), 'week', now, '2026-11-04')).toBe(
      'running',
    );
    expect(lastBucketState(series('2026-11-03', '2026-11-04'), 'day', now, '2026-11-04')).toBe(
      'running',
    );
    expect(lastBucketState(series('2026-11-01'), 'month', now, '2026-11-04')).toBe('running');
    // Vergangener Zeitraum bis Mittwoch 28.10. (Server-Ende Mitternacht danach): Woche angebrochen
    const pastEnd = '2026-10-28T23:00:00Z';
    expect(lastBucketState(series('2026-10-26'), 'week', pastEnd, '2026-10-28')).toBe('cut');
    expect(lastBucketState(series('2026-10-28'), 'day', pastEnd, '2026-10-28')).toBeNull();
    // Bis Sonntag 25.10.: die Woche ist ganz
    expect(
      lastBucketState(series('2026-10-19'), 'week', '2026-10-25T23:00:00Z', '2026-10-25'),
    ).toBeNull();
    expect(lastBucketState([], 'week', now, '2026-11-04')).toBeNull();
  });

  it('erkennt eine Reihe über den Jahreswechsel', () => {
    const bucket = (start: string) => ({ start, bookings: 0, bookedHours: 0 });
    expect(spansYears([bucket('2026-12-01'), bucket('2027-01-01')])).toBe(true);
    expect(spansYears([bucket('2026-09-01'), bucket('2026-10-01')])).toBe(false);
  });

  it('schreibt den Zeitraum als Satzteil, das Jahr nur, wo es nötig ist', () => {
    expect(periodText('2026-09-01', '2026-11-04')).toBe('1. September bis 4. November 2026');
    expect(periodText('2026-12-01', '2027-01-31')).toBe('1. Dezember 2026 bis 31. Jänner 2027');
    expect(periodText('2026-11-04', '2026-11-04')).toBe('4. November 2026');
  });
});

describe('roomsByUtilization', () => {
  it('stellt die höchste Auslastung nach vorn und Räume ohne Wert ans Ende', () => {
    expect(roomsByUtilization(statsRooms).map((room) => room.roomName)).toEqual([
      'I-2.01 Konferenz',
      'I-1.04 Meeting',
      'I-0.99 Alter Lesesaal',
      'IV-0.01 Altbau Salon',
    ]);
  });

  it('sortiert gleiche Werte nach Name und ändert die Liste der API nicht', () => {
    const rooms: RoomStats[] = [
      { ...statsRooms[0]!, roomId: 2, roomName: 'B', utilizationPercent: 10 },
      { ...statsRooms[0]!, roomId: 1, roomName: 'A', utilizationPercent: 10 },
      { ...statsRooms[0]!, roomId: 3, roomName: 'C', utilizationPercent: null },
      { ...statsRooms[0]!, roomId: 4, roomName: 'D', utilizationPercent: 0 },
    ];
    expect(roomsByUtilization(rooms).map((room) => room.roomName)).toEqual(['A', 'B', 'D', 'C']);
    expect(rooms.map((room) => room.roomName)).toEqual(['B', 'A', 'C', 'D']);
  });
});

describe('Stoßzeiten', () => {
  it('zeigt mindestens 07 bis 21 Uhr und mehr, wenn außerhalb belegt war', () => {
    expect(peakGrid([cell(1, 10, 1)]).hours).toEqual(Array.from({ length: 15 }, (_, i) => 7 + i));
    const early = peakGrid([cell(1, 5, 0.5), cell(6, 23, 0.2)]);
    expect(early.hours[0]).toBe(5);
    expect(early.hours.at(-1)).toBe(23);
  });

  it('liefert fehlende Zellen als 0 und die Stufen als Viertel des Höchstwerts', () => {
    const grid = peakGrid(fakeHeatmap());
    expect(grid.max).toBe(3.2);
    expect(grid.cell(2, 10).averageOccupiedRooms).toBe(3.2);
    expect(peakGrid([]).cell(7, 3)).toEqual({
      weekday: 7,
      hour: 3,
      occupiedHours: 0,
      averageOccupiedRooms: 0,
    });
    expect(grid.steps.map((step) => step.level)).toEqual([1, 2, 3, 4]);
    [0.8, 1.6, 2.4, 3.2].forEach((upTo, index) =>
      expect(grid.steps[index]?.upTo).toBeCloseTo(upTo),
    );
  });

  it.each([
    [0, 0],
    [0.01, 1],
    [0.8, 1],
    [0.81, 2],
    [2.4, 3],
    [3.2, 4],
  ])('ordnet %d bei Höchstwert 3,2 der Stufe %i zu', (value, level) => {
    expect(heatLevel(value, 3.2)).toBe(level);
  });

  it('listet für die Tabelle nur belegte Stunden, die stärkste zuerst', () => {
    const ranked = rankedPeaks([cell(1, 9, 1), cell(3, 14, 2.5), cell(2, 10, 0), cell(5, 8, 1)]);
    expect(ranked.map(({ weekday, hour }) => `${weekday}-${hour}`)).toEqual(['3-14', '1-9', '5-8']);
  });
});
