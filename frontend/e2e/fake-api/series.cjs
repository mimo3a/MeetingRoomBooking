'use strict';

/**
 * Serienbuchungen im Ersatz-Backend (INT-93, INT-94), als eigenes Modul neben `server.cjs` wie
 * `alternatives.cjs`. Vertrag und Regeln stehen in `docs/serienbuchungen.md` (Abschnitte 2 und 3):
 * - `POST /api/v1/booking-series/preview`: jeder Termin des Plans mit Status, Grund und Meldung, bei
 *   belegt und Limit je Gruppe höchstens ein Vorschlag (ohne die 30 Tage); nichts wird gebucht.
 * - `POST /api/v1/booking-series`: prüft alles neu und bucht genau die Termine, die jetzt frei sind,
 *   als normale Buchungen mit `seriesId` (Tür-PIN je Termin bei DIGITAL); die übrigen nennt
 *   `skipped`. Ist keiner frei: 409 `SERIES_NOTHING_FREE` mit allen Terminen, es entsteht nichts.
 * - `GET /api/v1/booking-series/{id}`: die Serie mit jedem Termin des Plans (eigene, Admin jede).
 * - `DELETE /api/v1/booking-series/{id}?from=`: storniert die aktiven Termine ab `from` (ohne
 *   `from` alle); hat das keinen aktiven übrig gelassen, ist die Serie `CANCELLED`.
 *
 * Reihenfolge der Prüfungen wie im Backend: Body (alle fehlenden Felder auf einmal), Header
 * `X-Simulated-Location`, Form des ersten Termins, vergangen, 30 Tage, Enddatum, mindestens zwei
 * Termine, Rolle (Studierende 403), Raum (404); dann je Termin Vorlauf, geschlossen, Öffnungszeit,
 * Limit, belegt. Die Regeln je Termin sind dieselben Funktionen wie bei `POST /bookings`
 * (`booking-rules.cjs`). Den Freigabe-Job gibt es hier nicht, also auch kein Auto-Storno nach zwei
 * verpassten Check-ins und keine Hinweise. `src/booking/series.backend.test.mjs` prüft
 * `evaluateSeries` gegen die gemeinsamen Fälle (`backend/src/test/resources/booking/series-cases.json`).
 */

const time = require('./time.cjs');
const rules = require('./booking-rules.cjs');

const { MS_PER_MINUTE } = time;

/** Wochen zwischen zwei Terminen (`SeriesRhythm`). */
const RHYTHM_WEEKS = { WEEKLY: 1, BIWEEKLY: 2 };
const RHYTHMS = Object.keys(RHYTHM_WEEKS);
const DAYS_PER_WEEK = 7;
/** Schutz gegen ein Enddatum in ferner Zukunft (die Prüfung lehnt es ohnehin ab). */
const MAX_PLANNED = 1000;
/** Tag wie `EEEE, d. MMMM yyyy` mit Locale de-AT im Backend: „Montag, 1. März 2027“. */
const longDate = new Intl.DateTimeFormat('de-AT', {
  timeZone: 'Europe/Vienna',
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});

const overlaps = (a, b) => a.start < b.end && b.start < a.end;
/** Ohne Bruchteile wie `createdAt` und `endedAt` im Backend (`truncatedTo(SECONDS)`). */
const seconds = (date) => new Date(Math.floor(date.getTime() / 1000) * 1000);

/**
 * Plan wie `SeriesPlan` (docs/serienbuchungen.md 2.2): Termin k am Wiener Kalendertag
 * `ersterTag + k × 7 × Wochen` zur Wanduhrzeit des ersten Termins (`atSeconds`: doppelte Uhrzeit
 * die frühere, Lücke rückt vor), Dauer wie der erste, solange der Tag nicht nach `until` liegt.
 */
function seriesPlan(start, end, rhythm, until) {
  const firstDay = time.dayOf(start);
  const seconds = Math.floor(time.secondsOfDay(start));
  const duration = end.getTime() - start.getTime();
  const step = DAYS_PER_WEEK * RHYTHM_WEEKS[rhythm];
  const plan = [];
  for (let k = 0; k < MAX_PLANNED; k++) {
    const day = time.addDays(firstDay, k * step);
    if (day > until) break;
    const begin = time.atSeconds(day, seconds);
    plan.push({ number: k + 1, start: begin, end: new Date(begin.getTime() + duration) });
  }
  return plan;
}

/** Spätestes Enddatum: erster Tag + 7 × `seriesMaxWeeks` − 1 (der erste Tag zählt mit). */
function latestUntil(start, limits) {
  return time.addDays(time.dayOf(start), DAYS_PER_WEEK * limits.seriesMaxWeeks - 1);
}

/**
 * Schritte 3 bis 8 der Prüfung (ohne Datenbank, `SeriesRules`): Form des ersten Termins, Ende auf
 * einer vollen Minute (nur Serien), nicht vergangen, höchstens 30 Tage voraus (nur der erste),
 * Enddatum nicht davor und nicht nach dem spätesten, mindestens zwei Termine. Liefert
 * `{ error: { field, message } }` oder `{ plan }`. `subMillis`/`endSubMillis`: Bruchteile unter
 * einer Millisekunde, die `Date` nicht hält (`parseInstant`).
 */
function checkRequest(
  { now, start, end, rhythm, until, subMillis = false, endSubMillis = false },
  limits,
) {
  const shape = rules.timesViolation(
    start,
    end,
    start,
    { ...limits, maxAdvanceDays: Infinity },
    subMillis,
  );
  if (shape) return { error: shape };
  // Die Serie speichert die Dauer in Minuten (`duration_minutes`); `POST /bookings` prüft das nicht
  if (end.getTime() % MS_PER_MINUTE !== 0 || endSubMillis) {
    return { error: { field: 'end', message: 'Ende muss auf einer vollen Minute liegen.' } };
  }
  if (start < now) {
    return { error: { field: 'start', message: 'Der erste Termin liegt in der Vergangenheit.' } };
  }
  // Nach der Form bleibt von `timesViolation` nur noch die Regel der 30 Tage
  const advance = rules.timesViolation(start, end, now, limits);
  if (advance) return { error: advance };
  if (until < time.dayOf(start)) {
    return { error: { field: 'until', message: 'Das Enddatum liegt vor dem ersten Termin.' } };
  }
  const latest = latestUntil(start, limits);
  if (until > latest) {
    return {
      error: {
        field: 'until',
        message: `Eine Serie läuft höchstens ${limits.seriesMaxWeeks} Wochen ab dem ersten Termin, also bis spätestens ${longDate.format(time.startOfDay(latest))}.`,
      },
    };
  }
  const plan = seriesPlan(start, end, rhythm, until);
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

/**
 * Status eines Termins (docs/serienbuchungen.md 2.4), erste zutreffende Regel wie
 * `BookingService.create`: Vorlauf vom Standort, geschlossen, Öffnungszeit, Limit (vor belegt),
 * belegt. `room` mit `buildingId`, `buildingName`, `walkMinutes`; `hours` die Öffnungszeit am
 * Wochentag der Serie (`open`/`close` als `HH:MM[:SS]`, `null` = geschlossen); `busy` Buchungen,
 * die den Raum halten; `own` aktive Buchungen der Person.
 */
function occurrenceStatus(occurrence, { now, location, room, hours, busy, own }, limits) {
  const { start, end } = occurrence;
  const lead = rules.leadMinutes(room.buildingId, room.walkMinutes, location, limits);
  if (!rules.leadAllows(start, now, lead)) {
    const basis =
      location === null ? 'remote' : location === room.buildingId ? 'walk' : 'otherBuilding';
    return {
      status: 'NOT_POSSIBLE',
      reason: 'LEAD_TIME',
      message: rules.leadMessage(now, start, lead, basis, room.buildingName),
    };
  }
  if (!hours) {
    return {
      status: 'NOT_POSSIBLE',
      reason: 'CLOSED',
      message: 'Der Raum ist an diesem Tag geschlossen.',
    };
  }
  const opening = rules.openingViolation(hours, start, end);
  if (opening) return { status: 'NOT_POSSIBLE', reason: 'OPENING_HOURS', message: opening };
  if (rules.maxConcurrent(own, occurrence) >= limits.maxParallelPerUser) {
    return {
      status: 'NOT_POSSIBLE',
      reason: 'LIMIT_REACHED',
      message: `In diesem Zeitraum sind höchstens ${limits.maxParallelPerUser} Buchungen gleichzeitig möglich.`,
    };
  }
  if (busy.some((block) => overlaps(block, occurrence))) {
    return {
      status: 'TAKEN',
      reason: 'ROOM_TAKEN',
      message: 'Der Raum ist in diesem Zeitraum bereits gebucht.',
    };
  }
  return { status: 'FREE' };
}

/**
 * Reine Auswertung in der Form der gemeinsamen Fälle: `now`, `location` (Gebäude-ID oder `null` =
 * nicht im MCI-Netz), `request` (`roomId`, `start`, `end` als `Date`, `rhythm`, `until`), `room`
 * (mit `open`/`close`), `busy`, `own`. Liefert `{ error }` oder `{ occurrences }` mit `Date`.
 */
function evaluateSeries({ now, location, request, room, busy, own }, limits) {
  const checked = checkRequest({ now, ...request }, limits);
  if (checked.error) return { error: checked.error };
  const hours = room.open === null ? null : { open: room.open, close: room.close };
  return {
    occurrences: checked.plan.map((occurrence) => ({
      ...occurrence,
      ...occurrenceStatus(occurrence, { now, location, room, hours, busy, own }, limits),
    })),
  };
}

/**
 * Baut Routen und Hilfen. `ctx` kommt aus `createFakeApi`: Zugriff auf den aktuellen Stand
 * (`db()`, nach `reset` ein neuer), Uhr, Fehler, Antworten, Leser für den Body wie Jackson, die
 * Regeln und die Vorschläge je Termin aus `alternatives.cjs`.
 */
function createSeries(ctx) {
  const { db, now, iso, Problem, invalidField, ok, created, RULES } = ctx;
  const { roomById, buildingOf, userById, hoursFor, isActiveRoom, isStudent } = ctx;
  const { simulatedLocation, locationHeader, newDoorPin, bookingConflict, alternativesFor } = ctx;
  const { readInteger, readInstant, readEnum, unreadable, throwIfInvalid, longParam } = ctx;
  const { instantParam } = ctx;

  /** Serien liegen neben den Buchungen; `reset` verwirft sie mit dem ganzen Stand. */
  function store() {
    const state = db();
    if (!state.series) {
      state.series = [];
      state.nextId.series = 1;
    }
    return state.series;
  }

  /** Blockiert den Raum (`Booking.isActiveAt`): eingecheckt, oder reserviert mit laufender Frist. */
  const isActiveAt = (booking, at) =>
    booking.end > at &&
    (booking.status === 'CHECKED_IN' ||
      (booking.status === 'RESERVED' && booking.checkinDeadline > at));
  /** Hält den Raum (`AlternativesRepository.BUSY`): eingecheckt oder reserviert mit Frist. */
  const holding = (booking, at) =>
    booking.status === 'CHECKED_IN' ||
    (booking.status === 'RESERVED' && booking.checkinDeadline > at);

  /** `LocalDate` aus JSON: `JJJJ-MM-TT` und ein echter Tag, sonst unlesbar wie bei Jackson. */
  function readDate(value) {
    if (value == null || value === '') return null;
    const match = typeof value === 'string' && /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
    const check = match && new Date(Date.UTC(+match[1], +match[2] - 1, +match[3]));
    if (!match || check.getUTCMonth() !== +match[2] - 1 || check.getUTCDate() !== +match[3]) {
      throw unreadable();
    }
    return value;
  }

  /** `BookingSeriesRequest` mit Bean Validation: alle fehlenden Felder auf einmal. */
  function readRequest(body) {
    const roomId = readInteger(body.roomId);
    const start = readInstant(body.start);
    const end = readInstant(body.end);
    const rhythm = readEnum(body.rhythm, RHYTHMS);
    const until = readDate(body.until);
    const errors = {};
    if (roomId === null) errors.roomId = 'Raum fehlt.';
    if (start === null) errors.start = 'Beginn fehlt.';
    if (end === null) errors.end = 'Ende fehlt.';
    if (rhythm === null) errors.rhythm = 'Rhythmus fehlt.';
    if (until === null) errors.until = 'Enddatum fehlt.';
    throwIfInvalid(errors);
    return { roomId, start, end, rhythm, until };
  }

  /**
   * Prüfung der Anfrage in der Reihenfolge des Backends bis zum Raum (Schritte 1 bis 10). Liefert
   * Anfrage, Standort, Plan und Raum.
   */
  function checked({ body, user, headers }, at) {
    const request = readRequest(body);
    const location = simulatedLocation(headers[locationHeader], null);
    const result = checkRequest(
      {
        now: at,
        start: request.start.date,
        end: request.end.date,
        rhythm: request.rhythm,
        until: request.until,
        subMillis: request.start.subMillis,
        endSubMillis: request.end.subMillis,
      },
      RULES,
    );
    if (result.error) throw invalidField(result.error.field, result.error.message);
    // Die Rolle aus dem Stand (wie aus der Datenbank), nicht aus dem Token
    if (isStudent(user))
      throw new Problem(403, 'Serienbuchungen sind für Studierende nicht möglich.');
    const room = roomById(request.roomId);
    if (!room || !isActiveRoom(room)) {
      throw new Problem(404, `Raum ${request.roomId} existiert nicht.`);
    }
    return { request, location, plan: result.plan, room };
  }

  /** Stand für `occurrenceStatus`: Raum, Öffnungszeit des Wochentags, Belegung, eigene aktive. */
  function situation(user, room, plan, location, at) {
    const building = buildingOf(room);
    const window = { start: plan[0].start, end: plan.at(-1).end };
    const bookings = db().bookings;
    return {
      now: at,
      location,
      room: {
        buildingId: building.id,
        buildingName: building.name,
        walkMinutes: room.walkMinutes,
      },
      hours: hoursFor(room, time.weekdayOf(time.dayOf(plan[0].start))) ?? null,
      busy: bookings.filter((b) => b.roomId === room.id && holding(b, at) && overlaps(b, window)),
      own: bookings.filter((b) => b.userId === user.id && holding(b, at) && overlaps(b, window)),
    };
  }

  /** `SeriesOccurrencePreview` wie Jackson ihn schreibt (`reason`, `message` fehlen bei frei). */
  function previewJson(occurrence, alternatives) {
    return {
      number: occurrence.number,
      start: iso(occurrence.start),
      end: iso(occurrence.end),
      status: occurrence.status,
      ...(occurrence.reason ? { reason: occurrence.reason, message: occurrence.message } : {}),
      ...(alternatives ? { alternatives } : {}),
    };
  }

  const ofSeries = (series) => db().bookings.filter((b) => b.seriesId === series.id);
  const planOf = (series) =>
    seriesPlan(
      series.firstStart,
      new Date(series.firstStart.getTime() + series.durationMinutes * MS_PER_MINUTE),
      series.rhythm,
      series.untilDate,
    );

  /** `BookingSeriesResponse`: jeder Termin des Plans, mit Buchung oder ohne (übersprungen). */
  function seriesResponse(series, at) {
    const room = roomById(series.roomId);
    const owner = series.userId === null ? null : userById(series.userId);
    const bookings = ofSeries(series);
    const first = planOf(series)[0];
    return {
      id: series.id,
      roomId: room.id,
      roomName: room.name,
      buildingName: buildingOf(room).name,
      userId: owner ? owner.id : null,
      userName: owner ? owner.name : null,
      rhythm: series.rhythm,
      start: iso(first.start),
      end: iso(first.end),
      until: series.untilDate,
      status: series.status,
      createdAt: iso(series.createdAt),
      ...(series.endedAt ? { endedAt: iso(series.endedAt) } : {}),
      remaining: bookings.filter((b) => isActiveAt(b, at)).length,
      occurrences: planOf(series).map((occurrence) => {
        const booking = bookings.find((b) => b.start.getTime() === occurrence.start.getTime());
        return {
          number: occurrence.number,
          start: iso(booking ? booking.start : occurrence.start),
          end: iso(booking ? booking.end : occurrence.end),
          bookingId: booking ? booking.id : null,
          status: booking ? booking.status : null,
        };
      }),
    };
  }

  function previewRoute(call) {
    const at = now();
    const { request, location, plan, room } = checked(call, at);
    const state = situation(call.user, room, plan, location, at);
    return ok({
      roomId: room.id,
      roomName: room.name,
      rhythm: request.rhythm,
      until: request.until,
      occurrences: plan.map((occurrence) => {
        const result = { ...occurrence, ...occurrenceStatus(occurrence, state, RULES) };
        // Vorschläge nur bei belegt und Limit (beim Limit ohne Räume), je Gruppe höchstens 1
        const offer =
          result.reason === 'ROOM_TAKEN' || result.reason === 'LIMIT_REACHED'
            ? alternativesFor(call.user, room, occurrence.start, occurrence.end, location)
            : null;
        return previewJson(result, offer);
      }),
    });
  }

  /**
   * Anlegen (docs/serienbuchungen.md 2.6): jeder Termin gegen den Stand von eben, die schon
   * angelegten Termine zählen beim Limit mit; frei heißt gebucht (abgelaufene Reservierungen im
   * Zeitraum gibt es dabei frei wie `POST /bookings`), sonst übersprungen. Keiner frei: 409, nichts
   * gespeichert.
   */
  function createRoute(call) {
    const at = now();
    const { request, location, plan, room } = checked(call, at);
    const { user } = call;
    store();
    const series = {
      id: db().nextId.series,
      roomId: room.id,
      userId: user.id,
      rhythm: request.rhythm,
      firstStart: plan[0].start,
      durationMinutes: Math.round((plan[0].end - plan[0].start) / MS_PER_MINUTE),
      untilDate: request.until,
      status: 'ACTIVE',
      createdAt: seconds(at),
      endedAt: null,
    };
    const results = [];
    const createdBookings = [];
    for (const occurrence of plan) {
      const result = {
        ...occurrence,
        ...occurrenceStatus(occurrence, situation(user, room, plan, location, at), RULES),
      };
      results.push(result);
      if (result.status !== 'FREE') continue;
      for (const expired of db().bookings.filter(
        (b) =>
          b.roomId === room.id &&
          b.status === 'RESERVED' &&
          b.checkinDeadline <= at &&
          overlaps(b, occurrence),
      )) {
        expired.status = 'RELEASED';
      }
      const booking = {
        id: db().nextId.booking++,
        roomId: room.id,
        userId: user.id,
        start: occurrence.start,
        end: occurrence.end,
        status: 'RESERVED',
        checkinDeadline: new Date(
          occurrence.start.getTime() + RULES.checkinWindowMinutes * MS_PER_MINUTE,
        ),
        checkedInAt: null,
        checkinSource: null,
        // Eigener Tür-PIN je Termin bei DIGITAL (`DoorPins.assign`)
        doorPin: room.accessType === 'DIGITAL' ? newDoorPin() : null,
        createdAt: at,
        seriesId: series.id,
      };
      db().bookings.push(booking);
      createdBookings.push(booking);
    }
    if (createdBookings.length === 0) {
      throw bookingConflict(
        'SERIES_NOTHING_FREE',
        'Kein Termin der Serie ist frei. Es wurde nichts gebucht.',
        { occurrences: results.map((result) => previewJson(result, null)) },
      );
    }
    store().push(series);
    db().nextId.series++;
    return created({
      series: seriesResponse(series, at),
      skipped: results
        .filter((result) => result.status !== 'FREE')
        .map((result) => previewJson(result, null)),
    });
  }

  function seriesFor(match) {
    const id = longParam('id', match[1]);
    const series = store().find((candidate) => candidate.id === id);
    if (!series) throw new Problem(404, `Serie ${id} existiert nicht.`);
    return series;
  }

  function getRoute({ match, user }) {
    const series = seriesFor(match);
    if (series.userId !== user.id && user.role !== 'ADMIN') {
      throw new Problem(403, 'Nur die buchende Person und die Verwaltung sehen diese Serie.');
    }
    return ok(seriesResponse(series, now()));
  }

  /**
   * Stornieren ab einem Termin (docs/serienbuchungen.md 2.7): jeder aktive Termin mit Beginn ab
   * `from`, ohne `from` jeder aktive; danach ohne aktiven Termin `CANCELLED`, wenn dieser Aufruf
   * etwas storniert hat. Nichts zu tun: 200 mit leerer Liste.
   */
  function cancelRoute({ match, params, user }) {
    // `@RequestParam Instant from` liest Spring vor dem Aufruf: unlesbar ist 400 vor 404
    const from = instantParam(params, 'from');
    const series = seriesFor(match);
    if (series.userId !== user.id && user.role !== 'ADMIN') {
      throw new Problem(403, 'Nur eigene Serien können storniert werden.');
    }
    const at = now();
    const cancelled = ofSeries(series)
      .filter((b) => isActiveAt(b, at) && (from === null || b.start >= from))
      .sort((a, b) => a.start - b.start);
    for (const booking of cancelled) booking.status = 'CANCELLED';
    // Nur eine laufende Serie wird `CANCELLED`; eine automatisch stornierte bleibt es (Backend)
    if (
      series.status === 'ACTIVE' &&
      cancelled.length > 0 &&
      !ofSeries(series).some((b) => isActiveAt(b, at))
    ) {
      series.status = 'CANCELLED';
      series.endedAt = seconds(at);
    }
    return ok({
      cancelledBookingIds: cancelled.map((b) => b.id),
      series: seriesResponse(series, at),
    });
  }

  /** `MyBookingResponse.series`; `{}` für Einzelbuchungen (das Feld fehlt dann). */
  function seriesRef(booking) {
    if (booking.seriesId == null) return {};
    const series = store().find((candidate) => candidate.id === booking.seriesId);
    if (!series) return {};
    const plan = planOf(series);
    const index = plan.findIndex((o) => o.start.getTime() === booking.start.getTime());
    return {
      series: {
        id: series.id,
        rhythm: series.rhythm,
        number: index + 1,
        count: plan.length,
        status: series.status,
      },
    };
  }

  /** `seriesId` an `BookingResponse` und `AdminBookingResponse`; `{}` für Einzelbuchungen. */
  const bookingSeriesId = (booking) =>
    booking.seriesId == null ? {} : { seriesId: booking.seriesId };

  return {
    // Vor `GET /bookings/{id}` in `server.cjs` (dort fängt keine Route `/booking-series` ab)
    routes: [
      ['POST', /^\/api\/v1\/booking-series\/preview$/, 'user', previewRoute],
      ['POST', /^\/api\/v1\/booking-series$/, 'user', createRoute],
      ['GET', /^\/api\/v1\/booking-series\/([^/]+)$/, 'user', getRoute],
      ['DELETE', /^\/api\/v1\/booking-series\/([^/]+)$/, 'user', cancelRoute],
    ],
    withBody: [previewRoute, createRoute],
    seriesRef,
    bookingSeriesId,
  };
}

module.exports = { RHYTHM_WEEKS, createSeries, evaluateSeries, seriesPlan };
