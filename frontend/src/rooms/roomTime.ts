import { timeFormat, zonedFormat } from '@/lib/time';
import { isSameDay } from '@/lib/zone';

const day = zonedFormat({ weekday: 'short', day: 'numeric', month: 'numeric' });

export function formatTime(date: Date): string {
  return timeFormat.format(date);
}

/** „Mi., 14.10.“ */
export function formatDay(date: Date): string {
  return day.format(date);
}

/** Uhrzeit, an anderen Tagen mit Datum davor: „14:00“ oder „Do., 15.10., 09:00“. */
export function formatWhen(date: Date, now = new Date()): string {
  return isSameDay(date, now) ? formatTime(date) : `${formatDay(date)}, ${formatTime(date)}`;
}
