import type { NotificationList } from '@/api/notifications';
import { timeFormat, zonedFormat } from '@/lib/time';
import { addDays, isSameDay } from '@/lib/zone';

const dayFormat = zonedFormat({ weekday: 'short', day: 'numeric', month: 'short' });

/** Wann eine Benachrichtigung kam, in Wiener Zeit: „heute, 09:55“, „gestern, 17:02“, „Mo., 26. Okt., 09:55“. */
export function notificationTime(createdAt: string, now: Date): string {
  const at = new Date(createdAt);
  if (Number.isNaN(at.getTime())) return '';
  const time = timeFormat.format(at);
  if (isSameDay(at, now)) return `heute, ${time}`;
  if (isSameDay(at, addDays(now, -1))) return `gestern, ${time}`;
  return `${dayFormat.format(at)}, ${time}`;
}

/** Name der Glocke mit der Zahl der ungelesenen, für Screenreader (die Zahl am Icon ist `aria-hidden`). */
export function bellLabel(unread: number): string {
  return unread > 0 ? `Benachrichtigungen, ${unread} ungelesen` : 'Benachrichtigungen';
}

/** Zahl an der Glocke: ab zehn „9+“, damit das Schild klein bleibt. */
export function badgeText(unread: number): string {
  return unread > 9 ? '9+' : String(unread);
}

/**
 * Was eine höfliche Live-Region sagt, wenn beim Polling neue ungelesene dazukommen: der Titel der
 * neuesten, bei mehreren die Zahl. Beim ersten Laden nichts (das wäre bei jedem Seitenaufruf Lärm).
 */
export function arrivalText(
  previous: NotificationList | undefined,
  next: NotificationList,
): string {
  if (!previous) return '';
  const known = new Set(previous.items.map((item) => item.id));
  const fresh = next.items.filter((item) => !item.read && !known.has(item.id));
  if (fresh.length === 0) return '';
  if (fresh.length === 1) return `Neue Benachrichtigung: ${fresh[0]!.title}`;
  return `${fresh.length} neue Benachrichtigungen`;
}
