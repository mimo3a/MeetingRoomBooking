import type { CalendarFeed, CreatedCalendarFeed } from '@/api/calendar';
import type { RoomDetails } from '@/api/rooms';
import type { User } from '@/auth/types';
import { isoDate, wallClock } from '@/lib/zone';
import type { FakeApiOverrides, FakeBooking } from '@/test/fakeApi';

/*
 * Kalenderexport (INT-41) für Vitest, wie `CalendarController` im Backend und `calendar.cjs` im
 * Ersatz für den Browser, aber ohne die Texte der Beschreibung: Die Datei ist ein kleiner, gültiger
 * Kalender nach RFC 5545 (CRLF, gefaltet nach 75 Oktetten, `VTIMEZONE` zur `TZID`, je Termin `UID`,
 * `DTSTAMP`, Zeiten, `SEQUENCE`, `STATUS` und `TRANSP` wie im Backend, Titel mit „Storniert:“ bzw.
 * „Freigegeben:“). Was genau in der Beschreibung steht, prüfen die Tests des Backends und E2E;
 * die doppelte Stunde im Oktober schreibt nur das Backend in UTC.
 * - `GET /bookings/{id}.ics`: buchende Person und Admins, sonst 403, unbekannt 404; Dateiname wie
 *   `BookingCalendar.filename`
 * - `GET` und `HEAD /bookings/me.ics?token=…`: ohne Anmeldung; nur der zuletzt erstellte Schlüssel
 *   gilt (Konten sind hier immer aktiv); die letzten 30 Tage und alle kommenden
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
/** `BookingCalendar.UID_DOMAIN`: hängt nicht an der Adresse der App. */
export const UID_DOMAIN = 'raumbuchung.mci.edu';

const MS_PER_MINUTE = 60_000;
const FEED_PAST_DAYS = 30;
const CRLF = '\r\n';
const MAX_OCTETS = 75;

/** `IcsWriter.VTIMEZONE`: Wien mit den Regeln der EU seit 1996. */
const VTIMEZONE = [
  'BEGIN:VTIMEZONE',
  'TZID:Europe/Vienna',
  'X-LIC-LOCATION:Europe/Vienna',
  'BEGIN:DAYLIGHT',
  'TZNAME:CEST',
  'TZOFFSETFROM:+0100',
  'TZOFFSETTO:+0200',
  'DTSTART:19700329T020000',
  'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU',
  'END:DAYLIGHT',
  'BEGIN:STANDARD',
  'TZNAME:CET',
  'TZOFFSETFROM:+0200',
  'TZOFFSETTO:+0100',
  'DTSTART:19701025T030000',
  'RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU',
  'END:STANDARD',
  'END:VTIMEZONE',
];

const GERMAN: Record<string, string> = {
  ä: 'ae',
  ö: 'oe',
  ü: 'ue',
  Ä: 'Ae',
  Ö: 'Oe',
  Ü: 'Ue',
  ß: 'ss',
  ẞ: 'SS',
};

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

/** `20261109T085000Z` */
function utc(date: Date): string {
  return date
    .toISOString()
    .replace(/\.\d{3}Z$/, 'Z')
    .replace(/[-:]/g, '');
}

/** TEXT nach RFC 5545: Backslash, Semikolon, Komma und Zeilenumbruch geschützt. */
function text(value: string): string {
  return value.replace(/[\\;,]/g, (char) => `\\${char}`).replace(/\r?\n/g, '\\n');
}

/** Nach 75 Oktetten (UTF-8) falten, nie mitten in einem Zeichen. */
function fold(line: string): string {
  const encoder = new TextEncoder();
  let out = '';
  let octets = 0;
  for (const char of line) {
    const length = encoder.encode(char).length;
    if (octets + length > MAX_OCTETS) {
      out += `${CRLF} `;
      octets = 1;
    }
    out += char;
    octets += length;
  }
  return out + CRLF;
}

/** Wie `BookingCalendar.Phase`: eine Reservierung nach der Frist ist freigegeben. */
function phaseOf(
  booking: FakeBooking,
  now: Date,
): 'ACTIVE' | 'COMPLETED' | 'CANCELLED' | 'RELEASED' {
  switch (booking.status) {
    case 'RESERVED':
      return booking.checkinDeadline > now ? 'ACTIVE' : 'RELEASED';
    case 'CHECKED_IN':
      return booking.end > now ? 'ACTIVE' : 'COMPLETED';
    default:
      return booking.status;
  }
}

/** Kleiner, gültiger Kalender mit den Pflichtangaben; `now` ist `DTSTAMP` und die Uhr der Phase. */
export function fakeIcs(
  events: { booking: FakeBooking; room: RoomDetails | undefined }[],
  name?: string,
  now: Date = new Date(),
): string {
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//MCI Raumbuchung//Buchungen//DE'];
  lines.push('CALSCALE:GREGORIAN', 'METHOD:PUBLISH');
  if (name) lines.push(`X-WR-CALNAME:${text(name)}`);
  lines.push(...VTIMEZONE);
  for (const { booking, room } of events) {
    const phase = phaseOf(booking, now);
    const cancelled = phase === 'CANCELLED' || phase === 'RELEASED';
    const prefix =
      phase === 'CANCELLED' ? 'Storniert: ' : phase === 'RELEASED' ? 'Freigegeben: ' : '';
    lines.push(
      'BEGIN:VEVENT',
      `UID:buchung-${booking.id}@${UID_DOMAIN}`,
      `DTSTAMP:${utc(now)}`,
      `DTSTART;TZID=Europe/Vienna:${vienna(booking.start)}`,
      `DTEND;TZID=Europe/Vienna:${vienna(booking.end)}`,
      `SEQUENCE:${phase === 'ACTIVE' ? 0 : 1}`,
      `STATUS:${cancelled ? 'CANCELLED' : 'CONFIRMED'}`,
      `TRANSP:${cancelled ? 'TRANSPARENT' : 'OPAQUE'}`,
      `SUMMARY:${text(`${prefix}Raumbuchung ${room?.name ?? ''}`)}`,
      'END:VEVENT',
    );
  }
  lines.push('END:VCALENDAR');
  return lines.map(fold).join('');
}

/** `BookingCalendar.filename`: `raumbuchung-2026-11-09-I-0.15-Projektraum.ics`. */
function filename(booking: FakeBooking, room: RoomDetails | undefined): string {
  let slug = (room?.name ?? '')
    .normalize('NFC')
    .replace(/[äöüÄÖÜßẞ]/g, (char) => GERMAN[char] ?? char)
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[^A-Za-z0-9.-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  if (slug.length > 40) slug = slug.slice(0, 40).replace(/-+$/, '');
  return `raumbuchung-${isoDate(booking.start)}${slug ? `-${slug}` : ''}.ics`;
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

    if (path === '/bookings/me.ics' && (method === 'GET' || method === 'HEAD')) {
      const token = url.searchParams.get('token');
      if (token === null) return problem(400, "Required parameter 'token' is not present.");
      const owner = [...feeds.entries()].find(([, feed]) => feed.token === token)?.[0];
      if (owner === undefined) {
        return problem(404, 'Dieser Kalender-Link gilt nicht mehr.');
      }
      const now = new Date();
      feeds.get(owner)!.lastUsedAt = now;
      const from = new Date(now.getTime() - FEED_PAST_DAYS * 24 * 60 * MS_PER_MINUTE);
      const own = bookings()
        .filter((booking) => booking.userId === owner && booking.end > from)
        .sort((a, b) => a.start.getTime() - b.start.getTime() || a.id - b.id)
        .map((booking) => ({ booking, room: roomOf(booking.roomId) }));
      const body = fakeIcs(own, 'MCI Raumbuchung', now);
      return ics(method === 'HEAD' ? '' : body, 'inline; filename="raumbuchung.ics"');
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
      const room = roomOf(booking.roomId);
      return ics(fakeIcs([{ booking, room }]), `attachment; filename="${filename(booking, room)}"`);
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
