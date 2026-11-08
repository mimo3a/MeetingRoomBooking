import type {
  BookingSeries,
  BookingSeriesRef,
  OccurrenceReason,
  OccurrenceStatus,
  SeriesOccurrencePreview,
  SeriesRhythm,
  SeriesStatus,
} from '@/api/series';
import type { BookingAlternatives } from '@/api/bookings';
import type { RoomDetails } from '@/api/rooms';
import type { User } from '@/auth/types';
import { seriesPlan, type PlannedOccurrence } from '@/booking/series';
import { zonedFormat } from '@/lib/time';
import { addDays, isoDate, parseIsoDate, startOfDay } from '@/lib/zone';
import {
  BOOKING_RULES,
  fakeBooking,
  hoursOn,
  invalidField,
  json,
  leadMinutes,
  leadTimeMessage,
  maxConcurrent,
  openingViolation,
  problem,
  roomTimeline,
  rooms,
  simulatedLocation,
  timesViolation,
  users,
  type FakeBooking,
  type FakeBookingApi,
} from '@/test/fakeApi';

/*
 * Serienbuchungen im Vitest-Ersatz (INT-94), Form wie `e2e/fake-api/series.cjs` und nach
 * `docs/serienbuchungen.md` (Abschnitte 2 und 3): Vorschau, Anlegen, Lesen und Stornieren unter
 * `/api/v1/booking-series`, auf dem Stand eines `createFakeBookingApi` (Termine sind dort normale
 * Buchungen mit `seriesId`, die Serien liegen in `bookingApi.series`). Belegt sind wie beim Buchen
 * die Buchungen des Ersatzes und die Blöcke aus `timelineBookings`. Den Plan rechnet
 * `booking/series.ts` der App; Prüfung und Status je Termin mit denselben Funktionen wie
 * `POST /bookings` in `fakeApi.ts`. `series.backend.test.mjs` prüft `evaluateSeries` gegen die
 * gemeinsamen Fälle des Backends. Kein Freigabe-Job, also kein Auto-Storno.
 */

/** Eine Serie wie die Zeile in `booking_series`. */
export interface FakeSeries {
  id: number;
  roomId: number;
  /** `null` nach der Anonymisierung. */
  userId: number | null;
  rhythm: SeriesRhythm;
  firstStart: Date;
  durationMinutes: number;
  /** Letzter möglicher Tag in Wien (`JJJJ-MM-TT`). */
  untilDate: string;
  status: SeriesStatus;
  createdAt: Date;
  endedAt: Date | null;
}

interface Span {
  start: Date;
  end: Date;
}

/** Regeln der Serien: die von `POST /bookings` und `seriesMaxWeeks`. */
type SeriesRules = Record<keyof typeof BOOKING_RULES, number>;

/** Prüfung oder Status eines Termins, mit `Date` statt Text. */
interface Evaluated extends PlannedOccurrence {
  status: OccurrenceStatus;
  reason?: OccurrenceReason;
  message?: string;
}

const RHYTHMS: readonly string[] = ['WEEKLY', 'BIWEEKLY'];
const DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const MS_PER_MINUTE = 60_000;
const MS_PER_DAY = 86_400_000;
/** „Montag, 1. März 2027“ wie `EEEE, d. MMMM yyyy` (de-AT) im Backend. */
const longDate = zonedFormat({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

const overlaps = (a: Span, b: Span) => a.start < b.end && b.start < a.end;
const holding = (booking: FakeBooking, now: Date) =>
  booking.status === 'CHECKED_IN' ||
  (booking.status === 'RESERVED' && booking.checkinDeadline > now);
const isActiveAt = (booking: FakeBooking, now: Date) => booking.end > now && holding(booking, now);
/** Jackson schreibt `Instant` ohne Millisekunden, wenn es keine gibt. */
const iso = (date: Date) => date.toISOString().replace('.000Z', 'Z');
/** Ohne Bruchteile wie `createdAt` und `endedAt` im Backend (`truncatedTo(SECONDS)`). */
const seconds = (date: Date) => new Date(Math.floor(date.getTime() / 1000) * 1000);
/**
 * Unlesbarer Body oder Parameter: Spring schreibt in `ProblemDetail` ohne eigenen Titel den des
 * Status, also „Bad Request“ (wie `server.cjs` für jede 400 ohne Titel).
 */
const badRequest = (detail: string) => problem(400, detail, { title: 'Bad Request' });
/** Parameter, den Spring nicht umwandeln kann (`TypeMismatchException`), wie `typeMismatch` in `server.cjs`. */
const unconvertible = (name: string, value: string) =>
  badRequest(`Failed to convert '${name}' with value: '${value}'`);

type RequestCheck = { error: { field: string; message: string } } | { plan: PlannedOccurrence[] };

/**
 * Schritte 3 bis 8 der Prüfung (`SeriesRules`): Form des ersten Termins, Ende auf einer vollen
 * Minute (nur Serien), nicht vergangen, höchstens 30 Tage voraus (nur der erste), Enddatum nicht
 * davor, nicht nach dem spätesten (erster Tag + 7 × Wochen − 1), mindestens zwei Termine.
 */
function checkRequest(
  {
    now,
    start,
    end,
    rhythm,
    until,
  }: { now: Date; start: Date; end: Date; rhythm: SeriesRhythm; until: string },
  rules: SeriesRules,
): RequestCheck {
  const shape = timesViolation(start, end, start, { ...rules, maxAdvanceDays: Infinity });
  if (shape) return { error: shape };
  // Die Serie speichert die Dauer in Minuten (`duration_minutes`); `POST /bookings` prüft das nicht
  if (end.getTime() % MS_PER_MINUTE !== 0) {
    return { error: { field: 'end', message: 'Ende muss auf einer vollen Minute liegen.' } };
  }
  if (start < now) {
    return { error: { field: 'start', message: 'Der erste Termin liegt in der Vergangenheit.' } };
  }
  const advance = timesViolation(start, end, now, rules);
  if (advance) return { error: advance };
  if (until < isoDate(start)) {
    return { error: { field: 'until', message: 'Das Enddatum liegt vor dem ersten Termin.' } };
  }
  const latest = isoDate(addDays(start, 7 * rules.seriesMaxWeeks - 1));
  if (until > latest) {
    return {
      error: {
        field: 'until',
        message: `Eine Serie läuft höchstens ${rules.seriesMaxWeeks} Wochen ab dem ersten Termin, also bis spätestens ${longDate.format(parseIsoDate(latest))}.`,
      },
    };
  }
  const plan = seriesPlan({ start, end, rhythm, until });
  if (plan.length < 2) {
    return {
      error: {
        field: 'until',
        message: 'Bis zu diesem Enddatum gibt es nur einen Termin. Eine Serie hat mindestens zwei.',
      },
    };
  }
  return { plan };
}

/** Raum, wie die Prüfung je Termin ihn braucht. */
interface SeriesRoom {
  buildingId: number;
  buildingName: string;
  walkMinutes: number;
}

/**
 * Status eines Termins (docs/serienbuchungen.md 2.4), erste zutreffende Regel: Vorlauf vom
 * Standort, geschlossen, Öffnungszeit, Limit (vor belegt), belegt.
 */
function occurrenceStatus(
  occurrence: PlannedOccurrence,
  {
    now,
    location,
    room,
    hours,
    busy,
    own,
  }: {
    now: Date;
    location: number | null;
    room: SeriesRoom;
    hours: { open: string; close: string } | null;
    busy: Span[];
    own: Span[];
  },
  rules: SeriesRules,
): Evaluated {
  const { start, end } = occurrence;
  const lead = leadMinutes(room.buildingId, room.walkMinutes, location, rules);
  if (start.getTime() < now.getTime() + lead * MS_PER_MINUTE) {
    const basis =
      location === null ? 'remote' : location === room.buildingId ? 'walk' : 'otherBuilding';
    return {
      ...occurrence,
      status: 'NOT_POSSIBLE',
      reason: 'LEAD_TIME',
      message: leadTimeMessage(basis, lead, room.buildingName, now, start),
    };
  }
  if (!hours) {
    return {
      ...occurrence,
      status: 'NOT_POSSIBLE',
      reason: 'CLOSED',
      message: 'Der Raum ist an diesem Tag geschlossen.',
    };
  }
  const opening = openingViolation(hours, start, end);
  if (opening) {
    return { ...occurrence, status: 'NOT_POSSIBLE', reason: 'OPENING_HOURS', message: opening };
  }
  if (maxConcurrent(own, occurrence) >= rules.maxParallelPerUser) {
    return {
      ...occurrence,
      status: 'NOT_POSSIBLE',
      reason: 'LIMIT_REACHED',
      message: `In diesem Zeitraum sind höchstens ${rules.maxParallelPerUser} Buchungen gleichzeitig möglich.`,
    };
  }
  if (busy.some((block) => overlaps(block, occurrence))) {
    return {
      ...occurrence,
      status: 'TAKEN',
      reason: 'ROOM_TAKEN',
      message: 'Der Raum ist in diesem Zeitraum bereits gebucht.',
    };
  }
  return { ...occurrence, status: 'FREE' };
}

/** Ein Fall in der Form von `series-cases.json`, Zeiten als `Date`. */
export interface SeriesCaseInput {
  now: Date;
  /** Gebäude, in dessen Netz das Gerät ist; `null` = nicht im MCI-Netz. */
  location: number | null;
  request: { roomId: number; start: Date; end: Date; rhythm: SeriesRhythm; until: string };
  room: SeriesRoom & { open: string | null; close: string | null };
  busy: Span[];
  own: Span[];
}

/**
 * Reine Auswertung wie im Backend (ohne Datenbank) für den Drift-Test: der erste Verstoß der
 * Anfrage oder jeder Termin mit Status, Grund und Meldung.
 */
export function evaluateSeries(
  { now, location, request, room, busy, own }: SeriesCaseInput,
  rules: SeriesRules = BOOKING_RULES,
): { error: { field: string; message: string } } | { occurrences: Evaluated[] } {
  const checked = checkRequest({ now, ...request }, rules);
  if ('error' in checked) return checked;
  const hours =
    room.open !== null && room.close !== null ? { open: room.open, close: room.close } : null;
  return {
    occurrences: checked.plan.map((occurrence) =>
      occurrenceStatus(occurrence, { now, location, room, hours, busy, own }, rules),
    ),
  };
}

/** Plan einer gespeicherten Serie. */
function planOf(series: FakeSeries): PlannedOccurrence[] {
  return seriesPlan({
    start: series.firstStart,
    end: new Date(series.firstStart.getTime() + series.durationMinutes * MS_PER_MINUTE),
    rhythm: series.rhythm,
    until: series.untilDate,
  });
}

/** `MyBookingResponse.series` eines Termins; `{}` für Einzelbuchungen (das Feld fehlt dann). */
export function seriesRefOf(
  series: readonly FakeSeries[],
  booking: FakeBooking,
): { series?: BookingSeriesRef } {
  if (booking.seriesId === undefined) return {};
  const found = series.find((candidate) => candidate.id === booking.seriesId);
  if (!found) return {};
  const plan = planOf(found);
  const index = plan.findIndex((entry) => entry.start.getTime() === booking.start.getTime());
  return {
    series: {
      id: found.id,
      rhythm: found.rhythm,
      number: index + 1,
      count: plan.length,
      status: found.status,
    },
  };
}

/** `SeriesOccurrencePreview` als JSON; `reason` und `message` fehlen bei frei. */
function previewJson(
  occurrence: Evaluated,
  alternatives?: BookingAlternatives,
): SeriesOccurrencePreview {
  return {
    number: occurrence.number,
    start: iso(occurrence.start),
    end: iso(occurrence.end),
    status: occurrence.status,
    ...(occurrence.reason ? { reason: occurrence.reason, message: occurrence.message } : {}),
    ...(alternatives ? { alternatives } : {}),
  };
}

type FakeHandler = (request: {
  url: URL;
  init?: RequestInit;
  headers: Headers;
}) => Response | undefined | Promise<Response | undefined>;

/**
 * Routen der Serien auf dem Stand von `bookingApi`. Anmeldung über das Token `token-<id>` der
 * Testnutzer wie `createFakeBookingApi`. Ohne eigenen Stand: Serien und Termine liegen in
 * `bookingApi`, deshalb darf `installFakeApi` den Ersatz je Anfrage neu bauen.
 */
export function createFakeSeriesApi({ bookingApi }: { bookingApi: FakeBookingApi }): {
  handle: FakeHandler;
  series: FakeSeries[];
} {
  const roomOf = (id: number) => rooms.find((room) => room.id === id);
  const userOf = (id: number | null) =>
    Object.values(users).find((candidate) => candidate.id === id);

  /** Belegt wie beim Buchen: Buchungen des Ersatzes, die den Raum halten, und Blöcke der Timeline. */
  function busyOf(room: RoomDetails, plan: PlannedOccurrence[], now: Date): Span[] {
    const whole = { start: plan[0]!.start, end: plan.at(-1)!.end };
    const timeline = plan.flatMap((occurrence) =>
      roomTimeline(room, isoDate(occurrence.start), 1)
        .bookings.filter((block) => block.status === 'RESERVED' || block.status === 'CHECKED_IN')
        .map((block) => ({ start: new Date(block.start), end: new Date(block.end) })),
    );
    return [
      ...bookingApi.bookings.filter(
        (booking) =>
          booking.roomId === room.id && holding(booking, now) && overlaps(booking, whole),
      ),
      ...timeline,
    ];
  }

  function situation(user: User, room: RoomDetails, plan: PlannedOccurrence[], now: Date) {
    const whole = { start: plan[0]!.start, end: plan.at(-1)!.end };
    const hours = hoursOn(room, startOfDay(plan[0]!.start));
    return {
      room: {
        buildingId: room.buildingId,
        buildingName: room.buildingName,
        walkMinutes: room.walkMinutes,
      },
      hours: hours ? { open: hours.open, close: hours.close } : null,
      busy: busyOf(room, plan, now),
      own: bookingApi.bookings.filter(
        (booking) =>
          booking.userId === user.id && holding(booking, now) && overlaps(booking, whole),
      ),
    };
  }

  /** Body wie Jackson und Bean Validation; liefert die 400 oder die gelesene Anfrage. */
  function readRequest(
    init: RequestInit | undefined,
  ): Response | { roomId: number; start: Date; end: Date; rhythm: SeriesRhythm; until: string } {
    const unreadable = () => badRequest('Failed to read request');
    let body: Record<string, unknown>;
    try {
      body = JSON.parse(String(init?.body ?? '')) as Record<string, unknown>;
    } catch {
      return unreadable();
    }
    const instant = (value: unknown) => {
      if (value == null) return null;
      const time = typeof value === 'string' ? Date.parse(value) : NaN;
      return Number.isNaN(time) ? undefined : new Date(time);
    };
    const start = instant(body.start);
    const end = instant(body.end);
    if (start === undefined || end === undefined) return unreadable();
    const { roomId, rhythm, until } = body;
    if (rhythm != null && rhythm !== '' && !RHYTHMS.includes(String(rhythm))) return unreadable();
    if (until != null && until !== '') {
      const match = typeof until === 'string' ? DATE.exec(until) : null;
      const check = match && new Date(Date.UTC(+match[1]!, +match[2]! - 1, +match[3]!));
      if (!match || check!.getUTCMonth() !== +match[2]! - 1 || check!.getUTCDate() !== +match[3]!) {
        return unreadable();
      }
    }
    const errors: Record<string, string> = {};
    if (typeof roomId !== 'number') errors.roomId = 'Raum fehlt.';
    if (!start) errors.start = 'Beginn fehlt.';
    if (!end) errors.end = 'Ende fehlt.';
    if (rhythm == null || rhythm === '') errors.rhythm = 'Rhythmus fehlt.';
    if (until == null || until === '') errors.until = 'Enddatum fehlt.';
    if (Object.keys(errors).length > 0) {
      return problem(400, 'Die Eingaben sind ungültig.', { title: 'Ungültige Eingabe', errors });
    }
    return {
      roomId: roomId as number,
      start: start!,
      end: end!,
      rhythm: rhythm as SeriesRhythm,
      until: until as string,
    };
  }

  /** Prüfung der Anfrage bis zum Raum (Schritte 1 bis 10 in docs/serienbuchungen.md 2.3). */
  function checked(init: RequestInit | undefined, headers: Headers, user: User, now: Date) {
    const request = readRequest(init);
    if (request instanceof Response) return request;
    const location = simulatedLocation(headers.get('X-Simulated-Location'), undefined);
    if (location instanceof Response) return location;
    const result = checkRequest({ now, ...request }, BOOKING_RULES);
    if ('error' in result) return invalidField(result.error.field, result.error.message);
    if (user.role === 'STUDENT') {
      return problem(403, 'Serienbuchungen sind für Studierende nicht möglich.', {
        title: 'Forbidden',
      });
    }
    const room = roomOf(request.roomId);
    if (!room || !room.active) {
      return problem(404, `Raum ${request.roomId} existiert nicht.`, { title: 'Not Found' });
    }
    return { request, location, plan: result.plan, room };
  }

  function seriesResponse(series: FakeSeries, now: Date): BookingSeries {
    const room = roomOf(series.roomId)!;
    const owner = userOf(series.userId);
    const bookings = bookingApi.bookings.filter((booking) => booking.seriesId === series.id);
    const plan = planOf(series);
    return {
      id: series.id,
      roomId: room.id,
      roomName: room.name,
      buildingName: room.buildingName,
      userId: owner?.id ?? null,
      userName: owner?.name ?? null,
      rhythm: series.rhythm,
      start: iso(plan[0]!.start),
      end: iso(plan[0]!.end),
      until: series.untilDate,
      status: series.status,
      createdAt: iso(series.createdAt),
      ...(series.endedAt ? { endedAt: iso(series.endedAt) } : {}),
      remaining: bookings.filter((booking) => isActiveAt(booking, now)).length,
      occurrences: plan.map((occurrence) => {
        const booking = bookings.find(
          (candidate) => candidate.start.getTime() === occurrence.start.getTime(),
        );
        return {
          number: occurrence.number,
          start: iso(booking?.start ?? occurrence.start),
          end: iso(booking?.end ?? occurrence.end),
          bookingId: booking?.id ?? null,
          status: booking?.status ?? null,
        };
      }),
    };
  }

  function preview(init: RequestInit | undefined, headers: Headers, user: User, now: Date) {
    const result = checked(init, headers, user, now);
    if (result instanceof Response) return result;
    const { request, location, plan, room } = result;
    const state = { now, location, ...situation(user, room, plan, now) };
    return json(200, {
      roomId: room.id,
      roomName: room.name,
      rhythm: request.rhythm,
      until: request.until,
      occurrences: plan.map((occurrence) => {
        const evaluated = occurrenceStatus(occurrence, state, BOOKING_RULES);
        // Vorschläge nur bei belegt und Limit, je Gruppe höchstens 1, ohne die 30 Tage
        const offer =
          evaluated.reason === 'ROOM_TAKEN' || evaluated.reason === 'LIMIT_REACHED'
            ? bookingApi.alternativesFor(
                user,
                room,
                occurrence,
                location,
                now,
                { ...BOOKING_RULES, maxAdvanceDays: Infinity },
                { maxPerGroup: 1 },
              )
            : undefined;
        return previewJson(evaluated, offer);
      }),
    });
  }

  /** Anlegen: jeder Termin gegen den Stand von eben; frei heißt gebucht, keiner frei 409. */
  function create(init: RequestInit | undefined, headers: Headers, user: User, now: Date) {
    const result = checked(init, headers, user, now);
    if (result instanceof Response) return result;
    const { request, location, plan, room } = result;
    const series: FakeSeries = {
      id: Math.max(0, ...bookingApi.series.map((candidate) => candidate.id)) + 1,
      roomId: room.id,
      userId: user.id,
      rhythm: request.rhythm,
      firstStart: plan[0]!.start,
      durationMinutes: Math.round((plan[0]!.end.getTime() - plan[0]!.start.getTime()) / 60_000),
      untilDate: request.until,
      status: 'ACTIVE',
      createdAt: seconds(now),
      endedAt: null,
    };
    const results: Evaluated[] = [];
    let booked = 0;
    for (const occurrence of plan) {
      const evaluated = occurrenceStatus(
        occurrence,
        { now, location, ...situation(user, room, plan, now) },
        BOOKING_RULES,
      );
      results.push(evaluated);
      if (evaluated.status !== 'FREE') continue;
      // Abgelaufene Reservierungen im Zeitraum gibt das Backend dabei frei wie `POST /bookings`
      for (const expired of bookingApi.bookings.filter(
        (booking) =>
          booking.roomId === room.id &&
          booking.status === 'RESERVED' &&
          booking.checkinDeadline <= now &&
          overlaps(booking, occurrence),
      )) {
        expired.status = 'RELEASED';
      }
      bookingApi.bookings.push(
        fakeBooking({
          id: bookingApi.newId(),
          roomId: room.id,
          userId: user.id,
          start: occurrence.start,
          end: occurrence.end,
          createdAt: now,
          seriesId: series.id,
        }),
      );
      booked++;
    }
    if (booked === 0) {
      return problem(409, 'Kein Termin der Serie ist frei. Es wurde nichts gebucht.', {
        title: 'Kein Termin frei',
        code: 'SERIES_NOTHING_FREE',
        occurrences: results.map((evaluated) => previewJson(evaluated)),
      });
    }
    bookingApi.series.push(series);
    return json(201, {
      series: seriesResponse(series, now),
      skipped: results
        .filter((evaluated) => evaluated.status !== 'FREE')
        .map((evaluated) => previewJson(evaluated)),
    });
  }

  /**
   * Stornieren ab `from` (ohne alle aktiven); danach ohne aktiven Termin `CANCELLED`, aber nur eine
   * laufende Serie (eine automatisch stornierte bleibt `AUTO_CANCELLED`, wie im Backend).
   */
  function cancel(series: FakeSeries, from: Date | null, now: Date) {
    const cancelled = bookingApi.bookings
      .filter(
        (booking) =>
          booking.seriesId === series.id &&
          isActiveAt(booking, now) &&
          (from === null || booking.start >= from),
      )
      .sort((a, b) => a.start.getTime() - b.start.getTime());
    for (const booking of cancelled) booking.status = 'CANCELLED';
    const left = bookingApi.bookings.some(
      (booking) => booking.seriesId === series.id && isActiveAt(booking, now),
    );
    if (series.status === 'ACTIVE' && cancelled.length > 0 && !left) {
      series.status = 'CANCELLED';
      series.endedAt = seconds(now);
    }
    return json(200, {
      cancelledBookingIds: cancelled.map((booking) => booking.id),
      series: seriesResponse(series, now),
    });
  }

  const handle: FakeHandler = ({ url, init, headers }) => {
    const path = url.pathname.replace(/^\/api\/v1/, '');
    if (!/^\/booking-series(\/|$)/.test(path)) return undefined;
    const method = (init?.method ?? 'GET').toUpperCase();
    const token = headers.get('Authorization')?.replace('Bearer ', '');
    const user = Object.values(users).find((candidate) => token === `token-${candidate.id}`);
    if (!user) return json(401, {});
    const now = new Date();

    if (path === '/booking-series/preview' && method === 'POST') {
      return preview(init, headers, user, now);
    }
    if (path === '/booking-series' && method === 'POST') return create(init, headers, user, now);
    const match = /^\/booking-series\/([^/]+)$/.exec(path);
    if (!match) return json(404, {});
    // `from` liest Spring vor dem Aufruf: unlesbar ist 400 vor 404
    const rawFrom = url.searchParams.get('from');
    const from = rawFrom === null || rawFrom === '' ? null : new Date(rawFrom);
    if (from && Number.isNaN(from.getTime())) return unconvertible('from', rawFrom!);
    if (!/^\d+$/.test(match[1]!)) return unconvertible('id', match[1]!);
    const id = Number(match[1]);
    const series = bookingApi.series.find((candidate) => candidate.id === id);
    if (!series) return problem(404, `Serie ${id} existiert nicht.`, { title: 'Not Found' });
    const mine = series.userId === user.id || user.role === 'ADMIN';
    if (method === 'GET') {
      if (!mine) {
        return problem(403, 'Nur die buchende Person und die Verwaltung sehen diese Serie.', {
          title: 'Forbidden',
        });
      }
      return json(200, seriesResponse(series, now));
    }
    if (method === 'DELETE') {
      if (!mine) {
        return problem(403, 'Nur eigene Serien können storniert werden.', { title: 'Forbidden' });
      }
      return cancel(series, from, now);
    }
    return json(405, {});
  };

  return { handle, series: bookingApi.series };
}

/** Für Tests: eine Serie im Stand anlegen, ohne Prüfung (wie ein `INSERT`). */
export function fakeSeries(
  patch: Partial<FakeSeries> & Pick<FakeSeries, 'id' | 'roomId' | 'userId' | 'firstStart'>,
): FakeSeries {
  return {
    rhythm: 'WEEKLY',
    durationMinutes: 60,
    untilDate: isoDate(new Date(patch.firstStart.getTime() + 21 * MS_PER_DAY)),
    status: 'ACTIVE',
    createdAt: new Date(patch.firstStart.getTime() - MS_PER_DAY),
    endedAt: null,
    ...patch,
  };
}
