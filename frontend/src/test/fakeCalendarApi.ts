import type { CalendarFeed, CreatedCalendarFeed } from '@/api/calendar';
import type { RoomDetails } from '@/api/rooms';
import type { User } from '@/auth/types';
import { wallClock } from '@/lib/zone';
import type { FakeApiOverrides, FakeBooking } from '@/test/fakeApi';

/*
 * Kalenderexport (INT-41) für Vitest, wie `CalendarController` im Backend und `calendar.cjs` im
 * Ersatz für den Browser, aber ohne die Texte der Termine: Die Datei ist ein kleiner, gültiger
 * Kalender mit Raum und Zeit; was genau darin steht, prüfen die Tests des Backends und E2E.
 * - `GET /bookings/{id}.ics`: buchende Person und Admins, sonst 403, unbekannt 404
 * - `GET /bookings/me.ics?token=…`: ohne Anmeldung; nur der zuletzt erstellte Schlüssel gilt
 * - `GET`, `POST`, `DELETE /me/calendar-feed`
 * Ohne Abhängigkeit zur Laufzeit von `fakeApi.ts` (der bindet dieses Modul ein): Buchungen, Räume
 * und Nutzer kommen als Getter herein.
 */

type FakeHandler = NonNullable<FakeApiOverrides['other']>;

/** Ein Abo im Speicher: der Schlüssel im Klartext, damit Tests ihn lesen können. */
export interface FakeCalendarFeed {
  token: string;
  createdAt: Date;
  lastUsedAt: Date | null;
}

export interface FakeCalendarApi {
  /** Abo je Nutzer-ID; Tests können es vorab anlegen oder lesen. */
  feeds: Map<number, FakeCalendarFeed>;
  handle: FakeHandler;
}

/** Adresse der App im Test (wie `calendar.app-url`). */
export const FAKE_APP_URL = 'https://raumbuchung.example.org';

const MS_PER_MINUTE = 60_000;

function json(status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': status >= 400 ? 'application/problem+json' : 'application/json' },
  });
}

const problem = (status: number, detail: string) =>
  json(status, { type: 'about:blank', status, detail });

/** `20261109T100000` in Wien. */
function vienna(date: Date): string {
  const { year, month, day, hour, minute, second } = wallClock(date);
  const two = (value: number) => String(value).padStart(2, '0');
  return `${year}${two(month)}${two(day)}T${two(hour)}${two(minute)}${two(second)}`;
}

/** Kleiner Kalender mit den Pflichtangaben, CRLF wie RFC 5545. */
export function fakeIcs(
  events: { booking: FakeBooking; room: RoomDetails | undefined }[],
  name?: string,
): string {
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//MCI Raumbuchung//Buchungen//DE'];
  lines.push('METHOD:PUBLISH');
  if (name) lines.push(`X-WR-CALNAME:${name}`);
  for (const { booking, room } of events) {
    const cancelled = booking.status === 'CANCELLED' || booking.status === 'RELEASED';
    lines.push(
      'BEGIN:VEVENT',
      `UID:buchung-${booking.id}@raumbuchung.example.org`,
      `DTSTART;TZID=Europe/Vienna:${vienna(booking.start)}`,
      `DTEND;TZID=Europe/Vienna:${vienna(booking.end)}`,
      `STATUS:${cancelled ? 'CANCELLED' : 'CONFIRMED'}`,
      `SUMMARY:Raumbuchung ${room?.name ?? ''}`,
      'END:VEVENT',
    );
  }
  lines.push('END:VCALENDAR');
  return lines.join('\r\n') + '\r\n';
}

function ics(text: string, disposition: string) {
  return new Response(text, {
    status: 200,
    headers: {
      'Content-Type': 'text/calendar;charset=UTF-8',
      'Content-Disposition': disposition,
    },
  });
}

let tokenCounter = 0;

/** 43 Zeichen Base64url wie im Backend; im Test fortlaufend statt zufällig. */
function nextToken(): string {
  tokenCounter += 1;
  return `test${String(tokenCounter).padStart(4, '0')}`.padEnd(43, 'A');
}

export function createFakeCalendarApi({
  bookings,
  rooms,
  users,
  feeds = new Map<number, FakeCalendarFeed>(),
}: {
  bookings: () => FakeBooking[];
  rooms: () => RoomDetails[];
  users: () => User[];
  feeds?: Map<number, FakeCalendarFeed>;
}): FakeCalendarApi {
  const roomOf = (id: number) => rooms().find((room) => room.id === id);

  const handle: FakeHandler = ({ url, init, headers }) => {
    const path = url.pathname.replace(/^\/api\/v1/, '');
    const method = (init?.method ?? 'GET').toUpperCase();

    if (path === '/bookings/me.ics' && method === 'GET') {
      const token = url.searchParams.get('token');
      if (token === null) return problem(400, "Required parameter 'token' is not present.");
      const owner = [...feeds.entries()].find(([, feed]) => feed.token === token)?.[0];
      if (owner === undefined) {
        return problem(404, 'Dieser Kalender-Link gilt nicht mehr.');
      }
      feeds.get(owner)!.lastUsedAt = new Date();
      const from = new Date(Date.now() - 30 * 24 * 60 * MS_PER_MINUTE);
      const own = bookings()
        .filter((booking) => booking.userId === owner && booking.end > from)
        .map((booking) => ({ booking, room: roomOf(booking.roomId) }));
      return ics(fakeIcs(own, 'MCI Raumbuchung'), 'inline; filename="raumbuchung.ics"');
    }

    const single = /^\/bookings\/(\d+)\.ics$/.exec(path);
    if (!single && path !== '/me/calendar-feed') return undefined;

    const bearer = headers.get('Authorization')?.replace('Bearer ', '');
    const user = users().find((candidate) => bearer === `token-${candidate.id}`);
    if (!user) return new Response(null, { status: 401 });

    if (single) {
      if (method !== 'GET') return json(405, {});
      const booking = bookings().find((candidate) => candidate.id === Number(single[1]));
      if (!booking) return problem(404, `Buchung ${single[1]} existiert nicht.`);
      if (booking.userId !== user.id && user.role !== 'ADMIN') {
        return problem(403, 'Nur die buchende Person und Admins können diese Buchung exportieren.');
      }
      return ics(
        fakeIcs([{ booking, room: roomOf(booking.roomId) }]),
        `attachment; filename="raumbuchung-${booking.id}.ics"`,
      );
    }

    if (method === 'GET') {
      const feed = feeds.get(user.id);
      const body: CalendarFeed = {
        active: Boolean(feed),
        createdAt: feed ? feed.createdAt.toISOString() : null,
        lastUsedAt: feed?.lastUsedAt ? feed.lastUsedAt.toISOString() : null,
      };
      return json(200, body);
    }
    if (method === 'POST') {
      const feed: FakeCalendarFeed = {
        token: nextToken(),
        createdAt: new Date(),
        lastUsedAt: null,
      };
      feeds.set(user.id, feed);
      const body: CreatedCalendarFeed = {
        url: `${FAKE_APP_URL}/api/v1/bookings/me.ics?token=${feed.token}`,
        createdAt: feed.createdAt.toISOString(),
      };
      return json(201, body);
    }
    if (method === 'DELETE') {
      feeds.delete(user.id);
      return new Response(null, { status: 204 });
    }
    return json(405, {});
  };

  return { feeds, handle };
}
