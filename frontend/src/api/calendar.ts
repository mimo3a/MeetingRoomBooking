import { apiFetch } from '@/api/client';

/*
 * Kalenderexport (Backend `booking/CalendarController`, INT-41): eine Buchung als iCalendar-Datei
 * (`GET /bookings/{id}.ics`, mit Token) und das Abo aller eigenen Buchungen über einen geheimen
 * Link (`GET /bookings/me.ics?token=…`, ohne Anmeldung, für Kalender-Apps). Den Link erstellt,
 * ersetzt und löscht die angemeldete Person unter `/me/calendar-feed`; das Backend speichert nur
 * einen Hash und liefert den Link deshalb genau einmal, in der Antwort auf das Erstellen.
 */

/** `CalendarFeedResponse`: gibt es ein Abo, seit wann, wann zuletzt abgeholt (ohne Link). */
export interface CalendarFeed {
  active: boolean;
  /** Erstellt bzw. zuletzt ersetzt; `null` ohne Abo. */
  createdAt: string | null;
  /** Zuletzt von einer Kalender-App abgeholt; `null` bis zum ersten Abruf. */
  lastUsedAt: string | null;
}

/** `CalendarFeedCreatedResponse`: der neue Link, nur in dieser Antwort. */
export interface CreatedCalendarFeed {
  url: string;
  createdAt: string;
}

export const calendarKeys = {
  feed: ['calendar-feed'] as const,
};

/**
 * So viele Tage zurück zeigt das Abo vergangene Buchungen, danach fallen sie aus dem Kalender:
 * der Standard von `calendar.feed-past-days` (`CALENDAR_FEED_PAST_DAYS`) im Backend. Die API
 * nennt den Wert nicht; stellt ein Betrieb ihn um, muss er hier mit.
 */
export const FEED_PAST_DAYS = 30;

export function fetchCalendarFeed(): Promise<CalendarFeed> {
  return apiFetch<CalendarFeed>('/me/calendar-feed');
}

/** Erstellt den Link oder ersetzt ihn; der alte gilt danach sofort nicht mehr. */
export function createCalendarFeed(): Promise<CreatedCalendarFeed> {
  return apiFetch<CreatedCalendarFeed>('/me/calendar-feed', { method: 'POST' });
}

/** Beendet das Abo: der Link gilt sofort nicht mehr (auch ohne Abo kein Fehler). */
export function deleteCalendarFeed(): Promise<void> {
  return apiFetch<void>('/me/calendar-feed', { method: 'DELETE' });
}

/**
 * Eine eigene Buchung als iCalendar-Text, mit Token wie jede Anfrage (ein einfacher Link schickte
 * keinen mit). `apiFetch` liest die Antwort als Text, wenn sie kein JSON ist; Problem Details bei
 * Fehlern sind erlaubt, sonst könnte Spring einen Fehler nicht als JSON schicken.
 */
export async function fetchBookingIcs(id: number): Promise<string> {
  const body = await apiFetch<unknown>(`/bookings/${id}.ics`, {
    headers: { Accept: 'text/calendar, application/problem+json' },
  });
  if (typeof body !== 'string' || !body.startsWith('BEGIN:VCALENDAR')) {
    throw new Error('Die Antwort ist keine Kalenderdatei.');
  }
  return body;
}

/**
 * Derselbe Link mit `webcal:`: Apple Kalender und Outlook am Computer öffnen ihn direkt als Abo.
 * `webcal:` meint dieselbe Adresse wie `https:` (bzw. `http:` in der Entwicklung).
 */
export function webcalUrl(url: string): string {
  return url.replace(/^https?:/i, 'webcal:');
}
