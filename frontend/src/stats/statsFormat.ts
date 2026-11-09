import type { Granularity, HeatmapCell, RoomStats, StatsBucket } from '@/api/stats';
import { zonedFormat } from '@/lib/time';
import { addDays, parseIsoDate } from '@/lib/zone';

/*
 * Zahlen, Beschriftungen und Rechnen der Statistik (INT-40), ohne React. Zahlen deutsch
 * (Österreich) mit Dezimalkomma; `null` aus der API heißt „nicht berechenbar“ und steht als „–“
 * da, nie als 0 (Hinweis Josef, TASKS.md INT-40).
 */

const oneDecimal = new Intl.NumberFormat('de-AT', { maximumFractionDigits: 1 });
const fixedOneDecimal = new Intl.NumberFormat('de-AT', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});
const whole = new Intl.NumberFormat('de-AT', { maximumFractionDigits: 0 });

/** Geschütztes Leerzeichen zwischen Zahl und Einheit, damit „42 %“ nicht umbricht. */
const NBSP = '\u00a0';

/** Strich für „nicht berechenbar“. */
export const NO_VALUE = '–';

export function percentText(value: number | null): string {
  return value === null ? NO_VALUE : `${oneDecimal.format(value)}${NBSP}%`;
}

export function countText(value: number): string {
  return whole.format(value);
}

/** „1 Buchung“, „12 Buchungen“. */
export function bookingCountText(count: number): string {
  return count === 1 ? '1 Buchung' : `${whole.format(count)} Buchungen`;
}

export function hoursText(value: number): string {
  return `${oneDecimal.format(value)}${NBSP}h`;
}

export function minutesText(value: number | null): string {
  return value === null ? NO_VALUE : `${whole.format(value)}${NBSP}Min`;
}

/** Ø gleichzeitig belegte Räume: eine Nachkommastelle, sehr kleine Werte als „< 0,1“. */
export function roomsAverageText(value: number): string {
  if (value === 0) return '0';
  if (value < 0.05) return `<${NBSP}0,1`;
  return fixedOneDecimal.format(value);
}

// ----- Zeiteinheiten -----

const dayTick = zonedFormat({ day: 'numeric', month: 'numeric' });
const dayLong = zonedFormat({ weekday: 'short', day: 'numeric', month: 'short' });
const monthTick = zonedFormat({ month: 'short' });
const monthYearTick = zonedFormat({ month: 'short', year: '2-digit' });
const monthLong = zonedFormat({ month: 'long', year: 'numeric' });
const dateLong = zonedFormat({ day: 'numeric', month: 'long', year: 'numeric' });
const dateNoYear = zonedFormat({ day: 'numeric', month: 'long' });

/** Kalenderwoche nach ISO 8601 (Woche mit dem ersten Donnerstag ist KW 1). */
export function isoWeek(day: string): number {
  const [year = 1970, month = 1, date = 1] = day.split('-').map(Number);
  // Reines Kalenderrechnen in UTC, unabhängig von jeder Zone
  const value = new Date(Date.UTC(year, month - 1, date));
  const weekday = (value.getUTCDay() + 6) % 7;
  value.setUTCDate(value.getUTCDate() - weekday + 3);
  const thursdayYear = value.getUTCFullYear();
  const firstThursday = new Date(Date.UTC(thursdayYear, 0, 4));
  const firstWeekday = (firstThursday.getUTCDay() + 6) % 7;
  firstThursday.setUTCDate(firstThursday.getUTCDate() - firstWeekday + 3);
  return 1 + Math.round((value.getTime() - firstThursday.getTime()) / (7 * 86_400_000));
}

/**
 * Kurze Beschriftung einer Zeiteinheit an der Achse: „3.11.“, „KW 45“, „Nov.“ (mit Jahr, wenn die
 * Reihe über einen Jahreswechsel geht).
 */
export function bucketTick(start: string, unit: Granularity, acrossYears = false): string {
  const date = parseIsoDate(start);
  if (unit === 'day') return dayTick.format(date);
  if (unit === 'week') return `KW${NBSP}${isoWeek(start)}`;
  return (acrossYears ? monthYearTick : monthTick).format(date);
}

/** Ausgeschriebene Zeiteinheit für Tabellen: „Mo., 3. Nov.“, „KW 45 ab Mo., 2. Nov.“, „November 2026“. */
export function bucketLabel(start: string, unit: Granularity): string {
  const date = parseIsoDate(start);
  if (unit === 'day') return dayLong.format(date);
  if (unit === 'week') return `KW${NBSP}${isoWeek(start)} ab ${dayLong.format(date)}`;
  return monthLong.format(date);
}

/** Ob eine Reihe über einen Jahreswechsel geht (dann tragen die Monate das Jahr). */
export function spansYears(series: StatsBucket[]): boolean {
  const years = new Set(series.map((bucket) => bucket.start.slice(0, 4)));
  return years.size > 1;
}

/** Erster Tag nach der Einheit (Wien), also ihr Ende: nächster Tag, nächste Woche, nächster Monat. */
export function bucketEnd(start: string, unit: Granularity): Date {
  if (unit !== 'month') return addDays(parseIsoDate(start), unit === 'week' ? 7 : 1);
  const [year, month] = start.split('-').map(Number) as [number, number];
  return parseIsoDate(
    month === 12 ? `${year + 1}-01-01` : `${year}-${String(month + 1).padStart(2, '0')}-01`,
  );
}

/**
 * Ob die letzte Einheit der Reihe nur zum Teil gezählt ist: `running`, solange sie noch läuft (der
 * Server schneidet bei jetzt ab, `until` liegt vor dem Ende von `toDate`), `cut`, wenn der
 * Zeitraum vor ihrem Ende aufhört (Bis an einem Mittwoch, Einheit Woche). Sonst `null`. Ohne den
 * Hinweis sähe die laufende Woche am Montag früh wie ein Einbruch auf fast null aus.
 */
export function lastBucketState(
  series: StatsBucket[],
  unit: Granularity,
  until: string,
  toDate: string,
): 'running' | 'cut' | null {
  const last = series.at(-1);
  if (!last) return null;
  const end = new Date(until).getTime();
  if (bucketEnd(last.start, unit).getTime() <= end) return null;
  return end < addDays(parseIsoDate(toDate), 1).getTime() ? 'running' : 'cut';
}

/**
 * Zeitraum als Satzteil: „1. September bis 1. November 2026“, über einen Jahreswechsel
 * „1. Dezember 2026 bis 31. Jänner 2027“, ein Tag allein „1. November 2026“.
 */
export function periodText(from: string, to: string): string {
  if (from === to) return dateLong.format(parseIsoDate(from));
  const sameYear = from.slice(0, 4) === to.slice(0, 4);
  const start = (sameYear ? dateNoYear : dateLong).format(parseIsoDate(from));
  return `${start} bis ${dateLong.format(parseIsoDate(to))}`;
}

/** Ein Tag ausgeschrieben: „1. September 2026“. */
export function dateText(day: string): string {
  return dateLong.format(parseIsoDate(day));
}

export const UNIT_NAMES: Record<Granularity, string> = {
  day: 'Tag',
  week: 'Woche',
  month: 'Monat',
};

// ----- Räume -----

/**
 * Räume für Balken und Tabelle: höchste Auslastung zuerst, Räume ohne Öffnungszeit (kein Wert)
 * am Ende, sonst nach Name.
 */
export function roomsByUtilization(rooms: RoomStats[]): RoomStats[] {
  return [...rooms].sort((a, b) => {
    if (a.utilizationPercent === null || b.utilizationPercent === null) {
      if (a.utilizationPercent !== b.utilizationPercent) {
        return a.utilizationPercent === null ? 1 : -1;
      }
    } else if (a.utilizationPercent !== b.utilizationPercent) {
      return b.utilizationPercent - a.utilizationPercent;
    }
    return a.roomName.localeCompare(b.roomName, 'de') || a.roomId - b.roomId;
  });
}

// ----- Stoßzeiten -----

export const WEEKDAY_NAMES = [
  'Montag',
  'Dienstag',
  'Mittwoch',
  'Donnerstag',
  'Freitag',
  'Samstag',
  'Sonntag',
] as const;
export const WEEKDAY_SHORT = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'] as const;

/** Stufen der Heatmap: 0 = keine Belegung, 1 bis 4 = Viertel des Höchstwerts. */
export type HeatLevel = 0 | 1 | 2 | 3 | 4;

export interface PeakGrid {
  /** Gezeigte Stunden (Zeilen): mindestens 07 bis 21 Uhr, mehr, wenn außerhalb belegt war. */
  hours: number[];
  /** Höchster Wert „Ø belegte Räume“ einer Zelle; 0, wenn nichts belegt war. */
  max: number;
  /** Zelle zu ISO-Wochentag (1 = Montag) und Stunde. */
  cell: (weekday: number, hour: number) => HeatmapCell;
  /** Obergrenzen der Stufen 1 bis 4 für die Legende. */
  steps: { level: HeatLevel; upTo: number }[];
}

/** Öffnungszeit des Demo-Seeds und der meisten Gebäude: 07:00 bis 22:00. */
const FIRST_HOUR = 7;
const LAST_HOUR = 21;

/** Stufe eines Werts: Anteil am Höchstwert in Vierteln, aufgerundet; 0 nur ohne Belegung. */
export function heatLevel(value: number, max: number): HeatLevel {
  if (value <= 0 || max <= 0) return 0;
  return Math.min(4, Math.max(1, Math.ceil((value / max) * 4))) as HeatLevel;
}

/** Raster der Stoßzeiten aus den 168 Zellen der API (fehlende Zellen gelten als 0). */
export function peakGrid(cells: HeatmapCell[]): PeakGrid {
  const byKey = new Map(cells.map((cell) => [`${cell.weekday}-${cell.hour}`, cell]));
  const used = cells.filter((cell) => cell.occupiedHours > 0);
  const first = Math.min(FIRST_HOUR, ...used.map((cell) => cell.hour));
  const last = Math.max(LAST_HOUR, ...used.map((cell) => cell.hour));
  const max = Math.max(0, ...cells.map((cell) => cell.averageOccupiedRooms));
  return {
    hours: Array.from({ length: last - first + 1 }, (_, index) => first + index),
    max,
    cell: (weekday, hour) =>
      byKey.get(`${weekday}-${hour}`) ?? {
        weekday,
        hour,
        occupiedHours: 0,
        averageOccupiedRooms: 0,
      },
    steps: ([1, 2, 3, 4] as const).map((level) => ({ level, upTo: (max * level) / 4 })),
  };
}

/** Stunden mit Belegung, die stärkste zuerst (Tabelle der Stoßzeiten). */
export function rankedPeaks(cells: HeatmapCell[]): HeatmapCell[] {
  return cells
    .filter((cell) => cell.occupiedHours > 0)
    .sort(
      (a, b) =>
        b.averageOccupiedRooms - a.averageOccupiedRooms ||
        b.occupiedHours - a.occupiedHours ||
        a.weekday - b.weekday ||
        a.hour - b.hour,
    );
}

/** Stunde als „09:00“, die Spanne als „09:00 bis 10:00“. */
export function hourText(hour: number): string {
  return `${String(hour).padStart(2, '0')}:00`;
}

export function hourSpanText(hour: number): string {
  return `${hourText(hour)} bis ${hourText((hour + 1) % 24)}`;
}
