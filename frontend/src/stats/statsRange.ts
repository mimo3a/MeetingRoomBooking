import type { Granularity, StatsQuery } from '@/api/stats';
import { isoDate, parseIsoDate, startOfWeek } from '@/lib/zone';

/*
 * Zeitraum, Zeiteinheit und Gebäude der Statistik (INT-40), ohne React. Alle Tage sind
 * Kalendertage in Wien als `JJJJ-MM-TT` (lib/zone.ts), wie das Backend sie erwartet (`from`/`to`,
 * `to` einschließlich). Die Wahl steht in der Adresse, damit Zurück, Neu laden und ein geteilter
 * Link dieselbe Auswertung zeigen; die Namen sind deutsch wie in Raumliste und „Alle Buchungen“:
 * - `zeitraum`: `woche`, `monat`, `semester` (Standard) oder `eigener` mit `von` und `bis`
 * - `einheit`: `tag`, `woche`, `monat`; ohne Angabe passend zur Länge (`defaultUnit`)
 * - `gebaeude`: ID, ohne Angabe alle Gebäude
 */

/** Schnellwahl. „Semester“ ist das laufende Semester des MCI (`semesterOf`). */
export type QuickRange = 'woche' | 'monat' | 'semester';
export type RangeChoice = QuickRange | 'eigener';

export const QUICK_RANGES: { value: QuickRange; label: string }[] = [
  { value: 'woche', label: 'Diese Woche' },
  { value: 'monat', label: 'Dieser Monat' },
  { value: 'semester', label: 'Semester' },
];

/** Standard beim Öffnen: das laufende Semester, die Einheit, in der Lehre geplant wird. */
export const DEFAULT_RANGE: QuickRange = 'semester';

/** Höchstens so viele Tage auf einmal (`StatsService.MAX_DAYS`). */
export const MAX_DAYS = 366;

/** Zeiteinheiten in der Adresse und auf den Umschaltern. */
export const UNITS: { value: Granularity; param: string; label: string }[] = [
  { value: 'day', param: 'tag', label: 'Tag' },
  { value: 'week', param: 'woche', label: 'Woche' },
  { value: 'month', param: 'monat', label: 'Monat' },
];

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const MS_PER_DAY = 86_400_000;

export interface Semester {
  kind: 'winter' | 'summer';
  /** „Wintersemester 2026/27“, „Sommersemester 2027“. */
  name: string;
  /** Erster und letzter Tag (`JJJJ-MM-TT`). */
  start: string;
  end: string;
}

/**
 * Semester des MCI, in dem `day` liegt. Annahme der KI (TASKS.md, INT-40, im Team bestätigen): Das
 * Wintersemester läuft vom 1. September bis 31. Jänner, das Sommersemester vom 1. Februar bis
 * 31. August. Das MCI beginnt seine Semester Mitte September bzw. Mitte Februar (anders als die
 * Universitäten nach UG mit 1. Oktober und 1. März); mit dem Monatsersten davor zählt die
 * Vorbereitungszeit mit, und jeder Tag des Jahres gehört zu genau einem Semester, auch die
 * Prüfungs- und Ferienwochen.
 */
export function semesterOf(day: string): Semester {
  const [year = 1970, month = 1] = day.split('-').map(Number);
  if (month >= 9) return winter(year);
  if (month === 1) return winter(year - 1);
  return {
    kind: 'summer',
    name: `Sommersemester ${year}`,
    start: `${year}-02-01`,
    end: `${year}-08-31`,
  };
}

function winter(year: number): Semester {
  return {
    kind: 'winter',
    name: `Wintersemester ${year}/${String((year + 1) % 100).padStart(2, '0')}`,
    start: `${year}-09-01`,
    end: `${year + 1}-01-31`,
  };
}

/**
 * Tage einer Schnellwahl bis heute: Die Statistik ist rückblickend (der Server schneidet bei
 * „jetzt“ ab), deshalb endet jede Wahl heute und nicht am Ende der Woche, des Monats, des Semesters.
 */
export function quickRange(choice: QuickRange, today: string): { from: string; to: string } {
  switch (choice) {
    case 'woche':
      return { from: isoDate(startOfWeek(parseIsoDate(today))), to: today };
    case 'monat':
      return { from: `${today.slice(0, 7)}-01`, to: today };
    case 'semester':
      return { from: semesterOf(today).start, to: today };
  }
}

/** Tage von `from` bis `to` einschließlich (über die Zeitumstellung hinweg richtig). */
export function dayCount(from: string, to: string): number {
  return Math.round((parseIsoDate(to).getTime() - parseIsoDate(from).getTime()) / MS_PER_DAY) + 1;
}

/**
 * Einheit, wenn niemand eine gewählt hat: bis 31 Tage je Tag, bis 250 Tage (jedes Semester) je
 * Woche, darüber je Monat. So bleibt die Zeitreihe lesbar (rund 5 bis 36 Punkte, außer bei
 * kurzen Zeiträumen) und die Tabelle daneben kurz.
 */
export function defaultUnit(from: string, to: string): Granularity {
  const days = dayCount(from, to);
  if (days <= 31) return 'day';
  if (days <= 250) return 'week';
  return 'month';
}

export interface StatsSearch {
  range: RangeChoice;
  /** Erster und letzter Tag; bei `eigener` so, wie sie in der Adresse stehen (leer = fehlt). */
  fromDay: string;
  toDay: string;
  unit: Granularity;
  /** Ob die Einheit ausdrücklich gewählt ist (sonst folgt sie der Länge des Zeitraums). */
  unitChosen: boolean;
  building?: number;
}

function positiveId(value: string | null): number | undefined {
  const id = Number(value);
  return value && Number.isInteger(id) && id > 0 ? id : undefined;
}

function day(value: string | null): string {
  return value !== null && ISO_DATE.test(value) ? value : '';
}

/** Auswahl aus der Adresse; Unbrauchbares fällt auf den Standard zurück. */
export function readStatsSearch(params: URLSearchParams, today: string): StatsSearch {
  const raw = params.get('zeitraum');
  // Ein Link mit `von`/`bis`, aber ohne `zeitraum` meint ebenfalls einen eigenen Zeitraum
  const custom = raw === 'eigener' || (raw === null && (params.has('von') || params.has('bis')));
  let range: RangeChoice = DEFAULT_RANGE;
  let fromDay: string;
  let toDay: string;
  if (custom) {
    range = 'eigener';
    fromDay = day(params.get('von'));
    toDay = day(params.get('bis'));
  } else {
    if (QUICK_RANGES.some((option) => option.value === raw)) range = raw as QuickRange;
    ({ from: fromDay, to: toDay } = quickRange(range as QuickRange, today));
  }
  const chosen = UNITS.find((unit) => unit.param === params.get('einheit'));
  const unit =
    chosen?.value ?? (fromDay && toDay && fromDay <= toDay ? defaultUnit(fromDay, toDay) : 'day');
  return {
    range,
    fromDay,
    toDay,
    unit,
    unitChosen: chosen !== undefined,
    building: positiveId(params.get('gebaeude')),
  };
}

export type StatsQueryResult = { query: StatsQuery } | { errors: { from?: string; to?: string } };

/**
 * Abfrage für `GET /admin/stats` oder die Fehler an den Feldern, mit denselben Regeln wie
 * `StatsService` (sonst antwortete die API mit 400): beide Tage nötig, „Von“ nicht nach heute,
 * „Bis“ nicht vor „Von“, höchstens 366 Tage. Ein „Bis“ nach heute ist erlaubt; der Server
 * schneidet bei „jetzt“ ab.
 */
export function statsQuery(search: StatsSearch, today: string): StatsQueryResult {
  const errors: { from?: string; to?: string } = {};
  const { fromDay: from, toDay: to } = search;
  if (!from) errors.from = 'Gib den ersten Tag ein.';
  else if (from > today) errors.from = '„Von“ liegt in der Zukunft. Wähle heute oder früher.';
  if (!to) errors.to = 'Gib den letzten Tag ein.';
  else if (from && to < from) errors.to = '„Bis“ liegt vor „Von“. Wähle einen Tag ab dem ersten.';
  else if (from && dayCount(from, to) > MAX_DAYS) {
    errors.to = `Höchstens ${MAX_DAYS} Tage auf einmal. Wähle einen späteren „Von“ oder früheren „Bis“.`;
  }
  if (errors.from || errors.to) return { errors };
  return {
    query: {
      from,
      to,
      granularity: search.unit,
      ...(search.building !== undefined ? { building: search.building } : {}),
    },
  };
}

/** Ob die Auswahl vom Standard abweicht (dann gibt es „Auswahl zurücksetzen“). */
export function isDefaultSearch(search: StatsSearch): boolean {
  return search.range === DEFAULT_RANGE && !search.unitChosen && search.building === undefined;
}

/** Änderungen an der Adresse für eine Schnellwahl: `von`/`bis` fallen weg. */
export function quickRangeParams(choice: QuickRange): Record<string, string | null> {
  return { zeitraum: choice === DEFAULT_RANGE ? null : choice, von: null, bis: null };
}

/**
 * Änderungen an der Adresse, wenn jemand „Von“ oder „Bis“ ändert: Der Zeitraum wird ein eigener;
 * der andere Tag bleibt, wie er gerade dasteht (auch aus einer Schnellwahl).
 */
export function customRangeParams(
  search: StatsSearch,
  field: 'von' | 'bis',
  value: string,
): Record<string, string | null> {
  return {
    zeitraum: 'eigener',
    von: field === 'von' ? value : search.fromDay,
    bis: field === 'bis' ? value : search.toDay,
  };
}

/** Parameter `einheit` für eine Zeiteinheit. */
export function unitParam(unit: Granularity): string {
  return UNITS.find((option) => option.value === unit)!.param;
}
