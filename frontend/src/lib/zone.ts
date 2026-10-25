/*
 * Zeitzone des MCI (Bug INT-58). Das Backend rechnet Kalendertage und Öffnungszeiten in Europe/Vienna
 * (`TimelineService.MCI_ZONE`, `date` der Timeline ist ein Kalendertag in Wien) und liefert
 * Zeitpunkte in UTC. Die App rechnet und zeigt deshalb fest in Wiener Zeit, egal in welcher Zone
 * das Gerät läuft (Laptop auf Reisen, Tablet mit falsch eingestellter Zone, Rechner im Ausland).
 *
 * Zeitpunkte bleiben `Date`; Kalendertag und Uhrzeit in Wien kommen nur aus dieser Datei, Formate
 * aus `lib/time.ts`. Getter und Konstruktoren in Ortszeit des Geräts (`getHours`, `getDate`,
 * `new Date(2026, 9, 14)`, `new Date('2026-10-14T09:00')`) sperrt ESLint.
 *
 * Ein Tag ist hier die Mitternacht in Wien als Zeitpunkt. Am Tag der Zeitumstellung hat er 23 oder
 * 25 Stunden; gerechnet wird deshalb nach der Wanduhr: 07:00 bleibt 420 Minuten nach Mitternacht.
 */

export const ZONE = 'Europe/Vienna';

const MS_PER_HOUR = 3_600_000;
const MS_PER_DAY = 86_400_000;
const MINUTES_PER_DAY = 24 * 60;

/** Datum und Uhrzeit, wie sie die Uhren in Wien zeigen. */
export interface WallClock {
  year: number;
  /** 1 bis 12 */
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
  /** Tag der Woche, Montag = 0 */
  weekday: number;
}

const partsFormat = new Intl.DateTimeFormat('en-US', {
  timeZone: ZONE,
  hourCycle: 'h23',
  year: 'numeric',
  month: 'numeric',
  day: 'numeric',
  hour: 'numeric',
  minute: 'numeric',
  second: 'numeric',
});

// Abstand je UTC-Stunde: Wien stellt die Uhr nur zur vollen UTC-Stunde um (01:00 UTC), innerhalb
// einer Stunde gilt also ein Abstand. Eine Woche im Raster fragt Tausende Zeitpunkte ab;
// `formatToParts` läuft so nur einmal je Stunde.
const offsets = new Map<number, number>();

/** Abstand der Wiener Uhr zu UTC zum Zeitpunkt `time`, in Millisekunden (1 h im Winter, 2 h im Sommer). */
function offsetAt(time: number): number {
  const hour = Math.floor(time / MS_PER_HOUR);
  const cached = offsets.get(hour);
  if (cached !== undefined) return cached;
  const start = hour * MS_PER_HOUR;
  const part: Partial<Record<Intl.DateTimeFormatPartTypes, number>> = {};
  for (const { type, value } of partsFormat.formatToParts(start)) part[type] = Number(value);
  const offset =
    Date.UTC(
      part.year ?? 1970,
      (part.month ?? 1) - 1,
      part.day ?? 1,
      part.hour ?? 0,
      part.minute ?? 0,
      part.second ?? 0,
    ) - start;
  if (offsets.size > 10_000) offsets.clear();
  offsets.set(hour, offset);
  return offset;
}

/** Datum und Uhrzeit in Wien zum Zeitpunkt `date`. */
export function wallClock(date: Date): WallClock {
  const time = date.getTime();
  // Die Wiener Wanduhr als UTC-Zeitpunkt: ab hier nur noch UTC-Getter, nie die Zone des Geräts
  const shifted = new Date(time + offsetAt(time));
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth() + 1,
    day: shifted.getUTCDate(),
    hour: shifted.getUTCHours(),
    minute: shifted.getUTCMinutes(),
    second: shifted.getUTCSeconds(),
    weekday: (shifted.getUTCDay() + 6) % 7,
  };
}

/**
 * Der Zeitpunkt, zu dem die Uhren in Wien diesen Tag und diese Uhrzeit zeigen; Monat 1 bis 12.
 * Überläufe rechnet die Wanduhr weiter (Minute 1500 ist 01:00 am Folgetag, der 32.10. der 1.11.).
 * Gibt es die Uhrzeit wegen der Zeitumstellung zweimal (02:30 am 25.10.2026), gilt die frühere;
 * gibt es sie nicht (02:30 am 28.03.2027), rückt sie um die Umstellung vor (03:30). So rechnet auch
 * `new Date(…)` in Ortszeit.
 */
export function viennaTime(
  year: number,
  month: number,
  day: number,
  hours = 0,
  minutes = 0,
  seconds = 0,
  ms = 0,
): Date {
  const wall = Date.UTC(year, month - 1, day, hours, minutes, seconds, ms);
  // Umstellungen liegen Monate auseinander: der Abstand einen Tag davor und einen Tag danach
  // sind die einzigen, die in Frage kommen
  const before = offsetAt(wall - MS_PER_DAY);
  const after = offsetAt(wall + MS_PER_DAY);
  let earliest: number | null = null;
  for (const offset of [before, after]) {
    const time = wall - offset;
    if (offsetAt(time) === offset && (earliest === null || time < earliest)) earliest = time;
  }
  // Keiner passt: die Uhrzeit liegt in der Lücke beim Vorstellen, gerechnet mit dem Abstand davor
  return new Date(earliest ?? wall - before);
}

// ----- Kalendertage -----

// Nummer des Wiener Kalendertags, unabhängig von der Länge des Tages (23/25 Stunden)
function dayNumber(date: Date): number {
  const { year, month, day } = wallClock(date);
  return Date.UTC(year, month - 1, day) / MS_PER_DAY;
}

/** Mitternacht in Wien am Kalendertag von `date`. */
export function startOfDay(date: Date): Date {
  const { year, month, day } = wallClock(date);
  return viennaTime(year, month, day);
}

/** Mitternacht in Wien `days` Kalendertage nach dem Tag von `date`; über die Zeitumstellung hinweg richtig. */
export function addDays(date: Date, days: number): Date {
  const { year, month, day } = wallClock(date);
  return viennaTime(year, month, day + days);
}

/** Tag der Woche in Wien, Montag = 0. */
export function weekIndex(date: Date): number {
  return wallClock(date).weekday;
}

/** Montag der Woche, Mitternacht in Wien. */
export function startOfWeek(date: Date): Date {
  return addDays(date, -weekIndex(date));
}

/** Derselbe Kalendertag in Wien. */
export function isSameDay(a: Date, b: Date): boolean {
  return dayNumber(a) === dayNumber(b);
}

/** Kalendertag in Wien als `JJJJ-MM-TT`, wie ihn die API als `date` erwartet und ein Datumsfeld zeigt. */
export function isoDate(date: Date): string {
  const { year, month, day } = wallClock(date);
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/** `JJJJ-MM-TT` als Mitternacht in Wien. `new Date('2026-10-14')` wäre Mitternacht in UTC. */
export function parseIsoDate(value: string): Date {
  const [year = 1970, month = 1, day = 1] = value.split('-').map(Number);
  return viennaTime(year, month, day);
}

// ----- Uhrzeiten nach der Wanduhr -----

/**
 * Minuten seit Mitternacht von `day` nach der Wiener Wanduhr: 07:00 ist immer 420, auch am Tag der
 * Zeitumstellung. Zeitpunkte am Vortag sind negativ, am Folgetag ab 1440.
 */
export function minutesInDay(date: Date, day: Date): number {
  const { hour, minute, second } = wallClock(date);
  return (dayNumber(date) - dayNumber(day)) * MINUTES_PER_DAY + hour * 60 + minute + second / 60;
}

/** Zeitpunkt `minutes` Minuten nach Mitternacht von `day`, nach der Wiener Wanduhr. */
export function atMinutes(day: Date, minutes: number): Date {
  const { year, month, day: date } = wallClock(day);
  return viennaTime(year, month, date, 0, minutes);
}

/**
 * Uhrzeit `HH:MM` aus einem Eingabefeld am Wiener Kalendertag von `day`; `null`, wenn das Feld leer
 * oder keine gültige Uhrzeit ist. Ein Zeitfeld meint immer Wiener Zeit, auch auf Geräten anderswo.
 */
export function atClockTime(day: Date, value: string): Date | null {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value);
  if (!match) return null;
  return atMinutes(day, Number(match[1]) * 60 + Number(match[2]));
}
