'use strict';

/**
 * Alternativvorschläge im Ersatz-Backend (INT-25), als eigenes Modul neben `server.cjs`:
 * - `GET /api/v1/bookings/alternatives?roomId=&start=&end=` wie `BookingController.alternatives`:
 *   Parameter in der Reihenfolge roomId, start, end (400 mit `errors` und denselben Sätzen), dann
 *   der Header `X-Simulated-Location` (400 wie beim Buchen), dann die Form der Wunschzeit (Ende nach
 *   Beginn, Viertelstunde, höchstens 240 Minuten), dann der Raum (404 wie `POST /bookings`).
 * - `forConflict(…)`: die Property `alternatives` der 409 `ROOM_TAKEN` und `LIMIT_REACHED` von
 *   `POST /bookings`.
 *
 * Ausgewählt wird wie `AlternativeSelection` im Backend (`selectAlternatives`, ohne Stand): (a)
 * gleicher Raum, gleiche Dauer, selber Tag, der Wunschzeit am nächsten, ohne gegenseitige
 * Überschneidung; (b) andere Räume im Gebäude mit mindestens den Tags und Plätzen ±2, nach Gehzeit;
 * (c) Räume mit mehr Plätzen, die nicht schon nach (b) ähnlich sind, nach Plätzen, mit den
 * fehlenden Tags des Wunschraums (`missingTags`). Jeder Vorschlag besteht die Regeln von
 * `POST /bookings`, und zwar mit denselben Funktionen (`booking-rules.cjs`). Dieselben Fälle wie
 * `AlternativeSelectionTest` prüft `src/booking/alternatives.backend.test.mjs`
 * (`backend/src/test/resources/booking/alternatives-cases.json`).
 */

const time = require('./time.cjs');
const rules = require('./booking-rules.cjs');

/** Höchstens so viele Vorschläge je Gruppe (`AlternativeSelection.MAX_PER_GROUP`). */
const MAX_PER_GROUP = 3;
/** „Sitzplätze ±2“ (`AlternativeSelection.SIMILAR_SEATS`). */
const SIMILAR_SEATS = 2;
const { GRID_MS } = rules;
/** Größte ID, die `Long.parseLong` noch liest; darüber 400 wie im Backend (Prüfung L5). */
const MAX_LONG = 9223372036854775807n;

/** `String.CASE_INSENSITIVE_ORDER` (Tags eines Raums): Zeichen für Zeichen, ohne Sprache. */
function ignoringCase(a, b) {
  const x = a.toLowerCase();
  const y = b.toLowerCase();
  return x < y ? -1 : x > y ? 1 : 0;
}

const overlaps = (a, b) => a.start < b.end && b.start < a.end;
const byWalk = (a, b) =>
  a.walkMinutes - b.walkMinutes || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0) || a.id - b.id;
const bySeats = (a, b) => a.seats - b.seats || byWalk(a, b);

/**
 * Die drei Gruppen wie `AlternativeSelection.select`, ohne Stand. `input`: `now`, `role`,
 * `location` (Gebäude-ID oder `null` = nicht im MCI-Netz), `wish` (`roomId`, `start`, `end`),
 * `rooms` (Räume im Gebäude des Wunschraums mit `tagIds`, `open`/`close` am Tag der Wunschzeit als
 * `HH:MM[:SS]` oder `null`, `busy`), `own` (aktive Buchungen der Person), `tagNames` (Name je
 * Tag-ID). `limits` wie `RULES`. Liefert Zeitpunkte als `Date` und Räume mit ihren Angaben.
 * `maxPerGroup` begrenzt jede Gruppe (Standard 3; die Termine einer Serie bekommen je 1, INT-94).
 */
function selectAlternatives(input, limits, { maxPerGroup = MAX_PER_GROUP } = {}) {
  const { now, role, location, wish, rooms, own, tagNames } = input;
  const wished = rooms.find((room) => room.id === wish.roomId);
  if (!wished) return { sameRoom: [], otherRooms: [], largerRooms: [] };

  /** Ginge `POST /bookings` für diesen Raum und Zeitraum jetzt durch? Dieselben Regeln. */
  function bookable(room, slot) {
    const { start, end } = slot;
    const hours = room.open === null ? null : { open: room.open, close: room.close };
    const lead = rules.leadMinutes(room.buildingId, room.walkMinutes, location, limits);
    return (
      room.active &&
      rules.mayBook(role, room.studentBookable) &&
      rules.timesViolation(start, end, now, limits) === null &&
      rules.leadAllows(start, now, lead) &&
      rules.openingViolation(hours, start, end) === null &&
      room.busy.every((busy) => !overlaps(busy, slot)) &&
      rules.maxConcurrent(own, slot) < limits.maxParallelPerUser
    );
  }

  // (a) gleicher Raum: jede Viertelstunde des Tages (Mitternacht in Wien liegt auf dem Raster)
  const duration = wish.end - wish.start;
  const day = time.dayOf(wish.start);
  const dayEnd = time.startOfDay(time.addDays(day, 1)).getTime();
  const candidates = [];
  for (let at = time.startOfDay(day).getTime(); at < dayEnd; at += GRID_MS) {
    const slot = { start: new Date(at), end: new Date(at + duration) };
    if (at !== wish.start.getTime() && bookable(wished, slot)) candidates.push(slot);
  }
  // Am nächsten an der Wunschzeit zuerst; `sort` ist stabil, bei gleichem Abstand bleibt das frühere
  const distance = (slot) => Math.abs(slot.start - wish.start);
  const picked = [];
  for (const slot of [...candidates].sort((a, b) => distance(a) - distance(b))) {
    if (picked.length >= maxPerGroup) break;
    if (picked.every((other) => !overlaps(other, slot))) picked.push(slot);
  }
  picked.sort((a, b) => a.start - b.start);

  // (b) und (c): andere Räume im selben Gebäude zur Wunschzeit, mit den fehlenden Tags
  const missingTags = (room) =>
    wished.tagIds
      .filter((tag) => !room.tagIds.includes(tag))
      .map((tag) => tagNames[tag])
      .sort(ignoringCase);
  const others = (kind, order) =>
    rooms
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
  const similar = (room) =>
    wished.tagIds.every((tag) => room.tagIds.includes(tag)) &&
    Math.abs(room.seats - wished.seats) <= SIMILAR_SEATS;
  // (c): mehr Plätze und nicht schon ähnlich, also auch 1 bis 2 Plätze mehr ohne die Tags
  const larger = (room) => room.seats > wished.seats && !similar(room);

  return {
    sameRoom: picked,
    otherRooms: others(similar, byWalk),
    largerRooms: others(larger, bySeats),
  };
}

/**
 * Baut Route und Hilfen. `ctx` kommt aus `createFakeApi`: Zugriff auf den aktuellen Stand (`db()`,
 * nach `reset` ein neuer), Uhr, Fehler, Antworten und die Regeln wie dort.
 */
function createAlternatives(ctx) {
  const { db, now, iso, Problem, invalidField, ok, RULES } = ctx;
  const { roomById, buildingOf, floorById, hoursFor, isActiveRoom, isStudent } = ctx;
  const { simulatedLocation, locationHeader } = ctx;

  /** Hält den Raum (wie `AlternativesRepository.BUSY`): eingecheckt oder reserviert mit Frist. */
  const holding = (booking, at) =>
    booking.status === 'CHECKED_IN' ||
    (booking.status === 'RESERVED' && booking.checkinDeadline > at);

  /** Eingabe für `selectAlternatives` aus dem aktuellen Stand (wie `BookingAlternativesService`). */
  function input(user, room, start, end, location, at) {
    const day = time.dayOf(start);
    const weekday = time.weekdayOf(day);
    const ofDay = { start: time.startOfDay(day), end: time.startOfDay(time.addDays(day, 1)) };
    const buildingId = buildingOf(room).id;
    const rooms = db()
      .rooms.filter((candidate) => floorById(candidate.floorId).buildingId === buildingId)
      .filter((candidate) => candidate.id === room.id || isActiveRoom(candidate))
      .map((candidate) => {
        const hours = hoursFor(candidate, weekday);
        return {
          id: candidate.id,
          name: candidate.name,
          buildingId,
          buildingName: buildingOf(candidate).name,
          seats: candidate.seats,
          walkMinutes: candidate.walkMinutes,
          active: isActiveRoom(candidate),
          studentBookable: candidate.studentBookable,
          tagIds: [...candidate.tagIds],
          open: hours ? hours.open : null,
          close: hours ? hours.close : null,
          busy: db()
            .bookings.filter(
              (b) => b.roomId === candidate.id && holding(b, at) && overlaps(b, ofDay),
            )
            .map((b) => ({ start: b.start, end: b.end })),
        };
      });
    const own = db()
      .bookings.filter((b) => b.userId === user.id && holding(b, at) && overlaps(b, ofDay))
      .map((b) => ({ start: b.start, end: b.end }));
    return {
      now: at,
      role: user.role,
      location,
      wish: { roomId: room.id, start, end },
      rooms,
      own,
      tagNames: Object.fromEntries(db().tags.map((tag) => [tag.id, tag.name])),
    };
  }

  /** Antwort wie Jackson `BookingAlternatives` schreibt. */
  function json(result) {
    const times = (option) => ({ ...option, start: iso(option.start), end: iso(option.end) });
    return {
      sameRoom: result.sameRoom.map(times),
      otherRooms: result.otherRooms.map(times),
      largerRooms: result.largerRooms.map(times),
    };
  }

  /** `alternatives` der 409 `ROOM_TAKEN` und `LIMIT_REACHED` (`BookingController.withAlternatives`). */
  function forConflict(user, room, start, end, location) {
    return json(selectAlternatives(input(user, room, start, end, location, now()), RULES));
  }

  /**
   * `alternatives` eines Termins in der Vorschau einer Serie (INT-94, docs/serienbuchungen.md 2.5):
   * dieselbe Auswahl, aber höchstens 1 je Gruppe und ohne die 30 Tage (der Termin liegt im
   * Serienfenster).
   */
  function forOccurrence(user, room, start, end, location) {
    const limits = { ...RULES, maxAdvanceDays: Infinity };
    return json(
      selectAlternatives(input(user, room, start, end, location, now()), limits, {
        maxPerGroup: 1,
      }),
    );
  }

  /** `AlternativesQuery.parse`: der erste Fehler in der Reihenfolge roomId, start, end. */
  function readQuery(params) {
    const blank = (value) => value === null || value.trim() === '';
    const rawRoom = params.get('roomId');
    if (blank(rawRoom)) throw invalidField('roomId', 'Raum fehlt.');
    const roomText = rawRoom.trim();
    // `Long.parseLong`: höchstens 19 Ziffern und nicht über Long.MAX_VALUE, sonst 400 wie für 0
    const roomId =
      /^[+-]?\d{1,19}$/.test(roomText) && BigInt(roomText) <= MAX_LONG ? Number(roomText) : NaN;
    if (!(roomId > 0)) {
      throw invalidField('roomId', 'Raum muss eine ganze Zahl größer als 0 sein.');
    }
    const instant = (name, label) => {
      const raw = params.get(name);
      if (blank(raw)) throw invalidField(name, `${label} fehlt.`);
      const parsed = time.parseInstant(raw.trim());
      if (!parsed) {
        throw invalidField(
          name,
          `${label} muss ein Zeitpunkt mit Zone sein, z. B. 2026-11-09T09:00:00Z.`,
        );
      }
      return parsed;
    };
    return { roomId, start: instant('start', 'Beginn'), end: instant('end', 'Ende') };
  }

  /**
   * `BookingRules.checkShape`: Ende nach Beginn, Viertelstunde, höchstens 240 Minuten; dieselbe
   * Regel wie beim Buchen, nur ohne die 30 Tage (die Wunschzeit selbst darf zu weit weg sein).
   */
  function checkShape(start, end) {
    const shape = { ...RULES, maxAdvanceDays: Infinity };
    const violation = rules.timesViolation(
      start.date,
      end.date,
      start.date,
      shape,
      start.subMillis,
    );
    if (violation) throw invalidField(violation.field, violation.message);
  }

  function alternativesRoute({ params, user, headers }) {
    const query = readQuery(params);
    // Wie im Controller: nach den Parametern, vor allen Regeln; ohne Header nicht im MCI-Netz
    const location = simulatedLocation(headers[locationHeader], null);
    checkShape(query.start, query.end);
    const room = roomById(query.roomId);
    if (!room || !isActiveRoom(room) || (isStudent(user) && !room.studentBookable)) {
      throw new Problem(404, `Raum ${query.roomId} existiert nicht.`);
    }
    const at = now();
    return ok(
      json(
        selectAlternatives(
          input(user, room, query.start.date, query.end.date, location, at),
          RULES,
        ),
      ),
    );
  }

  return {
    // Vor `GET /bookings/{id}` in `server.cjs`: die erste passende Route gilt
    routes: [['GET', /^\/api\/v1\/bookings\/alternatives$/, 'user', alternativesRoute]],
    withBody: [],
    forConflict,
    forOccurrence,
  };
}

module.exports = { MAX_PER_GROUP, SIMILAR_SEATS, createAlternatives, selectAlternatives };
