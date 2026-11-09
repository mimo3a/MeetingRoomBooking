import { describe, expect, it } from 'vitest';
import {
  customRangeParams,
  dayCount,
  defaultUnit,
  isDefaultSearch,
  quickRange,
  quickRangeParams,
  readStatsSearch,
  semesterOf,
  statsQuery,
  type StatsSearch,
} from '@/stats/statsRange';

/** Mittwoch, 4. November 2026 (Wien). */
const TODAY = '2026-11-04';

const read = (search: string, today = TODAY) => readStatsSearch(new URLSearchParams(search), today);

describe('semesterOf', () => {
  it.each([
    ['2026-09-01', 'winter', 'Wintersemester 2026/27', '2026-09-01', '2027-01-31'],
    ['2026-11-04', 'winter', 'Wintersemester 2026/27', '2026-09-01', '2027-01-31'],
    ['2027-01-31', 'winter', 'Wintersemester 2026/27', '2026-09-01', '2027-01-31'],
    ['2027-02-01', 'summer', 'Sommersemester 2027', '2027-02-01', '2027-08-31'],
    ['2026-08-31', 'summer', 'Sommersemester 2026', '2026-02-01', '2026-08-31'],
    ['2099-12-24', 'winter', 'Wintersemester 2099/00', '2099-09-01', '2100-01-31'],
  ])('legt %s ins %s-Semester (%s, %s bis %s)', (day, kind, name, start, end) => {
    expect(semesterOf(day)).toEqual({ kind, name, start, end });
  });
});

describe('quickRange', () => {
  it('reicht bei jeder Schnellwahl bis heute', () => {
    expect(quickRange('woche', TODAY)).toEqual({ from: '2026-11-02', to: TODAY });
    expect(quickRange('monat', TODAY)).toEqual({ from: '2026-11-01', to: TODAY });
    expect(quickRange('semester', TODAY)).toEqual({ from: '2026-09-01', to: TODAY });
  });

  it('beginnt die Woche am Montag, auch am Sonntag und am Tag der Zeitumstellung', () => {
    expect(quickRange('woche', '2026-11-01').from).toBe('2026-10-26');
    expect(quickRange('woche', '2026-11-02').from).toBe('2026-11-02');
    // Sonntag, 25. Oktober 2026: Umstellung auf Winterzeit
    expect(quickRange('woche', '2026-10-25').from).toBe('2026-10-19');
  });

  it('nimmt im Jänner das Wintersemester ab September des Vorjahres', () => {
    expect(quickRange('semester', '2027-01-10')).toEqual({ from: '2026-09-01', to: '2027-01-10' });
  });
});

describe('dayCount und defaultUnit', () => {
  it('zählt Kalendertage einschließlich, über die Zeitumstellung hinweg', () => {
    expect(dayCount('2026-10-01', '2026-10-31')).toBe(31);
    expect(dayCount('2027-03-27', '2027-03-29')).toBe(3);
    expect(dayCount(TODAY, TODAY)).toBe(1);
  });

  it.each([
    ['2026-10-05', '2026-11-04', 'day'],
    ['2026-10-04', '2026-11-04', 'week'],
    ['2026-09-01', '2027-01-31', 'week'],
    ['2026-03-01', '2026-11-05', 'week'],
    ['2026-03-01', '2026-11-06', 'month'],
  ] as const)('wählt für %s bis %s ohne Angabe „%s“', (from, to, unit) => {
    expect(defaultUnit(from, to)).toBe(unit);
  });
});

describe('readStatsSearch', () => {
  it('zeigt ohne Angabe das laufende Semester je Woche für alle Gebäude', () => {
    expect(read('')).toEqual<StatsSearch>({
      range: 'semester',
      fromDay: '2026-09-01',
      toDay: TODAY,
      unit: 'week',
      unitChosen: false,
      building: undefined,
    });
  });

  it('liest Schnellwahl, Zeiteinheit und Gebäude aus der Adresse', () => {
    expect(read('zeitraum=woche')).toMatchObject({
      range: 'woche',
      fromDay: '2026-11-02',
      unit: 'day',
    });
    expect(read('zeitraum=monat&einheit=monat&gebaeude=4')).toMatchObject({
      range: 'monat',
      fromDay: '2026-11-01',
      unit: 'month',
      unitChosen: true,
      building: 4,
    });
  });

  it('nimmt einen eigenen Zeitraum, auch wenn nur „von“ und „bis“ im Link stehen', () => {
    expect(read('zeitraum=eigener&von=2026-10-01&bis=2026-10-15')).toMatchObject({
      range: 'eigener',
      fromDay: '2026-10-01',
      toDay: '2026-10-15',
      unit: 'day',
    });
    expect(read('von=2026-01-01&bis=2026-06-30')).toMatchObject({
      range: 'eigener',
      unit: 'week',
    });
  });

  it('lässt Unbrauchbares fallen und fällt auf den Standard zurück', () => {
    expect(read('zeitraum=jahr&einheit=quartal&gebaeude=abc')).toMatchObject({
      range: 'semester',
      unit: 'week',
      unitChosen: false,
      building: undefined,
    });
    expect(read('zeitraum=eigener&von=gestern&bis=2026-13')).toMatchObject({
      range: 'eigener',
      fromDay: '',
      toDay: '',
      unit: 'day',
    });
    expect(read('gebaeude=-3').building).toBeUndefined();
    expect(read('gebaeude=1.5').building).toBeUndefined();
  });
});

describe('statsQuery', () => {
  const custom = (fromDay: string, toDay: string): StatsSearch => ({
    range: 'eigener',
    fromDay,
    toDay,
    unit: 'day',
    unitChosen: false,
  });

  it('baut die Abfrage für die API, mit Gebäude nur, wenn eines gewählt ist', () => {
    expect(statsQuery(read(''), TODAY)).toEqual({
      query: { from: '2026-09-01', to: TODAY, granularity: 'week' },
    });
    expect(statsQuery(read('gebaeude=4&einheit=tag'), TODAY)).toEqual({
      query: { from: '2026-09-01', to: TODAY, granularity: 'day', building: 4 },
    });
  });

  it('meldet dieselben Fehler wie das Backend am passenden Feld', () => {
    expect(statsQuery(custom('', ''), TODAY)).toEqual({
      errors: { from: 'Gib den ersten Tag ein.', to: 'Gib den letzten Tag ein.' },
    });
    expect(statsQuery(custom('2026-11-05', '2026-11-06'), TODAY)).toEqual({
      errors: { from: '„Von“ liegt in der Zukunft. Wähle heute oder früher.' },
    });
    expect(statsQuery(custom('2026-10-10', '2026-10-09'), TODAY)).toEqual({
      errors: { to: '„Bis“ liegt vor „Von“. Wähle einen Tag ab dem ersten.' },
    });
    expect(statsQuery(custom('2025-11-03', '2026-11-04'), TODAY)).toEqual({
      errors: {
        to: 'Höchstens 366 Tage auf einmal. Wähle einen späteren „Von“ oder früheren „Bis“.',
      },
    });
  });

  it('erlaubt genau 366 Tage und ein „Bis“ nach heute (der Server schneidet bei jetzt ab)', () => {
    expect(statsQuery(custom('2025-11-04', '2026-11-04'), TODAY)).toHaveProperty('query');
    expect(statsQuery(custom('2026-11-01', '2026-11-30'), TODAY)).toEqual({
      query: { from: '2026-11-01', to: '2026-11-30', granularity: 'day' },
    });
  });
});

describe('Änderungen an der Adresse', () => {
  it('lässt bei einer Schnellwahl „von“ und „bis“ fallen, beim Standard auch „zeitraum“', () => {
    expect(quickRangeParams('woche')).toEqual({ zeitraum: 'woche', von: null, bis: null });
    expect(quickRangeParams('semester')).toEqual({ zeitraum: null, von: null, bis: null });
  });

  it('macht aus einer Schnellwahl einen eigenen Zeitraum und behält den anderen Tag', () => {
    expect(customRangeParams(read('zeitraum=monat'), 'von', '2026-10-15')).toEqual({
      zeitraum: 'eigener',
      von: '2026-10-15',
      bis: TODAY,
    });
    expect(customRangeParams(read('zeitraum=monat'), 'bis', '')).toEqual({
      zeitraum: 'eigener',
      von: '2026-11-01',
      bis: '',
    });
  });

  it('erkennt den Standard: Semester, Einheit nach Länge, alle Gebäude', () => {
    expect(isDefaultSearch(read(''))).toBe(true);
    expect(isDefaultSearch(read('einheit=woche'))).toBe(false);
    expect(isDefaultSearch(read('zeitraum=woche'))).toBe(false);
    expect(isDefaultSearch(read('gebaeude=1'))).toBe(false);
  });
});
