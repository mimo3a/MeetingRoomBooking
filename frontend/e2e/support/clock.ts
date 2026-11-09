import type { Page } from '@playwright/test';

/**
 * Zone des MCI. Die App rechnet Tage und Öffnungszeiten fest in Wiener Zeit, unabhängig von der
 * Zone des Browsers (Playwright: `timezoneId` je Projekt); die Uhr wird deshalb in Wien gestellt.
 */
const ZONE = 'Europe/Vienna';

export interface PinnedTime {
  /** Der Zeitpunkt, den die Seite als „jetzt“ sieht. */
  now: Date;
  /** Sein Kalendertag in Wien als `JJJJ-MM-TT` (Datumsfeld, `date` der Timeline). */
  isoDay: string;
}

/**
 * Hält die Uhr im Browser auf dem nächsten Werktag (Montag bis Freitag) nach heute um 09:50 Uhr
 * Wiener Zeit an. „Jetzt buchen“ hängt an der Öffnungszeit (Seed: Montag bis Freitag 07:00 bis
 * 22:00, Samstag 08:00 bis 18:00, Sonntag zu); ohne feste Uhr wäre der Test abends, nachts und am
 * Sonntag rot. Nur `Date` steht still, Timer laufen weiter (Polling, Animationen). Der Server
 * rechnet weiter mit seiner echten Zeit: Der Status „frei“ kommt also von jetzt, Belegung und
 * Öffnungszeiten vom angehaltenen Tag. Für den Raum aus `bookingRoom` passt beides, er hat im Seed
 * keine kommenden Buchungen.
 */
export async function pinClockToNextWeekday(page: Page): Promise<PinnedTime> {
  const today = viennaDate(new Date());
  let day = addDays(today, 1);
  while (isWeekend(day)) day = addDays(day, 1);
  const now = viennaWallTime(day, 9, 50);
  await page.clock.setFixedTime(now);
  return { now, isoDay: isoDay(day) };
}

/**
 * Zeitpunkt am ersten Werktag (Montag bis Freitag), der mindestens `minDays` Kalendertage nach
 * heute in Wien liegt, um `hour:minute` Wiener Zeit. Für Buchungen, die Tests über die API anlegen:
 * in der Öffnungszeit (Seed: werktags 07:00 bis 22:00) und weit genug weg für jeden Mindestvorlauf.
 */
export function weekdayAt(minDays: number, hour: number, minute = 0): Date {
  let day = addDays(viennaDate(new Date()), minDays);
  while (isWeekend(day)) day = addDays(day, 1);
  return viennaWallTime(day, hour, minute);
}

interface CalendarDay {
  year: number;
  month: number;
  day: number;
}

function viennaParts(instant: Date): Record<string, number> {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: ZONE,
    hourCycle: 'h23',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
  }).formatToParts(instant);
  return Object.fromEntries(
    parts.filter((part) => part.type !== 'literal').map((part) => [part.type, Number(part.value)]),
  );
}

function viennaDate(instant: Date): CalendarDay {
  const parts = viennaParts(instant);
  return { year: parts.year!, month: parts.month!, day: parts.day! };
}

function addDays({ year, month, day }: CalendarDay, days: number): CalendarDay {
  const date = new Date(Date.UTC(year, month - 1, day + days));
  return { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1, day: date.getUTCDate() };
}

function isWeekend({ year, month, day }: CalendarDay): boolean {
  const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  return weekday === 0 || weekday === 6;
}

function isoDay({ year, month, day }: CalendarDay): string {
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/** Abstand Wiens zu UTC in Minuten zu einem Zeitpunkt (60 im Winter, 120 im Sommer). */
function offsetMinutes(instant: number): number {
  const parts = viennaParts(new Date(instant));
  const asUtc = Date.UTC(parts.year!, parts.month! - 1, parts.day!, parts.hour!, parts.minute!);
  return Math.round((asUtc - instant) / 60_000);
}

/** Zeitpunkt, an dem die Uhren in Wien an diesem Tag `hour:minute` zeigen. */
function viennaWallTime({ year, month, day }: CalendarDay, hour: number, minute: number): Date {
  const naive = Date.UTC(year, month - 1, day, hour, minute);
  const guess = naive - offsetMinutes(naive) * 60_000;
  return new Date(naive - offsetMinutes(guess) * 60_000);
}

/**
 * Zeitpunkt `plusDays` Kalendertage nach dem Wiener Tag `day` (`JJJJ-MM-TT`) um `hour:minute`
 * Wiener Zeit, über die Zeitumstellung richtig: die Termine einer Serie (INT-94) haben alle dieselbe
 * Wanduhrzeit.
 */
export function viennaDayAt(day: string, plusDays: number, hour: number, minute = 0): Date {
  const [year = 1970, month = 1, date = 1] = day.split('-').map(Number);
  return viennaWallTime(addDays({ year, month, day: date }, plusDays), hour, minute);
}

/** Wiener Kalendertag eines Zeitpunkts als `JJJJ-MM-TT` (Datumsfeld). */
export function viennaIsoDay(instant: Date): string {
  return isoDay(viennaDate(instant));
}
