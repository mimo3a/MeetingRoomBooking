'use strict';

/**
 * Zeitrechnung des Ersatz-Backends in Wiener Zeit, wie `TimelineService.MCI_ZONE` im Backend und
 * `src/lib/zone.ts` im Frontend: Kalendertage und Öffnungszeiten gelten in Europe/Vienna, egal in
 * welcher Zone der Rechner läuft (kein `process.env.TZ`, das sich sonst an Vite und Playwright
 * vererben würde). Ein Kalendertag ist hier ein Text `JJJJ-MM-TT` wie `LocalDate` im Backend.
 */

const ZONE = 'Europe/Vienna';
const MS_PER_MINUTE = 60_000;
const MS_PER_DAY = 86_400_000;

/** Wochentage wie `java.time.DayOfWeek`, Montag zuerst. */
const WEEKDAYS = ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY'];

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

/** Datum und Uhrzeit, wie die Uhren in Wien sie zum Zeitpunkt `time` (ms) zeigen. */
function wallClock(time) {
  const parts = {};
  for (const { type, value } of partsFormat.formatToParts(new Date(time))) {
    if (type !== 'literal') parts[type] = Number(value);
  }
  return parts;
}

/** Abstand der Wiener Uhr zu UTC in ms (1 h im Winter, 2 h im Sommer). */
function offsetAt(time) {
  const whole = time - (((time % 1000) + 1000) % 1000);
  const p = wallClock(whole);
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - whole;
}

const pad = (n) => String(n).padStart(2, '0');

/** Kalendertag in Wien zum Zeitpunkt `date`. */
function dayOf(date) {
  const p = wallClock(date.getTime());
  return `${p.year}-${pad(p.month)}-${pad(p.day)}`;
}

/**
 * Sekunden seit Mitternacht auf der Wiener Uhr, mit Bruchteilen (Vergleich mit Öffnungszeiten wie
 * `LocalTime`: 22:00:00.5 liegt nach 22:00).
 */
function secondsOfDay(date) {
  const time = date.getTime();
  const p = wallClock(time);
  return p.hour * 3600 + p.minute * 60 + p.second + (((time % 1000) + 1000) % 1000) / 1000;
}

function splitDay(day) {
  const [year, month, date] = day.split('-').map(Number);
  return { year, month, date };
}

/** Kalendertag plus `days` Tage. */
function addDays(day, days) {
  const { year, month, date } = splitDay(day);
  const shifted = new Date(Date.UTC(year, month - 1, date + days));
  return `${shifted.getUTCFullYear()}-${pad(shifted.getUTCMonth() + 1)}-${pad(shifted.getUTCDate())}`;
}

/** Wochentag eines Kalendertags (`MONDAY` …). */
function weekdayOf(day) {
  const { year, month, date } = splitDay(day);
  return WEEKDAYS[(new Date(Date.UTC(year, month - 1, date)).getUTCDay() + 6) % 7];
}

/**
 * Zeitpunkt, zu dem die Uhren in Wien an `day` die Uhrzeit `seconds` (seit Mitternacht) zeigen,
 * wie `LocalDateTime.atZone(MCI_ZONE)`: Gibt es die Uhrzeit wegen der Umstellung zweimal, gilt die
 * frühere; fällt sie in die Lücke, rückt sie um die Umstellung vor.
 */
function atSeconds(day, seconds) {
  const { year, month, date } = splitDay(day);
  const wall = Date.UTC(year, month - 1, date, 0, 0, seconds);
  const before = offsetAt(wall - MS_PER_DAY);
  const after = offsetAt(wall + MS_PER_DAY);
  let earliest = null;
  for (const offset of [before, after]) {
    const time = wall - offset;
    if (offsetAt(time) === offset && (earliest === null || time < earliest)) earliest = time;
  }
  return new Date(earliest ?? wall - before);
}

/** `HH:MM` oder `HH:MM:SS` als Sekunden seit Mitternacht. */
function clockSeconds(text) {
  const [hours = 0, minutes = 0, seconds = 0] = text.split(':').map(Number);
  return hours * 3600 + minutes * 60 + seconds;
}

/** Zeitpunkt der Uhrzeit `HH:MM[:SS]` an einem Kalendertag in Wien. */
function atClock(day, text) {
  return atSeconds(day, clockSeconds(text));
}

/** Mitternacht in Wien als Zeitpunkt (`date.atStartOfDay(MCI_ZONE)`). */
function startOfDay(day) {
  return atSeconds(day, 0);
}

/** Zeitpunkt wie Jackson `Instant` schreibt (`ISO_INSTANT`): ohne `.000`, wenn es keine Bruchteile gibt. */
function instantJson(date) {
  return date == null ? null : date.toISOString().replace('.000Z', 'Z');
}

const INSTANT =
  /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.(\d{1,9}))?(Z|[+-]\d{2}:\d{2})$/;

/**
 * Liest einen Zeitpunkt wie `Instant.parse` (mit `Z` oder Abstand, Sekunden Pflicht). Liefert
 * `null`, wenn der Text keiner ist. `subMillis` meldet Nanosekunden unter einer Millisekunde, die
 * `Date` verliert (für die Rasterprüfung „keine Sekunden, keine Nanosekunden“).
 */
function parseInstant(text) {
  const match = typeof text === 'string' ? INSTANT.exec(text) : null;
  if (!match) return null;
  const [, year, month, date, hour, minute, second, fraction = '', zone] = match;
  const parts = [year, month, date, hour, minute, second].map(Number);
  if (parts[1] < 1 || parts[1] > 12 || parts[2] < 1 || parts[2] > 31) return null;
  if (parts[3] > 23 || parts[4] > 59 || parts[5] > 59) return null;
  const digits = fraction.padEnd(9, '0');
  let time = Date.UTC(parts[0], parts[1] - 1, parts[2], parts[3], parts[4], parts[5]);
  time += Number(digits.slice(0, 3));
  if (zone !== 'Z') {
    const sign = zone.startsWith('-') ? -1 : 1;
    const [zoneHours, zoneMinutes] = zone.slice(1).split(':').map(Number);
    time -= sign * (zoneHours * 60 + zoneMinutes) * MS_PER_MINUTE;
  }
  return { date: new Date(time), subMillis: /[1-9]/.test(digits.slice(3)) };
}

module.exports = {
  MS_PER_MINUTE,
  MS_PER_DAY,
  WEEKDAYS,
  addDays,
  atClock,
  atSeconds,
  clockSeconds,
  dayOf,
  instantJson,
  parseInstant,
  secondsOfDay,
  startOfDay,
  weekdayOf,
};
