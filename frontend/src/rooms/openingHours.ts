import type { OpeningHours, Weekday } from '@/api/rooms';
import { timeFormat } from '@/lib/time';
import { addDays, isSameDay, startOfDay } from '@/timeline/slots';

/*
 * Öffnungszeiten als Woche für die Raumseite. Die API liefert Wochentage mit Uhrzeiten in Ortszeit
 * des MCI; gerechnet wird wie in der Timeline nach der Wanduhr (Minuten seit Mitternacht).
 */

/** Wochentage, Montag zuerst; der Index ist überall der Tag der Woche (Montag = 0). */
export const WEEK: Weekday[] = [
  'MONDAY',
  'TUESDAY',
  'WEDNESDAY',
  'THURSDAY',
  'FRIDAY',
  'SATURDAY',
  'SUNDAY',
];

/** Öffnungszeit eines Tages in Minuten seit Mitternacht. */
export interface DayHours {
  open: number;
  close: number;
}

/** Gleiche Zeiten an aufeinanderfolgenden Tagen: `first` bis `last` (Indizes in `WEEK`). */
export interface HoursGroup {
  first: number;
  last: number;
  /** `null` = geschlossen. */
  hours: DayHours | null;
}

const TIME = /^(\d{2}):(\d{2})/;

/** `07:00` oder `07:00:00` (so schreibt Jackson `LocalTime`) als Minuten; `null`, wenn ungültig. */
export function parseTime(value: string): number | null {
  const match = TIME.exec(value);
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}

/** Minuten seit Mitternacht als `07:00`. */
export function clockText(minutes: number): string {
  const hours = String(Math.floor(minutes / 60)).padStart(2, '0');
  return `${hours}:${String(minutes % 60).padStart(2, '0')}`;
}

function toDayHours(entry: OpeningHours | undefined): DayHours | null {
  if (!entry) return null;
  const open = parseTime(entry.open);
  const close = parseTime(entry.close);
  return open !== null && close !== null && close > open ? { open, close } : null;
}

/**
 * Öffnungszeiten der Woche, Montag bis Sonntag, wie das Backend sie anwendet (`TimelineService`):
 * ein Eintrag des Raums ersetzt das Gebäude für diesen Wochentag; fehlt beides, ist geschlossen.
 */
export function weekHours(
  room: OpeningHours[],
  building: OpeningHours[] | undefined,
): (DayHours | null)[] {
  return WEEK.map((weekday) =>
    toDayHours(
      room.find((entry) => entry.weekday === weekday) ??
        building?.find((entry) => entry.weekday === weekday),
    ),
  );
}

function sameHours(a: DayHours | null, b: DayHours | null): boolean {
  return a === b || (a !== null && b !== null && a.open === b.open && a.close === b.close);
}

/** Aufeinanderfolgende Tage mit gleichen Zeiten zusammengefasst: „Montag bis Freitag“. */
export function groupWeek(week: (DayHours | null)[]): HoursGroup[] {
  const groups: HoursGroup[] = [];
  week.forEach((hours, index) => {
    const last = groups.at(-1);
    if (last && sameHours(last.hours, hours)) last.last = index;
    else groups.push({ first: index, last: index, hours });
  });
  return groups;
}

const weekdayName = new Intl.DateTimeFormat('de-AT', { weekday: 'long' });

/** Name des Wochentags; der 1. Jänner 2024 war ein Montag. */
export function dayName(index: number): string {
  return weekdayName.format(new Date(2024, 0, 1 + index));
}

/** „Montag“, „Samstag und Sonntag“, „Montag bis Freitag“. */
export function daysLabel(group: Pick<HoursGroup, 'first' | 'last'>): string {
  if (group.first === group.last) return dayName(group.first);
  const joiner = group.last === group.first + 1 ? 'und' : 'bis';
  return `${dayName(group.first)} ${joiner} ${dayName(group.last)}`;
}

/** „07:00 bis 22:00“ oder „geschlossen“. */
export function hoursLabel(hours: DayHours | null): string {
  return hours ? `${clockText(hours.open)} bis ${clockText(hours.close)}` : 'geschlossen';
}

/** Tag der Woche eines Datums, Montag = 0. */
export function weekIndex(date: Date): number {
  return (date.getDay() + 6) % 7;
}

/** „heute“, „morgen“ oder der Wochentag: ein Tag der kommenden Woche, von `now` aus gesehen. */
function dayWord(date: Date, now: Date): string {
  if (isSameDay(date, now)) return 'heute';
  if (isSameDay(date, addDays(startOfDay(now), 1))) return 'morgen';
  return dayName(weekIndex(date));
}

/** „heute um 07:00“, „morgen um 07:00“, „am Montag um 07:00“ (für „öffnet …“). */
export function openingText(opens: Date, now: Date): string {
  const day = dayWord(opens, now);
  const time = timeFormat.format(opens);
  return day === 'heute' || day === 'morgen' ? `${day} um ${time}` : `am ${day} um ${time}`;
}

/** „12:00“ heute, sonst „morgen um 07:00“ oder „Montag um 07:00“ (für „Frei ab …“). */
export function laterText(date: Date, now: Date): string {
  const time = timeFormat.format(date);
  return isSameDay(date, now) ? time : `${dayWord(date, now)} um ${time}`;
}
