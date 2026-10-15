import { vi } from 'vitest';
import type { DisplayBooking, DisplayRoom } from '@/api/display';
import type { Building, OpeningHours, RoomDetails, Tag, Weekday } from '@/api/rooms';
import type { BookingStatus, RoomTimeline } from '@/api/timeline';
import type { Role, User } from '@/auth/types';

export const users: Record<Role, User> = {
  ADMIN: { id: 1, name: 'Admin Demo', email: 'admin@demo.mci.local', role: 'ADMIN' },
  USER: { id: 2, name: 'Lena Lehrende', email: 'lena@demo.mci.local', role: 'USER' },
  STUDENT: { id: 4, name: 'Sara Studentin', email: 'sara@demo.mci.local', role: 'STUDENT' },
};

const beamer: Tag = { id: 1, name: 'Beamer', predefined: true };
const video: Tag = { id: 2, name: 'Videokonferenz', predefined: true };
const whiteboard: Tag = { id: 3, name: 'Whiteboard', predefined: true };

export const tags: Tag[] = [beamer, video, whiteboard];

/** Öffnungszeiten wie im Demo-Seed: Montag bis Freitag 07:00 bis 22:00, Samstag 08:00 bis 18:00. */
const seedHours: OpeningHours[] = [
  ...(['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY'] as const).map((weekday) => ({
    weekday,
    open: '07:00:00',
    close: '22:00:00',
  })),
  { weekday: 'SATURDAY', open: '08:00:00', close: '18:00:00' },
];

export const buildings: Building[] = [
  { id: 1, name: 'MCI I', address: 'Universitätsstraße 15', openingHours: seedHours },
  { id: 4, name: 'MCI IV', address: 'Maximilianstraße 2', openingHours: seedHours },
];

export const rooms: RoomDetails[] = [
  {
    id: 11,
    name: 'I-1.04 Meeting',
    buildingId: 1,
    buildingName: 'MCI I',
    floorId: 101,
    floorLevel: 1,
    floorName: '1. Obergeschoss',
    seats: 8,
    accessible: true,
    walkMinutes: 4,
    tags: [beamer, video],
    status: 'FREE',
    doors: 1,
    displayType: 'SCREEN',
    hasVentilation: true,
    hasShading: true,
    orientation: 'S',
    accessType: 'DIGITAL',
    studentBookable: true,
    keyPickupInfo: null,
    active: true,
    openingHours: [],
  },
  {
    id: 12,
    name: 'I-2.01 Konferenz',
    buildingId: 1,
    buildingName: 'MCI I',
    floorId: 102,
    floorLevel: 2,
    floorName: '2. Obergeschoss',
    seats: 20,
    accessible: true,
    walkMinutes: 6,
    tags: [beamer, video, whiteboard],
    status: 'OCCUPIED',
    doors: 2,
    displayType: 'INTERACTIVE_DISPLAY',
    hasVentilation: true,
    hasShading: false,
    orientation: 'W',
    accessType: 'DIGITAL',
    studentBookable: true,
    keyPickupInfo: null,
    active: true,
    openingHours: [],
  },
  {
    id: 41,
    name: 'IV-0.01 Altbau Salon',
    buildingId: 4,
    buildingName: 'MCI IV',
    floorId: 400,
    floorLevel: 0,
    floorName: 'Erdgeschoss',
    seats: 10,
    accessible: false,
    walkMinutes: 9,
    tags: [beamer],
    status: 'RESERVED',
    doors: 1,
    displayType: 'PROJECTOR',
    hasVentilation: false,
    hasShading: false,
    orientation: null,
    accessType: 'KEYBOX',
    studentBookable: false,
    keyPickupInfo: 'Schlüsselbox neben der Tür, Code steht in der Buchung',
    active: true,
    // Eigene Zeit am Freitag, sonst gilt das Gebäude (wie im Backend je Wochentag)
    openingHours: [{ weekday: 'FRIDAY', open: '08:00:00', close: '12:00:00' }],
  },
];

/**
 * Buchungen der Timeline, an jedem Werktag (Montag bis Freitag) gleich, in Ortszeit. Ob sie
 * vorbei sind, entscheidet die Uhr des Tests: mit `vi.setSystemTime` auf 10:42 ist die erste
 * Buchung von I-1.04 vorbei und I-2.01 gerade belegt.
 */
export const timelineBookings: Record<
  number,
  { from: string; to: string; status: BookingStatus; mine?: boolean; id?: number }[]
> = {
  11: [
    { from: '08:00', to: '09:30', status: 'COMPLETED' },
    { from: '13:00', to: '14:00', status: 'RESERVED', mine: true, id: 501 },
    { from: '15:00', to: '17:00', status: 'RESERVED' },
  ],
  12: [
    { from: '09:00', to: '12:00', status: 'CHECKED_IN' },
    { from: '13:00', to: '15:00', status: 'RESERVED' },
  ],
  41: [
    { from: '10:30', to: '11:30', status: 'RESERVED' },
    { from: '14:00', to: '16:00', status: 'RESERVED' },
  ],
};

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Kalendertag `JJJJ-MM-TT` plus Tage, als Mitternacht in Ortszeit. */
function localDay(date: string, plusDays = 0): Date {
  const [year = 1970, month = 1, day = 1] = date.split('-').map(Number);
  return new Date(year, month - 1, day + plusDays);
}

function localIso(day: Date): string {
  const month = String(day.getMonth() + 1).padStart(2, '0');
  return `${day.getFullYear()}-${month}-${String(day.getDate()).padStart(2, '0')}`;
}

function at(day: Date, time: string): string {
  const [hours = 0, minutes = 0] = time.split(':').map(Number);
  return new Date(day.getFullYear(), day.getMonth(), day.getDate(), hours, minutes).toISOString();
}

const WEEKDAYS: Weekday[] = [
  'SUNDAY',
  'MONDAY',
  'TUESDAY',
  'WEDNESDAY',
  'THURSDAY',
  'FRIDAY',
  'SATURDAY',
];

/** Öffnungszeit an einem Tag wie im Backend: ein Eintrag des Raums überschreibt das Gebäude. */
function hoursOn(room: RoomDetails, day: Date): OpeningHours | undefined {
  const weekday = WEEKDAYS[day.getDay()];
  const building = buildings.find((candidate) => candidate.id === room.buildingId);
  return (
    room.openingHours.find((entry) => entry.weekday === weekday) ??
    building?.openingHours.find((entry) => entry.weekday === weekday)
  );
}

/**
 * Timeline eines Raums wie im Backend: Öffnungszeiten aus Gebäude und Raum (im Seed Montag bis
 * Freitag 07:00 bis 22:00, Samstag 08:00 bis 18:00, Sonntag geschlossen), alle Zeitpunkte in UTC.
 * Buchungen gibt es nur an Werktagen.
 */
export function roomTimeline(room: RoomDetails, date: string, days: number): RoomTimeline {
  const openingHours: RoomTimeline['openingHours'] = [];
  const bookings: RoomTimeline['bookings'] = [];
  for (let offset = 0; offset < days; offset += 1) {
    const day = localDay(date, offset);
    const hours = hoursOn(room, day);
    if (!hours) continue;
    openingHours.push({
      date: localIso(day),
      open: at(day, hours.open),
      close: at(day, hours.close),
    });
    if (day.getDay() === 6) continue;
    for (const booking of timelineBookings[room.id] ?? []) {
      bookings.push({
        id: booking.mine ? (booking.id ?? null) : null,
        start: at(day, booking.from),
        end: at(day, booking.to),
        status: booking.status,
        mine: booking.mine ?? false,
      });
    }
  }
  return {
    roomId: room.id,
    roomName: room.name,
    from: localDay(date).toISOString(),
    to: localDay(date, days).toISOString(),
    openingHours,
    bookings,
  };
}

/**
 * `GET /rooms/{id}/timeline`, `GET /buildings/{id}/timeline`, `GET /display/rooms/{id}` und
 * `GET /rooms/{id}`; sonst `undefined`.
 */
function facilityRoute(url: URL): Response | undefined {
  const date = url.searchParams.get('date') ?? '';
  const roomTimelineMatch = /\/rooms\/(\d+)\/timeline$/.exec(url.pathname);
  if (roomTimelineMatch) {
    const room = rooms.find((candidate) => candidate.id === Number(roomTimelineMatch[1]));
    const days = Number(url.searchParams.get('days') ?? 1);
    if (!ISO_DATE.test(date) || (days !== 1 && days !== 7)) return json(400, {});
    return room ? json(200, roomTimeline(room, date, days)) : json(404, {});
  }
  const buildingTimelineMatch = /\/buildings\/(\d+)\/timeline$/.exec(url.pathname);
  if (buildingTimelineMatch) {
    const building = buildings.find(
      (candidate) => candidate.id === Number(buildingTimelineMatch[1]),
    );
    if (!ISO_DATE.test(date)) return json(400, {});
    if (!building) return json(404, {});
    const buildingRooms = rooms
      .filter((room) => room.buildingId === building.id)
      .sort((a, b) => a.floorLevel - b.floorLevel || a.name.localeCompare(b.name, 'de'));
    return json(200, {
      buildingId: building.id,
      buildingName: building.name,
      from: localDay(date).toISOString(),
      to: localDay(date, 1).toISOString(),
      rooms: buildingRooms.map((room) => roomTimeline(room, date, 1)),
    });
  }
  // Vor `/rooms/{id}`: der Pfad der Türanzeige endet genauso
  const displayMatch = /\/display\/rooms\/(\d+)$/.exec(url.pathname);
  if (displayMatch) {
    const room = rooms.find((candidate) => candidate.id === Number(displayMatch[1]));
    return room ? json(200, displayRoom(room)) : json(404, problem404);
  }
  const roomMatch = /\/rooms\/(\d+)$/.exec(url.pathname);
  if (roomMatch) {
    const room = rooms.find((candidate) => candidate.id === Number(roomMatch[1]));
    return room ? json(200, room) : json(404, {});
  }
  return undefined;
}

/** Check-in-Frist im Ersatz-Backend, wie `booking.checkin-window-minutes` im Demo-Betrieb. */
export const CHECKIN_WINDOW_MINUTES = 5;

const problem404 = { title: 'Not Found', status: 404, detail: 'Raum existiert nicht.' };

/**
 * Türanzeige wie im Backend (`DisplayService`): Status aus der Belegung jetzt (belegt = eingecheckt
 * und läuft, reserviert = begonnen und Check-in-Frist läuft, sonst frei), Reservierungen mit
 * abgelaufener Frist fallen weg, Öffnungszeiten und Buchungen aus der Timeline der sieben Tage ab
 * heute. Ohne IDs und ohne `mine`.
 */
export function displayRoom(room: RoomDetails, now: Date = new Date()): DisplayRoom {
  const today = localIso(now);
  const ahead = roomTimeline(room, today, 7);
  const time = now.getTime();
  const deadline = (start: string) => new Date(start).getTime() + CHECKIN_WINDOW_MINUTES * 60_000;
  const visible = ahead.bookings
    .filter((booking) => booking.status !== 'RESERVED' || deadline(booking.start) > time)
    .sort((a, b) => a.start.localeCompare(b.start));
  const active = (booking: (typeof visible)[number]) =>
    booking.status === 'RESERVED' || booking.status === 'CHECKED_IN';
  const running = visible.find(
    (booking) =>
      active(booking) &&
      new Date(booking.start).getTime() <= time &&
      new Date(booking.end).getTime() > time,
  );
  const next = visible.find(
    (booking) => active(booking) && new Date(booking.start).getTime() > time,
  );
  const dayStart = localDay(today).getTime();
  const dayEnd = localDay(today, 1).getTime();
  return {
    roomId: room.id,
    roomName: room.name,
    buildingName: room.buildingName,
    floorName: room.floorName,
    status: running?.status === 'CHECKED_IN' ? 'OCCUPIED' : running ? 'RESERVED' : 'FREE',
    currentStart: running?.start ?? null,
    currentEnd: running?.end ?? null,
    checkinDeadline:
      running?.status === 'RESERVED' ? new Date(deadline(running.start)).toISOString() : null,
    nextStart: next?.start ?? null,
    nextEnd: next?.end ?? null,
    openToday: ahead.openingHours.find((window) => window.date === today) ?? null,
    nextOpening:
      ahead.openingHours.map((window) => window.open).find((open) => Date.parse(open) > time) ??
      null,
    todayBookings: visible
      .filter(
        (booking) =>
          new Date(booking.start).getTime() < dayEnd && new Date(booking.end).getTime() > dayStart,
      )
      .map(({ start, end, status }) => ({
        start,
        end,
        status: status as DisplayBooking['status'],
      })),
    generatedAt: now.toISOString(),
  };
}

export function json(status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

/** Wie fetch bei fehlender Verbindung: kein Response, das Promise wird abgelehnt. */
export function networkError(): Promise<never> {
  return Promise.reject(new TypeError('Failed to fetch'));
}

type FakeAnswer = Response | undefined | Promise<Response | undefined>;
type FakeHandler = (request: { url: URL; init?: RequestInit; headers: Headers }) => FakeAnswer;

/** Eigene Antworten je Route. Gibt ein Handler `undefined` zurück, gilt die Standardantwort. */
export interface FakeApiOverrides {
  login?: FakeHandler;
  me?: FakeHandler;
  /**
   * Alle übrigen Pfade (Standard: Gebäude, Tags, Raumsuche, ein Raum, die Timelines und die
   * Türanzeige, sonst 404).
   */
  other?: FakeHandler;
}

/** Raumsuche wie im Backend: alle Filter optional und kombiniert; das Zeitfenster filtert hier nicht. */
function searchRooms(query: URLSearchParams) {
  const building = query.get('building');
  const minSeats = Number(query.get('minSeats') ?? 0);
  const tagIds = (query.get('tags') ?? '').split(',').filter(Boolean).map(Number);
  const content = rooms.filter(
    (room) =>
      (!building || room.buildingId === Number(building)) &&
      room.seats >= minSeats &&
      tagIds.every((id) => room.tags.some((tag) => tag.id === id)) &&
      (query.get('accessible') !== 'true' || room.accessible),
  );
  return { content, page: 0, size: 100, totalElements: content.length, totalPages: 1 };
}

/**
 * Ersetzt fetch durch ein kleines Backend: Login mit Passwort „demo1234“ für die drei Testnutzer,
 * `/me` mit gültigem Token „token-<id>“ (sonst 401), dazu Gebäude, Tags, die Raumsuche, ein
 * einzelner Raum, die Timelines pro Raum und Gebäude (`roomTimeline`) und die Türanzeige
 * (`displayRoom`, ohne Anmeldung wie im Backend). Mit
 * `overrides` lassen sich einzelne Routen für Fehlerfälle ersetzen (5xx, keine Verbindung,
 * verzögerte Antwort).
 */
export function installFakeApi(overrides: FakeApiOverrides = {}) {
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input), 'http://localhost');
    const headers = new Headers(init?.headers);
    const request = { url, init, headers };
    if (url.pathname.endsWith('/auth/login')) {
      const override = await overrides.login?.(request);
      if (override) return override;
      const { email, password } = JSON.parse(String(init?.body)) as Record<string, string>;
      const user = Object.values(users).find((u) => u.email === (email ?? '').toLowerCase());
      if (!user || password !== 'demo1234') {
        return json(401, { detail: 'E-Mail oder Passwort ist falsch.' });
      }
      return json(200, {
        accessToken: `token-${user.id}`,
        tokenType: 'Bearer',
        expiresAt: new Date(Date.now() + 3_600_000).toISOString(),
        user,
      });
    }
    if (url.pathname.endsWith('/me')) {
      const override = await overrides.me?.(request);
      if (override) return override;
      const token = headers.get('Authorization')?.replace('Bearer ', '');
      const user = Object.values(users).find((u) => token === `token-${u.id}`);
      return user ? json(200, user) : json(401, {});
    }
    const override = await overrides.other?.(request);
    if (override) return override;
    const facility = facilityRoute(url);
    if (facility) return facility;
    if (url.pathname.endsWith('/buildings')) return json(200, buildings);
    if (url.pathname.endsWith('/tags')) return json(200, tags);
    if (url.pathname.endsWith('/rooms')) return json(200, searchRooms(url.searchParams));
    return json(404, {});
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}
