import { vi } from 'vitest';
import type {
  AdminBooking,
  AlternativeRoom,
  Booking,
  BookingAlternatives,
  BookingConflictCode,
  CheckinSource,
  MyBooking,
} from '@/api/bookings';
import { createFakeCalendarApi } from '@/test/fakeCalendarApi';
import type { DisplayBooking, DisplayRoom } from '@/api/display';
import type { Building, OpeningHours, RoomDetails, Tag, Weekday } from '@/api/rooms';
import type { BookingStatus, RoomTimeline } from '@/api/timeline';
import type { Role, User } from '@/auth/types';
import { createFakeSeriesApi, seriesRefOf, type FakeSeries } from '@/test/fakeSeriesApi';
import { dateFormat, timeFormat } from '@/lib/time';
import { addDays, atMinutes, isoDate, parseIsoDate, startOfDay, weekIndex } from '@/lib/zone';
import { createFakeNotificationApi } from '@/test/fakeNotificationApi';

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
    // Stockwerk ohne Namen: das Backend liefert dann `null` (FloorService.blankToNull)
    floorName: null,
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
 * Buchungen der Timeline, an jedem Werktag (Montag bis Freitag) gleich, in Wiener Zeit. Ob sie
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

/** Kalendertag `JJJJ-MM-TT` plus Tage, als Mitternacht in Wien (wie `TimelineService`). */
function viennaDay(date: string, plusDays = 0): Date {
  return addDays(parseIsoDate(date), plusDays);
}

function at(day: Date, time: string): string {
  const [hours = 0, minutes = 0] = time.split(':').map(Number);
  return atMinutes(day, hours * 60 + minutes).toISOString();
}

const WEEKDAYS: Weekday[] = [
  'MONDAY',
  'TUESDAY',
  'WEDNESDAY',
  'THURSDAY',
  'FRIDAY',
  'SATURDAY',
  'SUNDAY',
];

/** Öffnungszeit an einem Tag wie im Backend: ein Eintrag des Raums überschreibt das Gebäude. */
export function hoursOn(room: RoomDetails, day: Date): OpeningHours | undefined {
  const weekday = WEEKDAYS[weekIndex(day)];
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
    const day = viennaDay(date, offset);
    const hours = hoursOn(room, day);
    if (!hours) continue;
    openingHours.push({
      date: isoDate(day),
      open: at(day, hours.open),
      close: at(day, hours.close),
    });
    // Samstag ohne Buchungen
    if (weekIndex(day) === 5) continue;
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
    from: viennaDay(date).toISOString(),
    to: viennaDay(date, days).toISOString(),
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
      from: viennaDay(date).toISOString(),
      to: viennaDay(date, 1).toISOString(),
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
  const today = isoDate(now);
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
  const dayStart = viennaDay(today).getTime();
  const dayEnd = viennaDay(today, 1).getTime();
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
    openToday: ahead.openingHours.find((opening) => opening.date === today) ?? null,
    nextOpening:
      ahead.openingHours.map((opening) => opening.open).find((open) => Date.parse(open) > time) ??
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
  /**
   * Kalenderexport (`/bookings/{id}.ics`, `/bookings/me.ics`, `/me/calendar-feed`, INT-41), vor den
   * Buchungen. Standard: `createFakeCalendarApi` aus `fakeCalendarApi.ts` mit den Standard-Buchungen
   * und ohne Abo; wer eigene Buchungen hat, gibt einen eigenen mit `bookings: () => store.bookings`.
   */
  calendar?: FakeHandler;
  login?: FakeHandler;
  me?: FakeHandler;
  /**
   * Serienbuchungen (`/booking-series…`, INT-94), zum Schluss vor dem 404. Standard: ein
   * `createFakeSeriesApi` auf den Standard-Buchungen; wer eigene Buchungen hat, gibt einen eigenen
   * mit `createFakeSeriesApi({ bookingApi: store }).handle`.
   */
  series?: FakeHandler;
  /**
   * Alle übrigen Pfade (Standard: Gebäude, Tags, Raumsuche, ein Raum, die Timelines, die
   * Türanzeige und die Buchungen, sonst 404).
   */
  other?: FakeHandler;
  /**
   * Buchungen (`/bookings…`, `/admin/bookings`), nach `other`. Standard: ein frischer
   * `createFakeBookingApi()` je `installFakeApi`; wer den Stand lesen oder vorgeben will, legt ihn
   * selbst an und gibt hier `handle` mit.
   */
  bookings?: FakeHandler;
  /**
   * Benachrichtigungen und Web Push (`/notifications…`, `/push/…`, INT-34), nach den Buchungen.
   * Standard: ein frischer `createFakeNotificationApi()` (leere Liste) aus `fakeNotificationApi.ts`.
   */
  notifications?: FakeHandler;
}

// ---------- Buchungen ----------

/** Regeln wie `application.yml` (`booking.*`) im Demo-Betrieb. */
export const BOOKING_RULES = {
  maxParallelPerUser: 2,
  maxDurationMinutes: 240,
  maxAdvanceDays: 30,
  minLeadMinutesRemote: 60,
  /** `booking.series-max-weeks` (INT-93, Serien in `fakeSeriesApi.ts`) */
  seriesMaxWeeks: 16,
} as const;

/** Eine Buchung im Speicher des Ersatzes, wie die Zeile in der Datenbank. */
export interface FakeBooking {
  id: number;
  roomId: number;
  userId: number;
  start: Date;
  end: Date;
  status: BookingStatus;
  checkinDeadline: Date;
  checkedInAt: Date | null;
  checkinSource: CheckinSource | null;
  createdAt: Date;
  /** Termin einer Serie (INT-94, `booking.series_id`); fehlt bei Einzelbuchungen. */
  seriesId?: number;
}

export interface FakeBookingApi {
  /** Aktueller Stand; Tests können ihn lesen und vorab ändern. */
  bookings: FakeBooking[];
  /** Serien (INT-94, `fakeSeriesApi.ts`), die Termine stehen mit `seriesId` in `bookings`. */
  series: FakeSeries[];
  /** Nächste freie ID einer Buchung, auch für die Termine einer Serie. */
  newId: () => number;
  /**
   * Vorschläge zu einem Zeitraum wie `GET /bookings/alternatives` aus dem Stand, als JSON; für die
   * Termine einer Serie mit `rules` ohne die 30 Tage und höchstens 1 je Gruppe (INT-94).
   */
  alternativesFor: (
    user: User,
    room: RoomDetails,
    span: { start: Date; end: Date },
    location: number | null,
    now: Date,
    rules?: Record<keyof typeof BOOKING_RULES, number>,
    options?: { maxPerGroup?: number },
  ) => BookingAlternatives;
  /** Boxcode je Raum (nur KEYBOX); Standard: IV-0.01 mit „4711“. */
  keyboxPins: Record<number, string>;
  /** Für `installFakeApi({ bookings: api.handle })`. */
  handle: FakeHandler;
}

const MS_PER_MINUTE = 60_000;

/** Eine Buchung mit Frist `start + CHECKIN_WINDOW_MINUTES`; `patch` überschreibt einzelne Felder. */
export function fakeBooking(
  patch: Partial<FakeBooking> & Pick<FakeBooking, 'id' | 'roomId' | 'userId' | 'start' | 'end'>,
): FakeBooking {
  return {
    status: 'RESERVED',
    checkinDeadline: new Date(patch.start.getTime() + CHECKIN_WINDOW_MINUTES * MS_PER_MINUTE),
    checkedInAt: null,
    checkinSource: null,
    createdAt: new Date(patch.start.getTime() - 86_400_000),
    ...patch,
  };
}

/**
 * Buchungen rund um den Tag von `now` (Wiener Zeit): Lena (USER) hat die eigene Buchung der
 * Timeline (501, I-1.04 heute 13:00 bis 14:00), morgen eine Schlüsselbox (IV-0.01) und eine
 * Buchung, die schon begonnen hat und eingecheckt ist, dazu eine beendete, eine freigegebene und
 * eine stornierte; Sara (STUDENT) eine morgen. Unabhängig von `timelineBookings`, deren Blöcke
 * aber beim Anlegen als belegt zählen.
 */
export function seedFakeBookings(now: Date = new Date()): FakeBooking[] {
  const today = startOfDay(now);
  const at = (days: number, time: string) => {
    const [hours = 0, minutes = 0] = time.split(':').map(Number);
    return atMinutes(addDays(today, days), hours * 60 + minutes);
  };
  const lena = users.USER.id;
  const sara = users.STUDENT.id;
  return [
    fakeBooking({ id: 501, roomId: 11, userId: lena, start: at(0, '13:00'), end: at(0, '14:00') }),
    fakeBooking({ id: 502, roomId: 41, userId: lena, start: at(1, '08:00'), end: at(1, '09:30') }),
    fakeBooking({
      id: 503,
      roomId: 12,
      userId: lena,
      start: new Date(now.getTime() - 15 * MS_PER_MINUTE),
      end: new Date(now.getTime() + 45 * MS_PER_MINUTE),
      status: 'CHECKED_IN',
      checkedInAt: new Date(now.getTime() - 14 * MS_PER_MINUTE),
      checkinSource: 'APP',
    }),
    fakeBooking({
      id: 504,
      roomId: 12,
      userId: lena,
      start: at(-1, '13:00'),
      end: at(-1, '14:00'),
      status: 'COMPLETED',
      checkedInAt: at(-1, '13:02'),
      checkinSource: 'DOOR_SYSTEM',
    }),
    fakeBooking({
      id: 505,
      roomId: 11,
      userId: lena,
      start: at(-2, '10:00'),
      end: at(-2, '11:00'),
      status: 'RELEASED',
    }),
    fakeBooking({
      id: 506,
      roomId: 41,
      userId: lena,
      start: at(-1, '08:00'),
      end: at(-1, '09:00'),
      status: 'CANCELLED',
    }),
    fakeBooking({ id: 507, roomId: 12, userId: sara, start: at(1, '16:00'), end: at(1, '17:00') }),
  ];
}

export function problem(status: number, detail: string, extra: Record<string, unknown> = {}) {
  return json(status, { type: 'about:blank', status, detail, ...extra });
}

/** Meldung bei einem ungültigen Standort (`SimulatedLocation.INVALID_MESSAGE`, INT-29). */
export const INVALID_LOCATION_MESSAGE =
  'Der Standort muss „remote“ (nicht im MCI-Netz) oder „building:<ID>“ (im Netz eines Gebäudes) sein.';

/**
 * Standort wie `SimulatedLocation.resolve`: der Header `X-Simulated-Location` hat Vorrang
 * (`remote`, `building:<id>`, sonst 400), ohne Header das alte Feld `networkBuildingId`, ohne
 * beides nicht im MCI-Netz. Liefert die Gebäude-ID, `null` oder die 400-Antwort.
 */
export function simulatedLocation(header: string | null, body: unknown): number | null | Response {
  if (header === null) return typeof body === 'number' ? body : null;
  const value = header.trim();
  if (value === 'remote') return null;
  const building = /^building:([1-9][0-9]{0,17})$/.exec(value);
  if (building) return Number(building[1]);
  return invalidField('X-Simulated-Location', INVALID_LOCATION_MESSAGE);
}

/**
 * Meldung des Backends bei zu frühem Beginn (`LeadTime.message`): frühester Beginn in Wiener Zeit,
 * auf die Viertelstunde aufgerundet, an einem anderen Tag mit dem Tag, dazu der Grund.
 */
export function leadTimeMessage(
  basis: 'walk' | 'otherBuilding' | 'remote',
  minutes: number,
  buildingName: string,
  now: Date,
  start: Date,
): string {
  const grid = 15 * 60_000;
  const earliest = new Date(Math.ceil((now.getTime() + minutes * 60_000) / grid) * grid);
  const when =
    isoDate(earliest) === isoDate(start)
      ? `ab ${timeFormat.format(earliest)}`
      : `ab ${dateFormat.format(earliest)}, ${timeFormat.format(earliest)}`;
  // „1 Minute“, sonst „4 Minuten“ (`LeadTime.minutes`)
  const count = minutes === 1 ? '1 Minute' : `${minutes} Minuten`;
  if (basis === 'walk') {
    return minutes > 0
      ? `Im Netz von ${buildingName} frühestens ${when} buchbar (${count} Gehzeit).`
      : `Im Netz von ${buildingName} frühestens ${when} buchbar.`;
  }
  return basis === 'otherBuilding'
    ? `Aus dem Netz eines anderen Gebäudes frühestens ${when} buchbar (${count} Vorlauf).`
    : `Nicht im MCI-Netz frühestens ${when} buchbar (${count} Vorlauf).`;
}

export function invalidField(field: string, message: string) {
  return problem(400, 'Die Eingaben sind ungültig.', {
    title: 'Ungültige Eingabe',
    errors: { [field]: message },
  });
}

const CONFLICT_TITLES: Record<BookingConflictCode, string> = {
  ROOM_TAKEN: 'Raum bereits gebucht',
  LIMIT_REACHED: 'Buchungslimit erreicht',
  INVALID_STATUS: 'Im aktuellen Status nicht möglich',
  CHECKIN_NOT_OPEN: 'Check-in noch nicht möglich',
};

function conflict(code: BookingConflictCode, detail: string, extra: Record<string, unknown> = {}) {
  return problem(409, detail, { title: CONFLICT_TITLES[code], code, ...extra });
}

/** Zeitpunkt aus dem Body: nur Text mit Zone wie `Instant.parse`, sonst `null`. */
function instant(value: unknown): Date | null {
  if (typeof value !== 'string' || !/(Z|[+-]\d{2}:\d{2})$/.test(value)) return null;
  const time = Date.parse(value);
  return Number.isNaN(time) ? null : new Date(time);
}

/** Höchste Zahl gleichzeitig laufender Zeiträume im Fenster; angrenzende laufen nicht gleichzeitig. */
export function maxConcurrent(
  slots: { start: Date; end: Date }[],
  span: { start: Date; end: Date },
) {
  const changes: [number, number][] = [];
  for (const slot of slots) {
    const from = Math.max(slot.start.getTime(), span.start.getTime());
    const to = Math.min(slot.end.getTime(), span.end.getTime());
    if (from < to) changes.push([from, 1], [to, -1]);
  }
  changes.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  let running = 0;
  let max = 0;
  for (const [, delta] of changes) {
    running += delta;
    max = Math.max(max, running);
  }
  return max;
}

// ---------- Alternativvorschläge (INT-25) ----------

/** Höchstens so viele Vorschläge je Gruppe (`AlternativeSelection.MAX_PER_GROUP`). */
export const MAX_ALTERNATIVES_PER_GROUP = 3;
/** „Sitzplätze ±2“ (`AlternativeSelection.SIMILAR_SEATS`). */
export const SIMILAR_SEATS = 2;

interface Span {
  start: Date;
  end: Date;
}

/** Ein Raum im Gebäude des Wunschraums, wie `CandidateRoom` im Backend. */
export interface AlternativeCandidate {
  id: number;
  name: string;
  buildingId: number;
  buildingName: string;
  seats: number;
  walkMinutes: number;
  /** Raum und Gebäude aktiv. */
  active: boolean;
  studentBookable: boolean;
  tagIds: number[];
  /** Öffnungszeit am Tag der Wunschzeit (`HH:MM[:SS]`, Wiener Zeit); `null` = geschlossen. */
  open: string | null;
  close: string | null;
  /** Buchungen, die den Raum an diesem Tag halten. */
  busy: Span[];
}

/** Eingabe der Auswahl wie `AlternativeSelection.Request`. */
export interface AlternativesInput {
  now: Date;
  role: Role;
  /** Gebäude, in dessen Netz das Gerät ist; `null` = nicht im MCI-Netz. */
  location: number | null;
  wish: Span & { roomId: number };
  rooms: AlternativeCandidate[];
  /** Aktive Buchungen der Person am Tag der Wunschzeit (Limit). */
  own: Span[];
  /** Name je Tag-ID (für `missingTags`). */
  tagNames: Record<number, string>;
}

/** Ergebnis mit `Date` statt Text (für Tests; die Route schreibt es als `BookingAlternatives`). */
export interface SelectedAlternatives {
  sameRoom: Span[];
  otherRooms: (Omit<AlternativeRoom, 'start' | 'end'> & Span)[];
  largerRooms: (Omit<AlternativeRoom, 'start' | 'end'> & Span)[];
}

const overlapsSpan = (a: Span, b: Span) => a.start < b.end && b.start < a.end;

/** `HH:MM[:SS]` am Kalendertag `day` (Mitternacht in Wien) als Zeitpunkt. */
function clockOn(day: Date, text: string): Date {
  const [hours = 0, minutes = 0, seconds = 0] = text.split(':').map(Number);
  return new Date(atMinutes(day, hours * 60 + minutes).getTime() + seconds * 1000);
}

/*
 * Regeln von `POST /bookings` ohne Stand, wie `booking/BookingRules` im Backend: einmal hier, damit
 * `create` (antwortet mit den Meldungen des Backends) und `selectAlternatives` (fragt nur, ob es
 * ginge) dieselben Regeln prüfen (INT-25, Prüfung C5).
 */

const GRID_MS = 15 * MS_PER_MINUTE;
/** Größte ID, die `Long.parseLong` noch liest; darüber 400 wie im Backend (Prüfung L5). */
const MAX_LONG = 9223372036854775807n;

/**
 * `BookingRules.timesViolation`: Ende nach Beginn, Viertelstunde, höchstens 240 Minuten, höchstens
 * 30 Tage voraus (`now.plus(Duration.ofDays(30))`: volle 24 Stunden je Tag, auch über die
 * Zeitumstellung). Der erste Verstoß, sonst `null`.
 */
export function timesViolation(
  start: Date,
  end: Date,
  now: Date,
  rules: { maxDurationMinutes: number; maxAdvanceDays: number } = BOOKING_RULES,
): { field: 'start' | 'end'; message: string } | null {
  if (end <= start) return { field: 'end', message: 'Ende muss nach dem Beginn liegen.' };
  if (start.getTime() % GRID_MS !== 0) {
    return { field: 'start', message: 'Beginn muss auf einer vollen Viertelstunde liegen.' };
  }
  if (end.getTime() - start.getTime() > rules.maxDurationMinutes * MS_PER_MINUTE) {
    return {
      field: 'end',
      message: `Eine Buchung dauert höchstens ${rules.maxDurationMinutes} Minuten.`,
    };
  }
  if (start.getTime() > now.getTime() + rules.maxAdvanceDays * 86_400_000) {
    return { field: 'start', message: `Höchstens ${rules.maxAdvanceDays} Tage im Voraus buchbar.` };
  }
  return null;
}

/** Netzwerk-Regel (`LeadTime`): im Netz des Gebäudes des Raums die Gehzeit, sonst 60 Minuten. */
export function leadMinutes(
  buildingId: number,
  walkMinutes: number,
  location: number | null,
  rules: { minLeadMinutesRemote: number } = BOOKING_RULES,
): number {
  return location !== null && location === buildingId ? walkMinutes : rules.minLeadMinutesRemote;
}

/** Students buchen nur Räume mit Student-Flag (`BookingRules.mayBook`). */
const mayBook = (role: Role, studentBookable: boolean) => role !== 'STUDENT' || studentBookable;

/**
 * Öffnungszeit am Tag des Beginns (`null`/`undefined` = geschlossen): Beginn und Ende am selben
 * Tag, ganz darin. Die Meldung an `start` wie `BookingService`, sonst `null`.
 */
export function openingViolation(
  hours: { open: string; close: string } | null | undefined,
  start: Date,
  end: Date,
): string | null {
  if (!hours) return 'Der Raum ist an diesem Tag geschlossen.';
  const day = startOfDay(start);
  const inside =
    startOfDay(end).getTime() === day.getTime() &&
    start >= clockOn(day, hours.open) &&
    end <= clockOn(day, hours.close);
  return inside
    ? null
    : `Der Raum ist an diesem Tag von ${hours.open.slice(0, 5)} bis ${hours.close.slice(0, 5)} Uhr geöffnet.`;
}

/** `String.CASE_INSENSITIVE_ORDER` (Tags eines Raums): Zeichen für Zeichen, ohne Sprache. */
function ignoringCase(a: string, b: string): number {
  const x = a.toLowerCase();
  const y = b.toLowerCase();
  return x < y ? -1 : x > y ? 1 : 0;
}

/**
 * Die drei Gruppen wie `AlternativeSelection.select` im Backend (Fälle in
 * `backend/src/test/resources/booking/alternatives-cases.json`): (a) gleicher Raum, gleiche Dauer,
 * selber Tag, die nächsten freien Fenster ohne gegenseitige Überschneidung; (b) andere Räume im
 * Gebäude mit mindestens den Tags und Plätzen ±2, nach Gehzeit; (c) mehr Plätze und nicht schon
 * ähnlich, nach Plätzen, mit den fehlenden Tags. Jeder Vorschlag besteht die Regeln von
 * `POST /bookings`, mit denselben Funktionen wie `create`. `maxPerGroup` begrenzt jede Gruppe
 * (Standard 3; die Termine einer Serie bekommen je 1 und `rules` ohne die 30 Tage, INT-94).
 */
export function selectAlternatives(
  { now, role, location, wish, rooms: candidates, own, tagNames }: AlternativesInput,
  rules: Record<keyof typeof BOOKING_RULES, number> = BOOKING_RULES,
  { maxPerGroup = MAX_ALTERNATIVES_PER_GROUP }: { maxPerGroup?: number } = {},
): SelectedAlternatives {
  const wished = candidates.find((room) => room.id === wish.roomId);
  if (!wished) return { sameRoom: [], otherRooms: [], largerRooms: [] };

  function bookable(room: AlternativeCandidate, slot: Span): boolean {
    const { start, end } = slot;
    const hours =
      room.open !== null && room.close !== null ? { open: room.open, close: room.close } : null;
    const lead = leadMinutes(room.buildingId, room.walkMinutes, location, rules);
    return (
      room.active &&
      mayBook(role, room.studentBookable) &&
      timesViolation(start, end, now, rules) === null &&
      start.getTime() >= now.getTime() + lead * MS_PER_MINUTE &&
      openingViolation(hours, start, end) === null &&
      room.busy.every((busy) => !overlapsSpan(busy, slot)) &&
      maxConcurrent(own, slot) < rules.maxParallelPerUser
    );
  }

  // (a): jede Viertelstunde des Tages; Mitternacht in Wien liegt auf dem Raster
  const duration = wish.end.getTime() - wish.start.getTime();
  const dayStart = startOfDay(wish.start).getTime();
  const dayEnd = addDays(startOfDay(wish.start), 1).getTime();
  const candidatesOfDay: Span[] = [];
  for (let at = dayStart; at < dayEnd; at += 15 * MS_PER_MINUTE) {
    const slot = { start: new Date(at), end: new Date(at + duration) };
    if (at !== wish.start.getTime() && bookable(wished, slot)) candidatesOfDay.push(slot);
  }
  const distance = (slot: Span) => Math.abs(slot.start.getTime() - wish.start.getTime());
  const picked: Span[] = [];
  for (const slot of [...candidatesOfDay].sort((a, b) => distance(a) - distance(b))) {
    if (picked.length >= maxPerGroup) break;
    if (picked.every((other) => !overlapsSpan(other, slot))) picked.push(slot);
  }
  picked.sort((a, b) => a.start.getTime() - b.start.getTime());

  const missingTags = (room: AlternativeCandidate) =>
    wished.tagIds
      .filter((tag) => !room.tagIds.includes(tag))
      .map((tag) => tagNames[tag] ?? String(tag))
      .sort(ignoringCase);
  const byWalk = (a: AlternativeCandidate, b: AlternativeCandidate) =>
    a.walkMinutes - b.walkMinutes ||
    (a.name < b.name ? -1 : a.name > b.name ? 1 : 0) ||
    a.id - b.id;
  const others = (
    kind: (room: AlternativeCandidate) => boolean,
    order: (a: AlternativeCandidate, b: AlternativeCandidate) => number,
  ) =>
    candidates
      .filter((room) => room.id !== wished.id && room.buildingId === wished.buildingId)
      .filter(kind)
      .filter((room) => bookable(room, wish))
      .sort(order)
      .slice(0, maxPerGroup)
      .map((room) => ({
        roomId: room.id,
        roomName: room.name,
        buildingName: room.buildingName,
        seats: room.seats,
        walkMinutes: room.walkMinutes,
        missingTags: missingTags(room),
        start: wish.start,
        end: wish.end,
      }));
  const similar = (room: AlternativeCandidate) =>
    wished.tagIds.every((tag) => room.tagIds.includes(tag)) &&
    Math.abs(room.seats - wished.seats) <= SIMILAR_SEATS;

  return {
    sameRoom: picked,
    otherRooms: others(similar, byWalk),
    // (c): mehr Plätze und nicht schon ähnlich, also auch 1 bis 2 Plätze mehr ohne die Tags
    largerRooms: others(
      (room) => room.seats > wished.seats && !similar(room),
      (a, b) => a.seats - b.seats || byWalk(a, b),
    ),
  };
}

/** Ergebnis als JSON wie Jackson `BookingAlternatives` schreibt. */
function alternativesJson({ sameRoom, otherRooms, largerRooms }: SelectedAlternatives) {
  const times = <T extends Span>(option: T) => ({
    ...option,
    start: option.start.toISOString(),
    end: option.end.toISOString(),
  });
  return {
    sameRoom: sameRoom.map(times),
    otherRooms: otherRooms.map(times),
    largerRooms: largerRooms.map(times),
  } satisfies BookingAlternatives;
}

/**
 * Buchungs-Routen wie im Backend (`BookingService`, `BookingListService`), mit eigenem Stand je
 * Aufruf. Anmeldung über das Token `token-<id>` der Testnutzer.
 * - `POST /bookings`: Pflichtfelder (400 `errors`), Ende nach Beginn, Viertelstunde, höchstens
 *   240 Minuten, 30 Tage Vorlauf, Raum sichtbar (Students nur mit Flag, sonst 404), Netz-Regel
 *   (Gehzeit nur im Gebäude des Raums, sonst 60 Minuten), Öffnungszeiten, höchstens 2 Buchungen
 *   gleichzeitig (409 `LIMIT_REACHED`), Überschneidung im Raum mit einer aktiven Buchung oder einem
 *   belegten Block aus `timelineBookings` (409 `ROOM_TAKEN`); beide 409 mit `alternatives` wie
 *   `GET /bookings/alternatives` (INT-25). Reservierungen mit abgelaufener Frist
 *   im Zeitraum werden freigegeben (RELEASED) statt zu sperren.
 * - `GET /bookings/me` mit `from`/`to` (Überschneidung, `to` nach `from`), Zutritt je Zugangsart.
 * - `DELETE /bookings/{id}`: eigene oder als Admin; nur aktiv vor dem Ende (409 `INVALID_STATUS`).
 * - `POST /bookings/{id}/checkin`: nur die eigene RESERVED (403 auch für Admins), ab Beginn (409
 *   `CHECKIN_NOT_OPEN`) bis vor der Frist (danach und bei RELEASED 410 `CHECKIN_EXPIRED`).
 * - `POST /bookings/{id}/checkout`: nur die eigene eingecheckte, laufende (403 auch für Admins).
 * - `GET /admin/bookings`: nur Admins, Filter `room`, `user`, `from`, `to`, Seiten.
 */
export function createFakeBookingApi({
  bookings = seedFakeBookings(),
  keyboxPins = { 41: '4711' },
}: { bookings?: FakeBooking[]; keyboxPins?: Record<number, string> } = {}): FakeBookingApi {
  const state = { bookings, keyboxPins, series: [] as FakeSeries[] };
  let nextId = Math.max(600, ...state.bookings.map((booking) => booking.id)) + 1;
  const newId = () => nextId++;

  const isActiveAt = (booking: FakeBooking, now: Date) =>
    booking.end > now &&
    (booking.status === 'CHECKED_IN' ||
      (booking.status === 'RESERVED' && booking.checkinDeadline > now));
  const holdsRoom = (booking: FakeBooking) =>
    booking.status === 'RESERVED' || booking.status === 'CHECKED_IN';
  const roomOf = (id: number) => rooms.find((room) => room.id === id);
  const userOf = (id: number) => Object.values(users).find((user) => user.id === id);
  const iso = (date: Date) => date.toISOString();

  function bookingResponse(booking: FakeBooking): Booking {
    return {
      id: booking.id,
      roomId: booking.roomId,
      roomName: roomOf(booking.roomId)?.name ?? '',
      start: iso(booking.start),
      end: iso(booking.end),
      status: booking.status,
      checkinDeadline: iso(booking.checkinDeadline),
      ...(booking.checkedInAt ? { checkedInAt: iso(booking.checkedInAt) } : {}),
      ...(booking.seriesId !== undefined ? { seriesId: booking.seriesId } : {}),
    };
  }

  function myBooking(booking: FakeBooking, now: Date): MyBooking {
    const room = roomOf(booking.roomId)!;
    const code = room.accessType === 'KEYBOX' ? state.keyboxPins[room.id] : undefined;
    return {
      id: booking.id,
      roomId: room.id,
      roomName: room.name,
      floorName: room.floorName,
      buildingName: room.buildingName,
      walkMinutes: room.walkMinutes,
      start: iso(booking.start),
      end: iso(booking.end),
      status: booking.status,
      checkinDeadline: iso(booking.checkinDeadline),
      ...(booking.checkedInAt ? { checkedInAt: iso(booking.checkedInAt) } : {}),
      access: {
        type: room.accessType,
        ...(code && isActiveAt(booking, now) ? { code } : {}),
        ...(room.accessType === 'KEYBOX' && room.keyPickupInfo
          ? { keyPickupInfo: room.keyPickupInfo }
          : {}),
      },
      ...seriesRefOf(state.series, booking),
    };
  }

  function adminBooking(booking: FakeBooking): AdminBooking {
    const room = roomOf(booking.roomId)!;
    const user = userOf(booking.userId);
    return {
      id: booking.id,
      roomId: room.id,
      roomName: room.name,
      buildingName: room.buildingName,
      userId: user?.id ?? null,
      userName: user?.name ?? null,
      userEmail: user?.email ?? null,
      start: iso(booking.start),
      end: iso(booking.end),
      status: booking.status,
      checkinDeadline: iso(booking.checkinDeadline),
      ...(booking.checkedInAt ? { checkedInAt: iso(booking.checkedInAt) } : {}),
      ...(booking.checkinSource ? { checkinSource: booking.checkinSource } : {}),
      createdAt: iso(booking.createdAt),
      ...(booking.seriesId !== undefined ? { seriesId: booking.seriesId } : {}),
    };
  }

  /** Belegte Blöcke aus `timelineBookings` am Tag von `start` (nur Werktage, wie `roomTimeline`). */
  function timelineBlocks(room: RoomDetails, start: Date) {
    return roomTimeline(room, isoDate(start), 1)
      .bookings.filter((block) => block.status === 'RESERVED' || block.status === 'CHECKED_IN')
      .map((block) => ({ start: new Date(block.start), end: new Date(block.end) }));
  }

  /** Eingabe der Auswahl aus dem Stand (wie `BookingAlternativesService`). */
  function alternativesInput(
    user: User,
    room: RoomDetails,
    wish: Span,
    location: number | null,
    now: Date,
  ): AlternativesInput {
    const day = startOfDay(wish.start);
    const ofDay = { start: day, end: addDays(day, 1) };
    const holding = (booking: FakeBooking) =>
      booking.status === 'CHECKED_IN' ||
      (booking.status === 'RESERVED' && booking.checkinDeadline > now);
    const candidates = rooms
      .filter((candidate) => candidate.buildingId === room.buildingId)
      .filter((candidate) => candidate.id === room.id || candidate.active)
      .map((candidate): AlternativeCandidate => {
        const hours = hoursOn(candidate, day);
        return {
          id: candidate.id,
          name: candidate.name,
          buildingId: candidate.buildingId,
          buildingName: candidate.buildingName,
          seats: candidate.seats,
          walkMinutes: candidate.walkMinutes,
          active: candidate.active,
          studentBookable: candidate.studentBookable,
          tagIds: candidate.tags.map((tag) => tag.id),
          open: hours?.open ?? null,
          close: hours?.close ?? null,
          // Wie beim Anlegen: eigene Buchungen des Ersatzes und die belegten Blöcke der Timeline
          busy: [
            ...state.bookings.filter(
              (booking) =>
                booking.roomId === candidate.id && holding(booking) && overlapsSpan(booking, ofDay),
            ),
            ...timelineBlocks(candidate, wish.start),
          ].map(({ start, end }) => ({ start, end })),
        };
      });
    const own = state.bookings
      .filter(
        (booking) => booking.userId === user.id && holding(booking) && overlapsSpan(booking, ofDay),
      )
      .map(({ start, end }) => ({ start, end }));
    return {
      now,
      role: user.role,
      location,
      wish: { roomId: room.id, ...wish },
      rooms: candidates,
      own,
      tagNames: Object.fromEntries(tags.map((tag) => [tag.id, tag.name])),
    };
  }

  /** Vorschläge aus dem Stand als JSON (Route, 409 und Serien). */
  const alternativesFor: FakeBookingApi['alternativesFor'] = (
    user,
    room,
    span,
    location,
    now,
    rules = BOOKING_RULES,
    options = {},
  ) =>
    alternativesJson(
      selectAlternatives(alternativesInput(user, room, span, location, now), rules, options),
    );

  /** `GET /bookings/alternatives` wie `BookingController.alternatives` (Reihenfolge der Prüfungen). */
  function alternatives(query: URLSearchParams, headers: Headers, user: User, now: Date): Response {
    const blank = (value: string | null) => value === null || value.trim() === '';
    const rawRoom = query.get('roomId');
    if (blank(rawRoom)) return invalidField('roomId', 'Raum fehlt.');
    // `Long.parseLong`: höchstens 19 Ziffern und nicht über Long.MAX_VALUE, sonst 400 wie für 0
    const roomText = rawRoom!.trim();
    const roomId =
      /^[+-]?\d{1,19}$/.test(roomText) && BigInt(roomText) <= MAX_LONG ? Number(roomText) : NaN;
    if (!(roomId > 0)) {
      return invalidField('roomId', 'Raum muss eine ganze Zahl größer als 0 sein.');
    }
    const times: Partial<Record<'start' | 'end', Date>> = {};
    for (const [name, label] of [
      ['start', 'Beginn'],
      ['end', 'Ende'],
    ] as const) {
      const raw = query.get(name);
      if (blank(raw)) return invalidField(name, `${label} fehlt.`);
      const parsed = instant(raw!.trim());
      if (!parsed) {
        return invalidField(
          name,
          `${label} muss ein Zeitpunkt mit Zone sein, z. B. 2026-11-09T09:00:00Z.`,
        );
      }
      times[name] = parsed;
    }
    const { start, end } = times as Record<'start' | 'end', Date>;
    const network = simulatedLocation(headers.get('X-Simulated-Location'), undefined);
    if (network instanceof Response) return network;
    // Die Form wie beim Buchen, ohne die 30 Tage (die Wunschzeit selbst darf zu weit weg sein)
    const shape = timesViolation(start, end, start, { ...BOOKING_RULES, maxAdvanceDays: Infinity });
    if (shape) return invalidField(shape.field, shape.message);
    const room = roomOf(roomId);
    if (!room || !room.active || !mayBook(user.role, room.studentBookable)) {
      return problem(404, `Raum ${roomId} existiert nicht.`);
    }
    return json(
      200,
      alternativesJson(
        selectAlternatives(alternativesInput(user, room, { start, end }, network, now)),
      ),
    );
  }

  function create(
    body: Record<string, unknown>,
    headers: Headers,
    user: User,
    now: Date,
  ): Response {
    const roomId = typeof body.roomId === 'number' ? body.roomId : null;
    const start = instant(body.start);
    const end = instant(body.end);
    const errors: Record<string, string> = {};
    if (roomId === null) errors.roomId = 'Raum fehlt.';
    if (!start) errors.start = 'Beginn fehlt.';
    if (!end) errors.end = 'Ende fehlt.';
    if (roomId === null || !start || !end) {
      return problem(400, 'Die Eingaben sind ungültig.', { title: 'Ungültige Eingabe', errors });
    }
    // Wie der `BookingController`: nach dem Body, vor allen Regeln (INT-29)
    const network = simulatedLocation(headers.get('X-Simulated-Location'), body.networkBuildingId);
    if (network instanceof Response) return network;
    // Dieselben Regeln wie jeder Alternativvorschlag (`timesViolation`, `leadMinutes`, …)
    const times = timesViolation(start, end, now);
    if (times) return invalidField(times.field, times.message);
    const room = roomOf(roomId);
    if (!room || !mayBook(user.role, room.studentBookable)) {
      return problem(404, `Raum ${roomId} existiert nicht.`);
    }
    const inBuilding = network !== null && network === room.buildingId;
    const lead = leadMinutes(room.buildingId, room.walkMinutes, network);
    if (start.getTime() < now.getTime() + lead * MS_PER_MINUTE) {
      const basis = inBuilding ? 'walk' : network === null ? 'remote' : 'otherBuilding';
      return invalidField('start', leadTimeMessage(basis, lead, room.buildingName, now, start));
    }
    const opening = openingViolation(hoursOn(room, startOfDay(start)), start, end);
    if (opening) return invalidField('start', opening);
    const span = { start, end };
    const parallel = state.bookings.filter(
      (booking) =>
        booking.userId === user.id &&
        booking.start < end &&
        booking.end > start &&
        (booking.status === 'CHECKED_IN' ||
          (booking.status === 'RESERVED' && booking.checkinDeadline > now)),
    );
    if (maxConcurrent(parallel, span) >= BOOKING_RULES.maxParallelPerUser) {
      // Auch hier mit Vorschlägen: andere Zeiten im Raum, andere Räume gehen zur Wunschzeit nicht
      return conflict(
        'LIMIT_REACHED',
        `In diesem Zeitraum sind höchstens ${BOOKING_RULES.maxParallelPerUser} Buchungen gleichzeitig möglich.`,
        {
          alternatives: alternativesJson(
            selectAlternatives(alternativesInput(user, room, span, network, now)),
          ),
        },
      );
    }
    // Reservierungen mit abgelaufener Frist gibt das Backend beim Buchen frei (INT-30), statt bis
    // zum Freigabe-Job 409 zu antworten; bei einem anderen Konflikt bleibt alles, wie es war
    const expired = (booking: FakeBooking) =>
      booking.roomId === room.id &&
      booking.status === 'RESERVED' &&
      booking.checkinDeadline <= now &&
      booking.start < end &&
      start < booking.end;
    const taken = [
      ...state.bookings.filter(
        (booking) => booking.roomId === room.id && holdsRoom(booking) && !expired(booking),
      ),
      ...timelineBlocks(room, start),
    ].some((block) => block.start < end && start < block.end);
    if (taken) {
      // Mit Vorschlägen wie `GET /bookings/alternatives` (`BookingController.withAlternatives`)
      return conflict('ROOM_TAKEN', 'Der Raum ist in diesem Zeitraum bereits gebucht.', {
        alternatives: alternativesJson(
          selectAlternatives(alternativesInput(user, room, span, network, now)),
        ),
      });
    }
    for (const booking of state.bookings.filter(expired)) booking.status = 'RELEASED';

    const booking = fakeBooking({
      id: newId(),
      roomId: room.id,
      userId: user.id,
      start,
      end,
      createdAt: now,
    });
    state.bookings.push(booking);
    return json(201, bookingResponse(booking));
  }

  /** `from`/`to` nach Überschneidung; ungültig 400, `to` nicht nach `from` 400 `errors.to`. */
  function range(query: URLSearchParams): Response | ((booking: FakeBooking) => boolean) {
    const read = (name: string) => {
      const raw = query.get(name);
      return raw === null ? null : instant(raw);
    };
    const from = read('from');
    const to = read('to');
    if ((query.get('from') !== null && !from) || (query.get('to') !== null && !to)) {
      return problem(400, 'Failed to convert parameter');
    }
    if (from && to && to <= from) return invalidField('to', 'to muss nach from liegen.');
    return (booking) => (!from || booking.end > from) && (!to || booking.start < to);
  }

  const chronological = (a: FakeBooking, b: FakeBooking) =>
    a.start.getTime() - b.start.getTime() || a.id - b.id;

  const handle: FakeHandler = ({ url, init, headers }) => {
    const path = url.pathname.replace(/^\/api\/v1/, '');
    if (!/^\/(admin\/)?bookings(\/|$)/.test(path)) return undefined;
    const method = (init?.method ?? 'GET').toUpperCase();
    const token = headers.get('Authorization')?.replace('Bearer ', '');
    const user = Object.values(users).find((candidate) => token === `token-${candidate.id}`);
    if (!user) return json(401, {});
    const now = new Date();

    if (path === '/bookings' && method === 'POST') {
      const body = JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>;
      return create(body, headers, user, now);
    }
    if (path === '/bookings/alternatives' && method === 'GET') {
      return alternatives(url.searchParams, headers, user, now);
    }
    if (path === '/bookings/me' && method === 'GET') {
      const inRange = range(url.searchParams);
      if (inRange instanceof Response) return inRange;
      return json(
        200,
        state.bookings
          .filter((booking) => booking.userId === user.id && inRange(booking))
          .sort(chronological)
          .map((booking) => myBooking(booking, now)),
      );
    }
    if (path === '/admin/bookings' && method === 'GET') {
      if (user.role !== 'ADMIN') return json(403, {});
      const query = url.searchParams;
      const inRange = range(query);
      if (inRange instanceof Response) return inRange;
      const page = Number(query.get('page') ?? 0);
      const size = Number(query.get('size') ?? 20);
      if (page < 0) return invalidField('page', 'page darf nicht negativ sein.');
      if (size < 1 || size > 100)
        return invalidField('size', 'size muss zwischen 1 und 100 liegen.');
      const room = query.get('room');
      const owner = query.get('user');
      const hits = state.bookings
        .filter((booking) => room === null || booking.roomId === Number(room))
        .filter((booking) => owner === null || booking.userId === Number(owner))
        .filter(inRange)
        .sort(chronological);
      return json(200, {
        content: hits.slice(page * size, page * size + size).map(adminBooking),
        page,
        size,
        totalElements: hits.length,
        totalPages: Math.ceil(hits.length / size),
      });
    }

    const match = /^\/bookings\/(\d+)(\/checkout|\/checkin)?$/.exec(path);
    if (!match) return json(404, {});
    const booking = state.bookings.find((candidate) => candidate.id === Number(match[1]));
    if (!booking) return problem(404, `Buchung ${match[1]} existiert nicht.`);
    if (!match[2] && method === 'DELETE') {
      if (booking.userId !== user.id && user.role !== 'ADMIN') {
        return problem(403, 'Nur eigene Buchungen können storniert werden.');
      }
      if (booking.end <= now) return conflict('INVALID_STATUS', 'Die Buchung ist bereits beendet.');
      if (!isActiveAt(booking, now)) {
        return conflict(
          'INVALID_STATUS',
          booking.status === 'RESERVED'
            ? 'Die Check-in-Frist ist abgelaufen, der Raum wurde bereits freigegeben.'
            : `Die Buchung ist nicht mehr aktiv (Status ${booking.status}).`,
        );
      }
      booking.status = 'CANCELLED';
      return new Response(null, { status: 204 });
    }
    if (match[2] === '/checkin' && method === 'POST') {
      const at = new Date(Math.floor(now.getTime() / 1000) * 1000);
      if (booking.userId !== user.id) {
        return problem(403, 'Nur die buchende Person kann einchecken.');
      }
      const expired = () =>
        problem(
          410,
          `Die Check-in-Frist ist abgelaufen (bis ${iso(booking.checkinDeadline)}), der Raum wurde freigegeben.`,
          { title: 'Check-in-Frist abgelaufen', code: 'CHECKIN_EXPIRED' },
        );
      if (booking.status === 'CHECKED_IN')
        return conflict('INVALID_STATUS', 'Bereits eingecheckt.');
      if (booking.status === 'RELEASED') return expired();
      if (booking.status !== 'RESERVED') {
        return conflict(
          'INVALID_STATUS',
          `Einchecken ist nicht möglich (Status ${booking.status}).`,
        );
      }
      if (at < booking.start) {
        return conflict('CHECKIN_NOT_OPEN', 'Einchecken ist erst ab Beginn der Buchung möglich.');
      }
      if (at >= booking.checkinDeadline) return expired();
      booking.status = 'CHECKED_IN';
      booking.checkedInAt = at;
      booking.checkinSource = 'APP';
      return json(200, bookingResponse(booking));
    }
    if (match[2] === '/checkout' && method === 'POST') {
      const at = new Date(Math.floor(now.getTime() / 1000) * 1000);
      if (booking.userId !== user.id) {
        return problem(403, 'Nur eigene Buchungen können ausgecheckt werden.');
      }
      if (booking.status !== 'CHECKED_IN') {
        return conflict(
          'INVALID_STATUS',
          `Auschecken ist nur nach dem Check-in möglich (Status ${booking.status}).`,
        );
      }
      if (booking.end <= at) return conflict('INVALID_STATUS', 'Die Buchung ist bereits beendet.');
      if (at <= booking.start) {
        return conflict('INVALID_STATUS', 'Die Buchung hat noch nicht begonnen.');
      }
      booking.end = at;
      booking.status = 'COMPLETED';
      return json(200, bookingResponse(booking));
    }
    return json(405, {});
  };

  return Object.assign(state, { handle, newId, alternativesFor });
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
 * einzelner Raum, die Timelines pro Raum und Gebäude (`roomTimeline`), die Türanzeige
 * (`displayRoom`, ohne Anmeldung wie im Backend) und die Buchungen (`createFakeBookingApi`, je
 * Aufruf ein frischer Stand). Mit `overrides` lassen sich einzelne Routen für Fehlerfälle ersetzen
 * (5xx, keine Verbindung, verzögerte Antwort).
 */
export function installFakeApi(overrides: FakeApiOverrides = {}) {
  const defaultCalendar = createFakeCalendarApi({
    bookings: () => defaultBookings.bookings,
    rooms: () => rooms,
    users: () => Object.values(users),
  });
  const defaultBookings = createFakeBookingApi();
  const defaultNotifications = createFakeNotificationApi();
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
    // Genau `/me`, nicht `/bookings/me`
    if (/\/v1\/me$/.test(url.pathname)) {
      const override = await overrides.me?.(request);
      if (override) return override;
      const token = headers.get('Authorization')?.replace('Bearer ', '');
      const user = Object.values(users).find((u) => token === `token-${u.id}`);
      return user ? json(200, user) : json(401, {});
    }
    const override = await overrides.other?.(request);
    if (override) return override;
    // Vor den Buchungen: deren Ersatz kennt `/bookings/42.ics` nicht und antwortet 404
    const calendar =
      (await overrides.calendar?.(request)) ?? (await defaultCalendar.handle(request));
    if (calendar) return calendar;
    const booking =
      (await overrides.bookings?.(request)) ?? (await defaultBookings.handle(request));
    if (booking) return booking;
    const notification =
      (await overrides.notifications?.(request)) ?? defaultNotifications.handle(request);
    if (notification) return notification;
    const facility = facilityRoute(url);
    if (facility) return facility;
    if (url.pathname.endsWith('/buildings')) return json(200, buildings);
    if (url.pathname.endsWith('/tags')) return json(200, tags);
    if (url.pathname.endsWith('/rooms')) return json(200, searchRooms(url.searchParams));
    // Serien (INT-94) auf dem Stand der Standard-Buchungen; ohne eigenen Stand, deshalb je Anfrage
    const series =
      (await overrides.series?.(request)) ??
      (await createFakeSeriesApi({ bookingApi: defaultBookings }).handle(request));
    if (series) return series;
    return json(404, {});
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}
