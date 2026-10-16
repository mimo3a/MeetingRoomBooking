import { ZONE } from '@/lib/zone';

/**
 * Format für Datum oder Uhrzeit: Deutsch (Österreich) und immer in Wiener Zeit, nie in der Zone
 * des Geräts (`lib/zone.ts`). Neue Formate nur hierüber, damit keines die Zone vergisst.
 */
export function zonedFormat(options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  return new Intl.DateTimeFormat('de-AT', { ...options, timeZone: ZONE });
}

/** Uhrzeit wie „10:42“. */
export const timeFormat = zonedFormat({ hour: '2-digit', minute: '2-digit' });

/** Datum ausgeschrieben wie „Dienstag, 13. Oktober“. */
export const dateFormat = zonedFormat({ weekday: 'long', day: 'numeric', month: 'long' });
