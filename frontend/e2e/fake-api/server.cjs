'use strict';

/**
 * Ersatz-Backend für Entwicklung und E2E-Tests ohne Docker (INT-27; hervorgegangen aus den
 * Prüfskripten von INT-45, INT-43 und INT-46). Ein Node-Server ohne Abhängigkeiten, alle Daten im
 * Speicher: Ein Neustart (oder `POST /__fake/reset`) gibt frische Demo-Daten (`seed.cjs`).
 *
 * Er bildet die REST-API unter `/api/v1` mit denselben DTOs, Regeln und Fehlern nach (Problem
 * Details, `errors` bei 400, `code` bei Buchungskonflikten, 401/403 ohne Body wie Spring Security):
 * - Anmeldung (`POST /auth/login`, `GET /me`), Token im Format dieses Ersatzes, 12 Stunden gültig
 * - Gebäude, Tags, Raumsuche mit Filtern und berechnetem Status, ein Raum, Timeline pro Raum und
 *   pro Gebäude, die öffentliche Türanzeige (`FacilityController`, `TimelineController`,
 *   `DisplayController`)
 * - Verwaltung von Gebäuden, Stockwerken, Räumen und Tags (`Admin…Controller`)
 * - Buchungen (`BookingController`, `AdminBookingController`, INT-24 und INT-26): anlegen mit allen
 *   Regeln aus `BookingService` (Standort für den Mindestvorlauf aus dem Header
 *   `X-Simulated-Location`, Rückfall `networkBuildingId`, INT-29), eigene Buchungen mit
 *   Zutrittsinformation, stornieren, vorzeitig auschecken, Admin-Liste mit Filtern und Seiten. Neue
 *   Buchungen erscheinen sofort in Status, Timelines und Türanzeige.
 * - Nutzerverwaltung und eigenes Passwort (INT-14, `users.cjs`). Ein Token gilt wie im Backend nur,
 *   solange das Konto aktiv ist, Rolle und Passwort dieselben sind wie beim Anmelden und der
 *   Sitzungsstand (`sv`) noch derselbe ist (`userFromToken`, wie `AccountTokenValidator`).
 *
 * Quelle der Wahrheit bleibt das Backend (`backend/src/main/java/at/mci/meetingroombooking`). Wer
 * dort eine Regel, ein DTO oder eine Meldung ändert, zieht sie hier nach (TASKS.md, INT-45). Was
 * es im Backend noch nicht gibt, gibt es hier auch nicht. Tür-PIN (DIGITAL) und Boxcode (KEYBOX)
 * gibt es seit INT-35, den Türsystem-Simulator seit INT-36 (`door.cjs`), Geräte mit
 * Lüftungsschalter und Ereignislog seit INT-38 (`devices.cjs`), Alternativvorschläge bei 409 und
 * `GET /bookings/alternatives` seit INT-25 (`alternatives.cjs`). Vom Freigabe-Job (INT-30) gibt es
 * nur die Freigabe beim Buchen, keinen Lauf im Takt.
 *
 * Nur für Tests gibt es außerhalb von `/api` (Vite leitet es nicht weiter, die App erreicht es
 * nie) eine Steuerung: `POST /__fake/reset` (frische Demo-Daten), `GET /__fake/clock` (Uhr des
 * Ersatzes) und `POST /__fake/bookings` (Buchung ohne Regelprüfung anlegen, etwa eine laufende
 * eingecheckte, wie es Josef beim Test von INT-26 per SQL getan hat).
 *
 * Start: `npm run dev:fake` (mit Vite) bzw. `npm run e2e:fake` (mit Vite und Playwright) oder
 * allein `node e2e/fake-api/server.cjs`. Umgebung:
 * - FAKE_API_PORT: Port (Standard 8090), gebunden an 127.0.0.1
 * - FAKE_API_NOW: Uhr des Ersatzes ab diesem Zeitpunkt, z. B. `2026-10-22T09:50` (Wiener Zeit)
 *   oder `2026-10-22T07:50:00Z`; sie läuft von dort weiter. Ohne Angabe die echte Zeit.
 * - FAKE_API_PASSWORD: Passwort der Testnutzer (Standard wie im README)
 */

const http = require('node:http');
const time = require('./time.cjs');
const { DEMO_PASSWORD, createSeed, newDoorPin } = require('./seed.cjs');
const { createDevices } = require('./devices.cjs');
const { createDoorSystem } = require('./door.cjs');
const { createUserAdmin } = require('./users.cjs');
const { createPushRoutes } = require('./push.cjs');
const { statsRoutes } = require('./stats.cjs');
const { createAlternatives } = require('./alternatives.cjs');
const bookingRules = require('./booking-rules.cjs');

const { MS_PER_MINUTE, WEEKDAYS, instantJson: iso } = time;
// Kalenderexport (INT-41) in calendar.cjs
const { createCalendar } = require('./calendar.cjs');

/** Buchungsregeln wie `application.yml` (`booking.*`) mit den Standardwerten. */
const RULES = {
  checkinWindowMinutes: 5,
  maxParallelPerUser: 2,
  maxDurationMinutes: 240,
  maxAdvanceDays: 30,
  minLeadMinutesRemote: 60,
};
/** Buchungen beginnen zur vollen Viertelstunde (`BookingService.GRID`). */
const { GRID_MS, maxConcurrent } = bookingRules;
/** Header mit dem simulierten Standort (`SimulatedLocation.HEADER`, INT-29); Node liefert ihn klein. */
const LOCATION_HEADER = 'x-simulated-location';
/** Meldung bei einem ungültigen Wert (`SimulatedLocation.INVALID_MESSAGE`). */
const INVALID_LOCATION =
  'Der Standort muss „remote“ (nicht im MCI-Netz) oder „building:<ID>“ (im Netz eines Gebäudes) sein.';
/** Uhrzeit und Tag in Wiener Zeit wie `LeadTime` (`HH:mm`, `EEEE, d. MMMM, HH:mm` mit de-AT). */
const leadClock = new Intl.DateTimeFormat('de-AT', {
  timeZone: 'Europe/Vienna',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});
const leadDay = new Intl.DateTimeFormat('de-AT', {
  timeZone: 'Europe/Vienna',
  weekday: 'long',
  day: 'numeric',
  month: 'long',
});
/** `app.jwt.expiration-minutes` */
const TOKEN_MINUTES = 720;
/** Türanzeige: so weit sucht „öffnet …“ voraus (`DisplayService.AHEAD_DAYS`). */
const DISPLAY_AHEAD_DAYS = 7;
/** Höchste Seitengröße von Raumsuche und Admin-Buchungsliste. */
const MAX_PAGE_SIZE = 100;

const ACCESS_TYPES = ['DIGITAL', 'KEYBOX', 'OPEN'];
const DISPLAY_TYPES = ['NONE', 'SCREEN', 'PROJECTOR', 'INTERACTIVE_DISPLAY'];
const ORIENTATIONS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
const STATUSES = ['RESERVED', 'CHECKED_IN', 'COMPLETED', 'CANCELLED', 'RELEASED'];
const CHECKIN_SOURCES = ['APP', 'DOOR_SYSTEM'];

// ---------- Fehler wie im Backend ----------

const REASONS = {
  400: 'Bad Request',
  401: 'Unauthorized',
  403: 'Forbidden',
  404: 'Not Found',
  405: 'Method Not Allowed',
  409: 'Conflict',
  500: 'Internal Server Error',
};

/** Fehler als Problem Details (RFC 9457); `properties` enthält `title`, `errors` oder `code`. */
class Problem extends Error {
  constructor(status, detail, properties = {}) {
    super(detail);
    this.status = status;
    this.properties = properties;
  }
}

/** Abgelehnt von Spring Security: 401 bzw. 403 ohne Body. */
class Denied extends Error {
  constructor(status) {
    super(`HTTP ${status}`);
    this.status = status;
  }
}

/** Bean Validation und `InvalidFieldException` (`ApiExceptionHandler`): 400 mit `errors`. */
const invalid = (errors) =>
  new Problem(400, 'Die Eingaben sind ungültig.', { title: 'Ungültige Eingabe', errors });
const invalidField = (field, message) => invalid({ [field]: message });
/** Unlesbarer Body (`HttpMessageNotReadableException`): kein JSON, falscher Typ, unbekannter Enum-Wert. */
const unreadable = () => new Problem(400, 'Failed to read request');
const typeMismatch = (name, value) =>
  new Problem(400, `Failed to convert '${name}' with value: '${value}'`);
const missingParam = (name) => new Problem(400, `Required parameter '${name}' is not present.`);

const BOOKING_TITLES = {
  ROOM_TAKEN: 'Raum bereits gebucht',
  LIMIT_REACHED: 'Buchungslimit erreicht',
  INVALID_STATUS: 'Im aktuellen Status nicht möglich',
  CHECKIN_NOT_OPEN: 'Check-in noch nicht möglich',
};
/**
 * `BookingConflictException` über `BookingExceptionHandler`: 409 mit `code`; bei `ROOM_TAKEN` und
 * `LIMIT_REACHED` von `POST /bookings` dazu `alternatives` (INT-25).
 */
const bookingConflict = (code, detail, extra = {}) =>
  new Problem(409, detail, { title: BOOKING_TITLES[code], code, ...extra });

// ---------- Werte aus Body und Adresse lesen, wie Jackson und Spring sie umwandeln ----------

/**
 * Standort für die Netzwerk-Regel wie `SimulatedLocation.resolve` (INT-29): der Header, wenn er da
 * ist (`remote` oder `building:<id>`, sonst 400 an `X-Simulated-Location`); ohne Header das
 * veraltete Feld `networkBuildingId` als Rückfall; ohne beides nicht im MCI-Netz. Liefert die
 * Gebäude-ID oder `null`.
 */
function simulatedLocation(header, bodyBuildingId) {
  if (header === undefined) return bodyBuildingId;
  // Mehrfach gesendet: Spring verbindet die Werte mit Komma, das ist dann ungültig
  const value = (Array.isArray(header) ? header.join(',') : header).trim();
  if (value === 'remote') return null;
  const building = /^building:([1-9][0-9]{0,17})$/.exec(value);
  if (building) return Number(building[1]);
  throw invalidField('X-Simulated-Location', INVALID_LOCATION);
}

const isBlank = (value) => value == null || String(value).trim() === '';
const blankToNull = (value) => (isBlank(value) ? null : String(value).trim());

/** Ganze Zahl (`Long`/`Integer`) aus JSON; Text mit Ziffern wandelt Jackson ebenfalls um. */
function readInteger(value) {
  if (value == null) return null;
  if (typeof value === 'number' && Number.isFinite(value)) return Math.trunc(value);
  if (typeof value === 'string' && /^\s*-?\d+\s*$/.test(value)) return Number(value);
  if (typeof value === 'string' && value.trim() === '') return null;
  throw unreadable();
}

/** `boolean` bzw. `Boolean` aus JSON; `null` beim primitiven `boolean` ist `false`. */
function readBoolean(value) {
  if (value == null) return null;
  if (typeof value === 'boolean') return value;
  if (value === 'true' || value === 'false') return value === 'true';
  if (value === 0 || value === 1) return value === 1;
  throw unreadable();
}

function readString(value) {
  if (value == null) return null;
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  throw unreadable();
}

function readEnum(value, allowed) {
  if (value == null || value === '') return null;
  if (typeof value === 'string' && allowed.includes(value)) return value;
  throw unreadable();
}

/** `LocalTime` aus `HH:MM` oder `HH:MM:SS[.f]`; geschrieben wird wie Jackson `HH:MM:SS`. */
function readTime(value) {
  if (value == null) return null;
  const match =
    typeof value === 'string' && /^(\d{2}):(\d{2})(?::(\d{2})(?:\.\d{1,9})?)?$/.exec(value);
  if (!match || Number(match[1]) > 23 || Number(match[2]) > 59 || Number(match[3] ?? 0) > 59) {
    throw unreadable();
  }
  return `${match[1]}:${match[2]}:${match[3] ?? '00'}`;
}

function readList(value) {
  if (value == null) return null;
  if (!Array.isArray(value)) throw unreadable();
  return value;
}

/** `Instant` aus JSON: ISO-Text (`Instant.parse`) oder Sekunden seit 1970 wie Jackson. */
function readInstant(value) {
  if (value == null) return null;
  if (typeof value === 'number' && Number.isFinite(value)) {
    return { date: new Date(Math.round(value * 1000)), subMillis: false };
  }
  const parsed = time.parseInstant(value);
  if (!parsed) throw unreadable();
  return parsed;
}

/** `@PathVariable Long` bzw. `@RequestParam Long/int`: sonst 400 wie `MethodArgumentTypeMismatchException`. */
function longParam(name, raw) {
  if (!/^-?\d+$/.test(raw)) throw typeMismatch(name, raw);
  return Number(raw);
}

function optionalLongParam(params, name) {
  const raw = params.get(name);
  return raw === null || raw === '' ? null : longParam(name, raw);
}

function intParam(params, name, fallback) {
  const raw = params.get(name);
  return raw === null || raw === '' ? fallback : longParam(name, raw);
}

/** `@RequestParam Boolean` wie Springs `StringToBooleanConverter`. */
function booleanParam(params, name) {
  const raw = params.get(name);
  if (raw === null || raw === '') return null;
  const value = raw.trim().toLowerCase();
  if (['true', 'on', 'yes', '1'].includes(value)) return true;
  if (['false', 'off', 'no', '0'].includes(value)) return false;
  throw typeMismatch(name, raw);
}

function instantParam(params, name) {
  const raw = params.get(name);
  if (raw === null || raw === '') return null;
  const parsed = time.parseInstant(raw);
  if (!parsed) throw typeMismatch(name, raw);
  return parsed.date;
}

/** `@RequestParam LocalDate` im ISO-Format; ungültige Tage (31.02.) lehnt Java ab. */
function dateParam(params, name) {
  const raw = params.get(name);
  if (raw === null) throw missingParam(name);
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw);
  const check = match && new Date(Date.UTC(+match[1], +match[2] - 1, +match[3]));
  if (!match || check.getUTCMonth() !== +match[2] - 1 || check.getUTCDate() !== +match[3]) {
    throw typeMismatch(name, raw);
  }
  return raw;
}

/** Bean Validation einer Liste von Öffnungszeiten (`List<@Valid OpeningHoursDto>`). */
function readOpeningHours(value, errors, field = 'openingHours') {
  const list = readList(value);
  if (list === null) return null;
  return list.map((entry, index) => {
    if (entry === null || typeof entry !== 'object' || Array.isArray(entry)) throw unreadable();
    const weekday = readEnum(entry.weekday, WEEKDAYS);
    const open = readTime(entry.open);
    const close = readTime(entry.close);
    if (weekday === null) errors[`${field}[${index}].weekday`] ??= 'Wochentag fehlt.';
    if (open === null) errors[`${field}[${index}].open`] ??= 'Beginn fehlt.';
    if (close === null) errors[`${field}[${index}].close`] ??= 'Ende fehlt.';
    return { weekday, open, close };
  });
}

/** `OpeningHoursRules.validate`: Ende nach Beginn, ein Eintrag pro Wochentag; sortiert wie `byOwner`. */
function checkOpeningHoursRules(hours) {
  const seen = new Set();
  for (const entry of hours ?? []) {
    if (time.clockSeconds(entry.close) <= time.clockSeconds(entry.open)) {
      throw invalidField('openingHours', `Ende muss nach dem Beginn liegen (${entry.weekday}).`);
    }
    if (seen.has(entry.weekday)) {
      throw invalidField(
        'openingHours',
        `Pro Wochentag ist nur ein Eintrag erlaubt (${entry.weekday}).`,
      );
    }
    seen.add(entry.weekday);
  }
  return [...(hours ?? [])].sort(
    (a, b) => WEEKDAYS.indexOf(a.weekday) - WEEKDAYS.indexOf(b.weekday),
  );
}

function throwIfInvalid(errors) {
  if (Object.keys(errors).length > 0) throw invalid(errors);
}

/** Sortierung der Datenbank (`ORDER BY name`, PostgreSQL mit `en_US.utf8`), angenähert. */
const byName = (a, b) => a.localeCompare(b, 'en');

/** `String.CASE_INSENSITIVE_ORDER` (Tags eines Raums): Zeichen für Zeichen, ohne Sprache. */
function ignoringCase(a, b) {
  const x = a.toLowerCase();
  const y = b.toLowerCase();
  return x < y ? -1 : x > y ? 1 : 0;
}

// ---------- Der Server ----------

/**
 * Baut den Ersatz. `start` stellt seine Uhr (sie läuft von dort weiter); ohne Angabe die echte
 * Zeit. Liefert den HTTP-Server (noch nicht gestartet), die Uhr, `reset` und `setNow` (stellt die
 * Uhr im laufenden Betrieb, nur für Tests mit eigenem Ersatz im selben Prozess, INT-36).
 */
function createFakeApi({ start = null, password = DEMO_PASSWORD } = {}) {
  let offset = start ? start.getTime() - Date.now() : 0;
  const now = () => new Date(Date.now() + offset);
  const setNow = (date) => {
    offset = date.getTime() - Date.now();
  };
  let db = createSeed(now(), RULES.checkinWindowMinutes);
  // Benachrichtigungen und Web Push (INT-34) in push.cjs
  const push = createPushRoutes({ now, db: () => db, invalid, Problem });

  // ----- Anmeldung -----

  /**
   * Token dieses Ersatzes (kein JWT): Nutzer-ID, Ablauf, Rolle, Stand des Passworts
   * (`passwordVersion`, wie der Claim `pwv` im Backend) und Sitzungsstand (`sessionVersion`, wie
   * `sv`), Base64url.
   */
  function issueToken(user) {
    const expiresAt = new Date(now().getTime() + TOKEN_MINUTES * MS_PER_MINUTE);
    const payload = Buffer.from(
      JSON.stringify({
        sub: user.id,
        exp: expiresAt.getTime(),
        role: user.role,
        pwv: user.passwordVersion ?? 0,
        sv: user.sessionVersion ?? 0,
      }),
    );
    return { token: `fake.${payload.toString('base64url')}`, expiresAt };
  }

  /**
   * Wie `AccountTokenValidator`: nur aktive Konten mit derselben Rolle, demselben Passwort und
   * demselben Sitzungsstand (sonst gälte ein Token nach dem Wiederaktivieren wieder).
   */
  function userFromToken(token) {
    const match = /^fake\.([A-Za-z0-9_-]+)$/.exec(token);
    if (!match) return null;
    try {
      const { sub, exp, role, pwv, sv } = JSON.parse(Buffer.from(match[1], 'base64url').toString());
      if (typeof exp !== 'number' || exp <= now().getTime()) return null;
      const user = db.users.find((candidate) => candidate.id === sub);
      if (!user || !user.active || user.role !== role) return null;
      if (sv !== (user.sessionVersion ?? 0)) return null;
      return pwv === (user.passwordVersion ?? 0) ? user : null;
    } catch {
      return null;
    }
  }

  const userResponse = ({ id, name, email, role }) => ({ id, name, email, role });

  /** Antwort einer Anmeldung (`LoginResponse`), auch nach dem Ändern des Passworts. */
  function issueLogin(user) {
    const { token, expiresAt } = issueToken(user);
    return {
      accessToken: token,
      tokenType: 'Bearer',
      expiresAt: iso(expiresAt),
      user: userResponse(user),
    };
  }

  function login({ body }) {
    const errors = {};
    const email = readString(body.email);
    const pass = readString(body.password);
    // `@NotBlank` ohne eigene Meldung: Text von Hibernate Validator für `de`
    if (isBlank(email)) errors.email = 'darf nicht leer sein';
    if (isBlank(pass)) errors.password = 'darf nicht leer sein';
    throwIfInvalid(errors);
    const user = db.users.find((u) => u.email.toLowerCase() === email.trim().toLowerCase());
    // Eigenes Passwort, sobald es eins gibt (neues Konto, geändert); sonst das der Testnutzer
    if (!user || pass !== userAdmin.passwordOf(user) || !user.active) {
      throw new Problem(401, 'E-Mail oder Passwort ist falsch.', {
        title: 'Anmeldung fehlgeschlagen',
      });
    }
    return ok(issueLogin(user));
  }

  // ----- Lesen -----

  const tagById = (id) => db.tags.find((tag) => tag.id === id);
  const floorById = (id) => db.floors.find((floor) => floor.id === id);
  const buildingById = (id) => db.buildings.find((building) => building.id === id);
  const roomById = (id) => db.rooms.find((room) => room.id === id);
  const userById = (id) => db.users.find((user) => user.id === id);
  const buildingOf = (room) => buildingById(floorById(room.floorId).buildingId);
  const isStudent = (user) => user.role === 'STUDENT';
  /** `RoomRepository.findActiveById`: aktiver Raum in einem aktiven Gebäude. */
  const isActiveRoom = (room) => room.active && buildingOf(room).active;

  /** Blockiert den Raum zum Zeitpunkt `at` (`Booking.isActiveAt`). */
  const isActiveAt = (booking, at) =>
    booking.end > at &&
    (booking.status === 'CHECKED_IN' ||
      (booking.status === 'RESERVED' && booking.checkinDeadline > at));
  /**
   * Fällt unter den Exclusion Constraint `ex_booking_no_overlap`: der gespeicherte Status, ohne
   * Blick auf die Check-in-Frist. Eine abgelaufene Reservierung sperrt den Zeitraum also, bis sie
   * freigegeben ist; `POST /bookings` gibt sie im gewünschten Zeitraum sofort frei (INT-30). Einen
   * Freigabe-Job, der das von selbst tut, hat dieses Ersatz-Backend nicht.
   */
  const holdsRoom = (booking) => booking.status === 'RESERVED' || booking.status === 'CHECKED_IN';
  const chronological = (a, b) => a.start - b.start || a.id - b.id;

  /** Öffnungszeit an einem Wochentag: ein Eintrag des Raums überschreibt das Gebäude. */
  const hoursFor = (room, weekday) =>
    room.openingHours.find((entry) => entry.weekday === weekday) ??
    buildingOf(room).openingHours.find((entry) => entry.weekday === weekday);

  /**
   * Status jetzt, die laufende Buchung dazu und die nächste aktive Buchung nach jetzt
   * (`RoomSearchRepository`, Regel aus `RoomStateSql`).
   */
  function occupancy(room, at) {
    const own = db.bookings.filter((booking) => booking.roomId === room.id);
    const running = (status) =>
      own.find(
        (b) =>
          b.status === status &&
          b.start <= at &&
          b.end > at &&
          (status !== 'RESERVED' || b.checkinDeadline > at),
      );
    const current = running('CHECKED_IN') ?? running('RESERVED');
    const state = !current ? 'FREE' : current.status === 'CHECKED_IN' ? 'OCCUPIED' : 'RESERVED';
    const next = own.filter((b) => holdsRoom(b) && b.start > at).sort(chronological)[0];
    return { state, current, next };
  }

  const tagResponse = ({ id, name, predefined }) => ({ id, name, predefined });
  const floorResponse = ({ id, buildingId, level, name }) => ({ id, buildingId, level, name });

  /** `RoomService.toResponse`; mit `at` Status und nächste Buchung (Suche), sonst Admin mit Boxcode. */
  function roomResponse(room, { admin = false, at = null } = {}) {
    const floor = floorById(room.floorId);
    const building = buildingById(floor.buildingId);
    const response = {
      id: room.id,
      name: room.name,
      buildingId: building.id,
      buildingName: building.name,
      floorId: floor.id,
      floorLevel: floor.level,
      floorName: floor.name,
      seats: room.seats,
      doors: room.doors,
      displayType: room.displayType,
      hasVentilation: room.hasVentilation,
      hasShading: room.hasShading,
      orientation: room.orientation,
      accessible: room.accessible,
      walkMinutes: room.walkMinutes,
      accessType: room.accessType,
      studentBookable: room.studentBookable,
      keyPickupInfo: room.keyPickupInfo,
      ...(admin && room.keyboxPin !== null ? { keyboxPin: room.keyboxPin } : {}),
      active: room.active,
      tags: room.tagIds
        .map(tagById)
        .filter(Boolean)
        .map(tagResponse)
        .sort((a, b) => ignoringCase(a.name, b.name)),
      openingHours: room.openingHours.map((entry) => ({ ...entry })),
    };
    if (at) {
      const { state, current, next } = occupancy(room, at);
      response.status = state;
      if (current) response.currentBooking = { start: iso(current.start), end: iso(current.end) };
      if (next) response.nextBooking = { start: iso(next.start), end: iso(next.end) };
    }
    return response;
  }

  function buildingResponse(building) {
    return {
      id: building.id,
      name: building.name,
      address: building.address,
      active: building.active,
      floors: db.floors
        .filter((floor) => floor.buildingId === building.id)
        .sort((a, b) => a.level - b.level)
        .map(floorResponse),
      openingHours: building.openingHours.map((entry) => ({ ...entry })),
    };
  }

  /** `RoomService.getVisible`: nicht sichtbare Räume ergeben 404. */
  function visibleRoom(id, studentsOnly) {
    const room = roomById(id);
    if (!room || !isActiveRoom(room) || (studentsOnly && !room.studentBookable)) {
      throw new Problem(404, `Raum ${id} existiert nicht.`);
    }
    return room;
  }

  // ----- Raumsuche (`FacilityController.rooms`, `RoomSearchCriteria`) -----

  const SORTS = { walkMinutes: 'walkMinutes', name: 'name', seats: 'seats' };

  function searchRooms({ params, user }) {
    const building = optionalLongParam(params, 'building');
    const from = instantParam(params, 'from');
    const to = instantParam(params, 'to');
    const minSeats = params.get('minSeats') === null ? null : intParam(params, 'minSeats', null);
    const tagIds = (params.get('tags') ?? '')
      .split(',')
      .filter((value) => value !== '')
      .map((value) => longParam('tags', value));
    const accessible = booleanParam(params, 'accessible') === true;
    const page = intParam(params, 'page', 0);
    const size = intParam(params, 'size', 20);
    const sort = params.get('sort') ?? 'walkMinutes';

    if ((from === null) !== (to === null)) {
      throw invalidField(
        from === null ? 'from' : 'to',
        'from und to müssen gemeinsam angegeben werden.',
      );
    }
    if (from !== null && to <= from) throw invalidField('to', 'to muss nach from liegen.');
    if (minSeats !== null && minSeats < 1) {
      throw invalidField('minSeats', 'minSeats muss mindestens 1 sein.');
    }
    if (page < 0) throw invalidField('page', 'page darf nicht negativ sein.');
    if (size < 1 || size > MAX_PAGE_SIZE) {
      throw invalidField('size', `size muss zwischen 1 und ${MAX_PAGE_SIZE} liegen.`);
    }
    const sortParts = sort.split(',');
    const column = SORTS[sortParts[0].trim()];
    const direction = (sortParts[1] ?? 'asc').trim().toLowerCase();
    if (!column || sortParts.length > 2 || !['asc', 'desc'].includes(direction)) {
      throw invalidField(
        'sort',
        'sort muss walkMinutes, name oder seats sein, optional mit ,asc oder ,desc.',
      );
    }

    const at = now();
    const wanted = [...new Set(tagIds)];
    const hits = db.rooms
      .filter((room) => isActiveRoom(room) && (!isStudent(user) || room.studentBookable))
      .filter((room) => building === null || buildingOf(room).id === building)
      .filter((room) => minSeats === null || room.seats >= minSeats)
      .filter((room) => !accessible || room.accessible)
      .filter((room) => wanted.every((id) => room.tagIds.includes(id)))
      .filter(
        (room) =>
          from === null ||
          !db.bookings.some(
            (b) =>
              b.roomId === room.id &&
              (b.status === 'CHECKED_IN' || (b.status === 'RESERVED' && b.checkinDeadline > at)) &&
              b.start < to &&
              b.end > from,
          ),
      )
      .sort((a, b) => {
        const x = a[column];
        const y = b[column];
        const primary = typeof x === 'string' ? byName(x, y) : x - y;
        return (direction === 'desc' ? -primary : primary) || byName(a.name, b.name) || a.id - b.id;
      });
    return ok({
      content: hits
        .slice(page * size, page * size + size)
        .map((room) => roomResponse(room, { at })),
      page,
      size,
      totalElements: hits.length,
      totalPages: Math.ceil(hits.length / size),
    });
  }

  // ----- Timeline (`TimelineService`) -----

  /**
   * In der Timeline belegt: CHECKED_IN und COMPLETED, dazu RESERVED, solange die Check-in-Frist
   * läuft (`BookingRepository.findTimelineRows`).
   */
  const visibleInTimeline = (booking, at) =>
    booking.status === 'CHECKED_IN' ||
    booking.status === 'COMPLETED' ||
    (booking.status === 'RESERVED' && booking.checkinDeadline > at);

  function roomTimeline(room, date, days, userId, at) {
    const from = time.startOfDay(date);
    const to = time.startOfDay(time.addDays(date, days));
    const openingHours = [];
    for (let index = 0; index < days; index += 1) {
      const day = time.addDays(date, index);
      const hours = hoursFor(room, time.weekdayOf(day));
      if (hours) {
        openingHours.push({
          date: day,
          open: iso(time.atClock(day, hours.open)),
          close: iso(time.atClock(day, hours.close)),
        });
      }
    }
    const bookings = db.bookings
      .filter(
        (b) => b.roomId === room.id && b.start < to && b.end > from && visibleInTimeline(b, at),
      )
      .sort((a, b) => a.start - b.start)
      .map((b) => {
        const mine = userId !== null && b.userId === userId;
        return {
          id: mine ? b.id : null,
          start: iso(b.start),
          end: iso(b.end),
          status: b.status,
          mine,
        };
      });
    return {
      roomId: room.id,
      roomName: room.name,
      from: iso(from),
      to: iso(to),
      openingHours,
      bookings,
    };
  }

  function roomTimelineRoute({ match, params, user }) {
    const id = longParam('id', match[1]);
    const date = dateParam(params, 'date');
    const days = intParam(params, 'days', 1);
    if (days !== 1 && days !== 7) throw new Problem(400, 'days muss 1 oder 7 sein.');
    const room = roomById(id);
    if (!room || !isActiveRoom(room) || (isStudent(user) && !room.studentBookable)) {
      throw new Problem(404, 'Raum nicht gefunden.');
    }
    return ok(roomTimeline(room, date, days, user.id, now()));
  }

  function buildingTimelineRoute({ match, params, user }) {
    const id = longParam('id', match[1]);
    const date = dateParam(params, 'date');
    const building = buildingById(id);
    if (!building || !building.active) throw new Problem(404, 'Gebäude nicht gefunden.');
    const at = now();
    // `RoomRepository.findActiveByBuilding`: aktive Räume, nach Stockwerk und Name
    const rooms = db.rooms
      .filter((room) => room.active && floorById(room.floorId).buildingId === id)
      .filter((room) => !isStudent(user) || room.studentBookable)
      .sort(
        (a, b) => floorById(a.floorId).level - floorById(b.floorId).level || byName(a.name, b.name),
      );
    return ok({
      buildingId: building.id,
      buildingName: building.name,
      from: iso(time.startOfDay(date)),
      to: iso(time.startOfDay(time.addDays(date, 1))),
      rooms: rooms.map((room) => roomTimeline(room, date, 1, user.id, at)),
    });
  }

  // ----- Türanzeige (`DisplayService`), öffentlich -----

  function displayRoute({ match }) {
    const id = longParam('id', match[1]);
    // Ein Zeitpunkt für alles: Status, Timeline und Frist
    const at = now();
    const room = visibleRoom(id, false);
    const response = roomResponse(room, { at });
    const today = time.dayOf(at);
    const ahead = roomTimeline(room, today, DISPLAY_AHEAD_DAYS, null, at);
    const dayStart = time.startOfDay(today);
    const dayEnd = time.startOfDay(time.addDays(today, 1));
    const running =
      response.status === 'OCCUPIED'
        ? 'CHECKED_IN'
        : response.status === 'RESERVED'
          ? 'RESERVED'
          : null;
    const current = running
      ? ahead.bookings.find(
          (b) => b.status === running && new Date(b.start) <= at && new Date(b.end) > at,
        )
      : null;
    const deadline =
      response.status === 'RESERVED'
        ? db.bookings
            .filter(
              (b) =>
                b.roomId === room.id &&
                b.status === 'RESERVED' &&
                b.start <= at &&
                b.end > at &&
                b.checkinDeadline > at,
            )
            .sort((a, b) => a.start - b.start)[0]?.checkinDeadline
        : null;
    return ok({
      roomId: room.id,
      roomName: room.name,
      buildingName: response.buildingName,
      floorName: response.floorName,
      status: response.status,
      currentStart: current ? current.start : null,
      currentEnd: current ? current.end : null,
      checkinDeadline: current && running === 'RESERVED' && deadline ? iso(deadline) : null,
      nextStart: response.nextBooking ? response.nextBooking.start : null,
      nextEnd: response.nextBooking ? response.nextBooking.end : null,
      openToday: ahead.openingHours.find((window) => window.date === today) ?? null,
      nextOpening:
        ahead.openingHours.map((window) => window.open).find((open) => new Date(open) > at) ?? null,
      todayBookings: ahead.bookings
        .filter((b) => new Date(b.start) < dayEnd && new Date(b.end) > dayStart)
        .map(({ start: from, end, status }) => ({ start: from, end, status })),
      generatedAt: iso(at),
    });
  }

  // ----- Buchungen (`BookingService`, `BookingListService`) -----

  /** `BookingResponse` */
  function bookingResponse(booking) {
    return {
      id: booking.id,
      roomId: booking.roomId,
      roomName: roomById(booking.roomId).name,
      start: iso(booking.start),
      end: iso(booking.end),
      status: booking.status,
      checkinDeadline: iso(booking.checkinDeadline),
      ...(booking.checkedInAt ? { checkedInAt: iso(booking.checkedInAt) } : {}),
    };
  }

  /**
   * `MyBookingResponse` mit Zutritt je Zugangsart: Code (Boxcode bzw. Tür-PIN) nur, solange die
   * Buchung aktiv ist; den Abholhinweis gibt es bei KEYBOX immer.
   */
  function myBookingResponse(booking, at) {
    const room = roomById(booking.roomId);
    const floor = floorById(room.floorId);
    const code =
      room.accessType === 'KEYBOX'
        ? room.keyboxPin
        : room.accessType === 'DIGITAL'
          ? booking.doorPin
          : null;
    const access = { type: room.accessType };
    if (isActiveAt(booking, at) && code !== null) access.code = code;
    if (room.accessType === 'KEYBOX' && room.keyPickupInfo !== null) {
      access.keyPickupInfo = room.keyPickupInfo;
    }
    return {
      id: booking.id,
      roomId: room.id,
      roomName: room.name,
      floorName: floor.name,
      buildingName: buildingById(floor.buildingId).name,
      walkMinutes: room.walkMinutes,
      start: iso(booking.start),
      end: iso(booking.end),
      status: booking.status,
      checkinDeadline: iso(booking.checkinDeadline),
      ...(booking.checkedInAt ? { checkedInAt: iso(booking.checkedInAt) } : {}),
      access,
    };
  }

  /** `AdminBookingResponse`: mit Person, ohne PIN und Boxcode. */
  function adminBookingResponse(booking) {
    const room = roomById(booking.roomId);
    const user = booking.userId === null ? null : userById(booking.userId);
    return {
      id: booking.id,
      roomId: room.id,
      roomName: room.name,
      buildingName: buildingOf(room).name,
      userId: user ? user.id : null,
      userName: user ? user.name : null,
      userEmail: user ? user.email : null,
      start: iso(booking.start),
      end: iso(booking.end),
      status: booking.status,
      checkinDeadline: iso(booking.checkinDeadline),
      ...(booking.checkedInAt ? { checkedInAt: iso(booking.checkedInAt) } : {}),
      ...(booking.checkinSource ? { checkinSource: booking.checkinSource } : {}),
      createdAt: iso(booking.createdAt),
    };
  }

  /**
   * `BookingService.checkTimes`: Reihenfolge, Raster, Dauer, 30 Tage; die Regel steht in
   * `booking-rules.cjs` (dieselbe prüft jeden Alternativvorschlag).
   */
  function checkTimes(start, end, at) {
    const violation = bookingRules.timesViolation(start.date, end.date, at, RULES, start.subMillis);
    if (violation) throw invalidField(violation.field, violation.message);
  }

  /**
   * Netzwerk-Regel (simuliert, `checkLeadTime` mit `LeadTime`): Im Netz des Gebäudes, in dem der Raum
   * liegt, reicht die Gehzeit als Vorlauf; sonst (anderes Gebäude oder nicht im MCI-Netz)
   * `min-lead-minutes-remote`. Die Meldung nennt den frühesten Beginn (jetzt plus Vorlauf, auf die
   * Viertelstunde aufgerundet) in Wiener Zeit, an einem anderen Tag als dem Beginn mit dem Tag.
   */
  function checkLeadTime(room, networkBuildingId, start, at) {
    const building = buildingOf(room);
    const inBuilding = networkBuildingId !== null && networkBuildingId === building.id;
    const lead = bookingRules.leadMinutes(building.id, room.walkMinutes, networkBuildingId, RULES);
    if (bookingRules.leadAllows(start, at, lead)) return;
    const allowedFrom = at.getTime() + lead * MS_PER_MINUTE;
    const earliest = new Date(Math.ceil(allowedFrom / GRID_MS) * GRID_MS);
    const when =
      time.dayOf(earliest) === time.dayOf(start)
        ? `ab ${leadClock.format(earliest)}`
        : `ab ${leadDay.format(earliest)}, ${leadClock.format(earliest)}`;
    // „1 Minute“, sonst „4 Minuten“ (`LeadTime.minutes`)
    const minutes = lead === 1 ? '1 Minute' : `${lead} Minuten`;
    let message;
    if (inBuilding) {
      message =
        lead > 0
          ? `Im Netz von ${building.name} frühestens ${when} buchbar (${minutes} Gehzeit).`
          : `Im Netz von ${building.name} frühestens ${when} buchbar.`;
    } else if (networkBuildingId !== null) {
      message = `Aus dem Netz eines anderen Gebäudes frühestens ${when} buchbar (${minutes} Vorlauf).`;
    } else {
      message = `Nicht im MCI-Netz frühestens ${when} buchbar (${minutes} Vorlauf).`;
    }
    throw invalidField('start', message);
  }

  /** Öffnungszeiten: Raum vor Gebäude, kein Eintrag = geschlossen, Buchung am selben Tag im Intervall. */
  function checkOpeningHours(room, start, end) {
    const hours = hoursFor(room, time.weekdayOf(time.dayOf(start)));
    const message = bookingRules.openingViolation(hours, start, end);
    if (message) throw invalidField('start', message);
  }

  function createBooking({ body, user, headers }) {
    const roomId = readInteger(body.roomId);
    const start = readInstant(body.start);
    const end = readInstant(body.end);
    // Veraltetes Feld, nur noch Rückfall ohne Header (Jackson liest es trotzdem mit)
    const bodyBuildingId = readInteger(body.networkBuildingId);
    const errors = {};
    if (roomId === null) errors.roomId = 'Raum fehlt.';
    if (start === null) errors.start = 'Beginn fehlt.';
    if (end === null) errors.end = 'Ende fehlt.';
    throwIfInvalid(errors);
    // Wie im `BookingController`: nach der Prüfung des Bodys, vor allen Regeln
    const networkBuildingId = simulatedLocation(headers[LOCATION_HEADER], bodyBuildingId);

    const at = now();
    checkTimes(start, end, at);
    const room = roomById(roomId);
    // Raum aktiv in aktivem Gebäude, für Students nur mit Flag (Rolle aus der Datenbank)
    if (!room || !isActiveRoom(room) || (isStudent(user) && !room.studentBookable)) {
      throw new Problem(404, `Raum ${roomId} existiert nicht.`);
    }
    checkLeadTime(room, networkBuildingId, start.date, at);
    checkOpeningHours(room, start.date, end.date);

    // Limit pro Zeitpunkt: nur aktive Buchungen der Person, die sich mit dem Zeitraum überschneiden
    const window = { start: start.date, end: end.date };
    const overlapping = db.bookings.filter(
      (b) =>
        b.userId === user.id &&
        b.start < window.end &&
        b.end > window.start &&
        (b.status === 'CHECKED_IN' || (b.status === 'RESERVED' && b.checkinDeadline > at)),
    );
    if (maxConcurrent(overlapping, window) >= RULES.maxParallelPerUser) {
      // Auch hier mit Vorschlägen: andere Zeiten im Raum, andere Räume gehen zur Wunschzeit nicht
      throw bookingConflict(
        'LIMIT_REACHED',
        `In diesem Zeitraum sind höchstens ${RULES.maxParallelPerUser} Buchungen gleichzeitig möglich.`,
        {
          alternatives: alternatives.forConflict(
            user,
            room,
            start.date,
            end.date,
            networkBuildingId,
          ),
        },
      );
    }
    // Abgelaufene Reservierungen im Zeitraum gibt das Backend beim Buchen frei (INT-30), statt
    // bis zum Freigabe-Job 409 zu antworten; bei einem anderen Konflikt bleiben sie, wie sie sind
    const sameRoom = db.bookings.filter(
      (b) => b.roomId === room.id && holdsRoom(b) && b.start < window.end && window.start < b.end,
    );
    const expired = (b) => b.status === 'RESERVED' && b.checkinDeadline <= at;
    if (sameRoom.some((b) => !expired(b))) {
      // Mit Vorschlägen wie `GET /bookings/alternatives` (`BookingController.withAlternatives`)
      throw bookingConflict('ROOM_TAKEN', 'Der Raum ist in diesem Zeitraum bereits gebucht.', {
        alternatives: alternatives.forConflict(user, room, start.date, end.date, networkBuildingId),
      });
    }
    for (const b of sameRoom) b.status = 'RELEASED';

    const booking = {
      id: db.nextId.booking++,
      roomId: room.id,
      userId: user.id,
      start: start.date,
      end: end.date,
      status: 'RESERVED',
      checkinDeadline: new Date(start.date.getTime() + RULES.checkinWindowMinutes * MS_PER_MINUTE),
      checkedInAt: null,
      checkinSource: null,
      // Tür-PIN pro Buchung nur bei DIGITAL (`DoorPins`, INT-35); gilt, solange die Buchung aktiv ist
      doorPin: room.accessType === 'DIGITAL' ? newDoorPin() : null,
      createdAt: at,
    };
    db.bookings.push(booking);
    door.provisioned(booking);
    return created(bookingResponse(booking));
  }

  function bookingFor(id) {
    const booking = db.bookings.find((candidate) => candidate.id === id);
    if (!booking) throw new Problem(404, `Buchung ${id} existiert nicht.`);
    return booking;
  }

  /** Storno: aktive Buchungen vor ihrem Ende, eigene oder als Admin (Rolle aus der Datenbank). */
  function cancelBooking({ match, user }) {
    const id = longParam('id', match[1]);
    const at = now();
    const booking = bookingFor(id);
    if (booking.userId !== user.id && user.role !== 'ADMIN') {
      throw new Problem(403, 'Nur eigene Buchungen können storniert werden.');
    }
    if (booking.end <= at) {
      throw bookingConflict('INVALID_STATUS', 'Die Buchung ist bereits beendet.');
    }
    if (!isActiveAt(booking, at)) {
      throw bookingConflict(
        'INVALID_STATUS',
        booking.status === 'RESERVED'
          ? 'Die Check-in-Frist ist abgelaufen, der Raum wurde bereits freigegeben.'
          : `Die Buchung ist nicht mehr aktiv (Status ${booking.status}).`,
      );
    }
    booking.status = 'CANCELLED';
    return noContent();
  }

  /**
   * Einchecken über die App (`CheckInService`): nur die eigene RESERVED-Buchung (auch nicht als
   * Admin), ab Beginn (409 `CHECKIN_NOT_OPEN`) bis vor der Frist (danach und bei RELEASED 410).
   */
  function checkInBooking({ match, user }) {
    const id = longParam('id', match[1]);
    const at = new Date(Math.floor(now().getTime() / 1000) * 1000);
    const booking = bookingFor(id);
    if (booking.userId !== user.id) {
      throw new Problem(403, 'Nur die buchende Person kann einchecken.');
    }
    const expired = () =>
      new Problem(
        410,
        `Die Check-in-Frist ist abgelaufen (bis ${iso(booking.checkinDeadline)}), der Raum wurde freigegeben.`,
        { title: 'Check-in-Frist abgelaufen', code: 'CHECKIN_EXPIRED' },
      );
    if (booking.status === 'CHECKED_IN')
      throw bookingConflict('INVALID_STATUS', 'Bereits eingecheckt.');
    if (booking.status === 'RELEASED') throw expired();
    if (booking.status !== 'RESERVED') {
      throw bookingConflict(
        'INVALID_STATUS',
        `Einchecken ist nicht möglich (Status ${booking.status}).`,
      );
    }
    if (at < booking.start) {
      throw bookingConflict(
        'CHECKIN_NOT_OPEN',
        'Einchecken ist erst ab Beginn der Buchung möglich.',
      );
    }
    if (at >= booking.checkinDeadline) throw expired();
    booking.status = 'CHECKED_IN';
    booking.checkedInAt = at;
    booking.checkinSource = 'APP';
    return ok(bookingResponse(booking));
  }

  /** Vorzeitig auschecken: nur die eigene, eingecheckte, laufende Buchung (auch nicht als Admin). */
  function checkoutBooking({ match, user }) {
    const id = longParam('id', match[1]);
    const at = new Date(Math.floor(now().getTime() / 1000) * 1000);
    const booking = bookingFor(id);
    if (booking.userId !== user.id) {
      throw new Problem(403, 'Nur eigene Buchungen können ausgecheckt werden.');
    }
    if (booking.status !== 'CHECKED_IN') {
      throw bookingConflict(
        'INVALID_STATUS',
        `Auschecken ist nur nach dem Check-in möglich (Status ${booking.status}).`,
      );
    }
    if (booking.end <= at) {
      throw bookingConflict('INVALID_STATUS', 'Die Buchung ist bereits beendet.');
    }
    if (at <= booking.start) {
      throw bookingConflict('INVALID_STATUS', 'Die Buchung hat noch nicht begonnen.');
    }
    booking.end = at;
    booking.status = 'COMPLETED';
    return ok(bookingResponse(booking));
  }

  /**
   * Zeitraum nach Überschneidung (`BookingSpecifications`): endet nach `from`, beginnt vor `to`;
   * angrenzende zählen nicht. `to` muss nach `from` liegen (`checkRange`).
   */
  function rangeFilter(from, to) {
    if (from !== null && to !== null && to <= from) {
      throw invalidField('to', 'to muss nach from liegen.');
    }
    return (b) => (from === null || b.end > from) && (to === null || b.start < to);
  }

  /** `GET /bookings/{id}` (INT-35): wie ein Eintrag aus `/me`, nur für die buchende Person (auch Admins nicht). */
  function myBooking({ match, user }) {
    const booking = bookingFor(longParam('id', match[1]));
    if (booking.userId !== user.id) {
      throw new Problem(403, 'Nur die buchende Person sieht diese Buchung.');
    }
    return ok(myBookingResponse(booking, now()));
  }

  function myBookings({ params, user }) {
    const inRange = rangeFilter(instantParam(params, 'from'), instantParam(params, 'to'));
    const at = now();
    return ok(
      db.bookings
        .filter((b) => b.userId === user.id && inRange(b))
        .sort(chronological)
        .map((b) => myBookingResponse(b, at)),
    );
  }

  // ----- Kalenderexport (INT-41): Datei je Buchung, Abo mit Schlüssel, eigenes Modul -----

  const calendar = createCalendar({
    db: () => db,
    now,
    Problem,
    missingParam,
    ok,
    created,
    noContent,
    roomById,
    floorById,
    buildingById,
    userById,
    longParam,
  });

  function adminBookings({ params }) {
    // Erst alle Parameter in der Reihenfolge des Controllers, dann die Prüfungen des Service
    const room = optionalLongParam(params, 'room');
    const userId = optionalLongParam(params, 'user');
    const from = instantParam(params, 'from');
    const to = instantParam(params, 'to');
    const page = intParam(params, 'page', 0);
    const size = intParam(params, 'size', 20);
    const inRange = rangeFilter(from, to);
    if (page < 0) throw invalidField('page', 'page darf nicht negativ sein.');
    if (size < 1 || size > MAX_PAGE_SIZE) {
      throw invalidField('size', `size muss zwischen 1 und ${MAX_PAGE_SIZE} liegen.`);
    }
    const hits = db.bookings
      .filter(
        (b) => (room === null || b.roomId === room) && (userId === null || b.userId === userId),
      )
      .filter(inRange)
      .sort(chronological);
    return ok({
      content: hits.slice(page * size, page * size + size).map(adminBookingResponse),
      page,
      size,
      totalElements: hits.length,
      totalPages: Math.ceil(hits.length / size),
    });
  }

  /** Laufende oder künftige aktive Buchungen (`hasActiveBookings`): sperren das Deaktivieren. */
  const hasActiveBookings = (roomIds, at) =>
    db.bookings.some((b) => roomIds.includes(b.roomId) && holdsRoom(b) && b.end > at);

  // ----- Verwaltung: Tags (`TagService`) -----

  function tagFor(id) {
    const tag = tagById(id);
    if (!tag) throw new Problem(404, `Tag ${id} existiert nicht.`);
    return tag;
  }

  function tagName(body) {
    const name = readString(body.name);
    if (isBlank(name)) throw invalidField('name', 'Name fehlt.');
    if (name.length > 50) throw invalidField('name', 'Höchstens 50 Zeichen.');
    return name.trim();
  }

  const tagTaken = (name, exceptId = null) =>
    db.tags.some((tag) => tag.id !== exceptId && tag.name.toLowerCase() === name.toLowerCase());

  function createTag({ body }) {
    const name = tagName(body);
    if (tagTaken(name)) throw new Problem(409, `Ein Tag „${name}“ existiert bereits.`);
    const tag = { id: db.nextId.tag++, name, predefined: false };
    db.tags.push(tag);
    return created(tagResponse(tag));
  }

  function updateTag({ match, body }) {
    const id = longParam('id', match[1]);
    const name = tagName(body);
    const tag = tagFor(id);
    if (tagTaken(name, id)) throw new Problem(409, `Ein Tag „${name}“ existiert bereits.`);
    tag.name = name;
    return ok(tagResponse(tag));
  }

  function deleteTag({ match }) {
    const tag = tagFor(longParam('id', match[1]));
    if (tag.predefined) {
      throw new Problem(
        409,
        `Der Tag „${tag.name}“ gehört zum Kernset und kann nicht gelöscht werden.`,
      );
    }
    db.tags = db.tags.filter((candidate) => candidate !== tag);
    // `room_tag` ON DELETE CASCADE, auch bei deaktivierten Räumen
    for (const room of db.rooms) room.tagIds = room.tagIds.filter((id) => id !== tag.id);
    return noContent();
  }

  // ----- Verwaltung: Gebäude (`BuildingService`) -----

  function buildingFor(id) {
    const building = buildingById(id);
    if (!building) throw new Problem(404, `Gebäude ${id} existiert nicht.`);
    return building;
  }

  /** `BuildingRequest` mit Bean Validation, danach `OpeningHoursRules`. */
  function readBuilding(body) {
    const errors = {};
    const name = readString(body.name);
    const address = readString(body.address);
    const active = readBoolean(body.active);
    const openingHours = readOpeningHours(body.openingHours, errors);
    if (isBlank(name)) errors.name = 'Name fehlt.';
    else if (name.length > 100) errors.name = 'Höchstens 100 Zeichen.';
    if (address !== null && address.length > 255) errors.address = 'Höchstens 255 Zeichen.';
    throwIfInvalid(errors);
    return {
      name: name.trim(),
      address: blankToNull(address),
      active: active === null || active,
      openingHours: checkOpeningHoursRules(openingHours),
    };
  }

  const buildingTaken = (name, exceptId = null) =>
    db.buildings.some((building) => building.id !== exceptId && building.name === name);
  const buildingNameTaken = (name) =>
    new Problem(409, `Ein Gebäude mit dem Namen „${name}“ existiert bereits.`);

  function createBuilding({ body }) {
    const data = readBuilding(body);
    if (buildingTaken(data.name)) throw buildingNameTaken(data.name);
    const building = { id: db.nextId.building++, ...data };
    db.buildings.push(building);
    return created(buildingResponse(building));
  }

  function updateBuilding({ match, body }) {
    const id = longParam('id', match[1]);
    const data = readBuilding(body);
    const building = buildingFor(id);
    if (buildingTaken(data.name, id)) throw buildingNameTaken(data.name);
    Object.assign(building, data);
    return ok(buildingResponse(building));
  }

  function deactivateBuilding({ match }) {
    const building = buildingFor(longParam('id', match[1]));
    const roomIds = db.rooms
      .filter((room) => floorById(room.floorId).buildingId === building.id)
      .map((room) => room.id);
    if (hasActiveBookings(roomIds, now())) {
      throw new Problem(
        409,
        'Das Gebäude hat Räume mit aktiven Buchungen und kann nicht deaktiviert werden.',
      );
    }
    building.active = false;
    return noContent();
  }

  // ----- Verwaltung: Stockwerke (`FloorService`) -----

  function floorFor(id) {
    const floor = floorById(id);
    if (!floor) throw new Problem(404, `Stockwerk ${id} existiert nicht.`);
    return floor;
  }

  function readFloor(body) {
    const errors = {};
    const buildingId = readInteger(body.buildingId);
    const level = readInteger(body.level);
    const name = readString(body.name);
    if (buildingId === null) errors.buildingId = 'Gebäude fehlt.';
    if (level === null) errors.level = 'Ebene fehlt.';
    else if (level < -10) errors.level = 'Ebene zu niedrig.';
    else if (level > 100) errors.level = 'Ebene zu hoch.';
    if (name !== null && name.length > 100) errors.name = 'Höchstens 100 Zeichen.';
    throwIfInvalid(errors);
    return { buildingId, level, name: blankToNull(name) };
  }

  const levelTaken = (level) =>
    new Problem(409, `Das Gebäude hat bereits ein Stockwerk auf Ebene ${level}.`);

  function listFloors({ params }) {
    const buildingId = optionalLongParam(params, 'buildingId');
    const floors =
      buildingId === null
        ? [...db.floors].sort(
            (a, b) =>
              byName(buildingById(a.buildingId).name, buildingById(b.buildingId).name) ||
              a.level - b.level,
          )
        : db.floors
            .filter((floor) => floor.buildingId === buildingId)
            .sort((a, b) => a.level - b.level);
    return ok(floors.map(floorResponse));
  }

  function createFloor({ body }) {
    const data = readFloor(body);
    if (!buildingById(data.buildingId))
      throw invalidField('buildingId', 'Gebäude existiert nicht.');
    if (db.floors.some((f) => f.buildingId === data.buildingId && f.level === data.level)) {
      throw levelTaken(data.level);
    }
    const floor = { id: db.nextId.floor++, ...data };
    db.floors.push(floor);
    return created(floorResponse(floor));
  }

  function updateFloor({ match, body }) {
    const id = longParam('id', match[1]);
    const data = readFloor(body);
    const floor = floorFor(id);
    if (floor.buildingId !== data.buildingId) {
      throw invalidField('buildingId', 'Das Gebäude eines Stockwerks kann nicht geändert werden.');
    }
    if (
      db.floors.some(
        (f) => f.buildingId === data.buildingId && f.level === data.level && f.id !== id,
      )
    ) {
      throw levelTaken(data.level);
    }
    floor.level = data.level;
    floor.name = data.name;
    return ok(floorResponse(floor));
  }

  function deleteFloor({ match }) {
    const floor = floorFor(longParam('id', match[1]));
    if (db.rooms.some((room) => room.floorId === floor.id)) {
      throw new Problem(
        409,
        'Das Stockwerk hat Räume. Räume zuerst verschieben oder deaktivieren.',
      );
    }
    db.floors = db.floors.filter((candidate) => candidate !== floor);
    return noContent();
  }

  // ----- Verwaltung: Räume (`RoomService`, `RoomRequest`) -----

  function roomFor(id) {
    const room = roomById(id);
    if (!room) throw new Problem(404, `Raum ${id} existiert nicht.`);
    return room;
  }

  /** Grenzen wie die Bean Validation von `RoomRequest`, dann `RoomService.validate`. */
  function readRoom(body) {
    const errors = {};
    const request = {
      floorId: readInteger(body.floorId),
      name: readString(body.name),
      seats: readInteger(body.seats),
      doors: readInteger(body.doors),
      displayType: readEnum(body.displayType, DISPLAY_TYPES),
      hasVentilation: readBoolean(body.hasVentilation) ?? false,
      hasShading: readBoolean(body.hasShading) ?? false,
      orientation: readEnum(body.orientation, ORIENTATIONS),
      accessible: readBoolean(body.accessible) ?? false,
      walkMinutes: readInteger(body.walkMinutes),
      accessType: readEnum(body.accessType, ACCESS_TYPES),
      studentBookable: readBoolean(body.studentBookable) ?? false,
      keyPickupInfo: readString(body.keyPickupInfo),
      keyboxPin: readString(body.keyboxPin),
      active: readBoolean(body.active),
      openingHours: readOpeningHours(body.openingHours, errors),
      tagIds: (readList(body.tagIds) ?? []).map(readInteger),
    };
    if (request.floorId === null) errors.floorId = 'Stockwerk fehlt.';
    if (isBlank(request.name)) errors.name = 'Name fehlt.';
    else if (request.name.length > 100) errors.name = 'Höchstens 100 Zeichen.';
    if (request.seats === null) errors.seats = 'Sitzplätze fehlen.';
    else if (request.seats < 1) errors.seats = 'Mindestens 1 Sitzplatz.';
    else if (request.seats > 1000) errors.seats = 'Höchstens 1000 Sitzplätze.';
    if (request.doors !== null && request.doors < 1) errors.doors = 'Mindestens 1 Tür.';
    else if (request.doors !== null && request.doors > 20) errors.doors = 'Höchstens 20 Türen.';
    if (request.walkMinutes !== null && request.walkMinutes < 0) {
      errors.walkMinutes = 'Gehzeit darf nicht negativ sein.';
    } else if (request.walkMinutes !== null && request.walkMinutes > 120) {
      errors.walkMinutes = 'Höchstens 120 Minuten.';
    }
    if (request.accessType === null) errors.accessType = 'Zugangsart fehlt.';
    if (request.keyPickupInfo !== null && request.keyPickupInfo.length > 2000) {
      errors.keyPickupInfo = 'Höchstens 2000 Zeichen.';
    }
    if (request.keyboxPin !== null && !/^\d{4}$/.test(request.keyboxPin)) {
      errors.keyboxPin = 'Boxcode muss aus 4 Ziffern bestehen.';
    }
    request.tagIds.forEach((tagId, index) => {
      if (tagId === null) errors[`tagIds[${index}]`] ??= 'Tag-ID fehlt.';
    });
    throwIfInvalid(errors);
    if (request.keyboxPin !== null && request.accessType !== 'KEYBOX') {
      throw invalidField('keyboxPin', 'Ein Boxcode ist nur bei Zugangsart KEYBOX erlaubt.');
    }
    request.openingHours = checkOpeningHoursRules(request.openingHours);
    return request;
  }

  function roomData(request) {
    const wanted = [...new Set(request.tagIds)];
    const missing = wanted.filter((id) => !tagById(id));
    if (missing.length > 0) {
      throw invalidField('tagIds', `Tag existiert nicht: [${missing.join(', ')}]`);
    }
    return {
      floorId: request.floorId,
      name: request.name.trim(),
      seats: request.seats,
      doors: request.doors ?? 1,
      displayType: request.displayType ?? 'NONE',
      hasVentilation: request.hasVentilation,
      hasShading: request.hasShading,
      orientation: request.orientation,
      accessible: request.accessible,
      walkMinutes: request.walkMinutes ?? 0,
      accessType: request.accessType,
      studentBookable: request.studentBookable,
      keyPickupInfo: blankToNull(request.keyPickupInfo),
      // PUT ersetzt alles: ohne Boxcode ist danach keiner mehr hinterlegt
      keyboxPin: request.keyboxPin,
      active: request.active === null || request.active,
      tagIds: wanted,
      openingHours: request.openingHours,
    };
  }

  const roomNameTaken = (name) =>
    new Problem(409, `Auf diesem Stockwerk gibt es bereits einen Raum „${name}“.`);
  const roomTaken = (floorId, name, exceptId = null) =>
    db.rooms.some((room) => room.floorId === floorId && room.name === name && room.id !== exceptId);

  function loadFloorForRoom(floorId) {
    if (!floorById(floorId)) throw invalidField('floorId', 'Stockwerk existiert nicht.');
  }

  function listAdminRooms() {
    const ordered = [...db.rooms].sort((a, b) => {
      const floorA = floorById(a.floorId);
      const floorB = floorById(b.floorId);
      return (
        byName(buildingById(floorA.buildingId).name, buildingById(floorB.buildingId).name) ||
        floorA.level - floorB.level ||
        byName(a.name, b.name)
      );
    });
    return ok(ordered.map((room) => roomResponse(room, { admin: true })));
  }

  function createRoom({ body }) {
    const request = readRoom(body);
    loadFloorForRoom(request.floorId);
    const name = request.name.trim();
    if (roomTaken(request.floorId, name)) throw roomNameTaken(name);
    const data = roomData(request);
    const room = { id: db.nextId.room++, ...data };
    db.rooms.push(room);
    return created(roomResponse(room, { admin: true }));
  }

  function updateRoom({ match, body }) {
    const id = longParam('id', match[1]);
    const request = readRoom(body);
    const room = roomFor(id);
    if (room.floorId !== request.floorId) loadFloorForRoom(request.floorId);
    const name = request.name.trim();
    if (roomTaken(request.floorId, name, id)) throw roomNameTaken(name);
    Object.assign(room, roomData(request));
    return ok(roomResponse(room, { admin: true }));
  }

  function deactivateRoom({ match }) {
    const room = roomFor(longParam('id', match[1]));
    if (hasActiveBookings([room.id], now())) {
      throw new Problem(409, 'Der Raum hat aktive Buchungen und kann nicht gelöscht werden.');
    }
    room.active = false;
    return noContent();
  }

  // ----- Steuerung für Tests (nicht Teil der API) -----

  /**
   * Legt eine Buchung ohne Regelprüfung an, wie ein `INSERT` in die Datenbank: Nur die Constraints
   * der Tabelle gelten (Ende nach Beginn, Check-in-Zeit und -Quelle gemeinsam, keine Überschneidung
   * aktiver Buchungen). Für Zustände, die die API noch nicht herstellen kann (eingecheckt: INT-31).
   */
  function insertBooking({ body }) {
    const room = roomById(readInteger(body.roomId));
    const user = userById(readInteger(body.userId));
    const start = readInstant(body.start);
    const end = readInstant(body.end);
    const status = readEnum(body.status, STATUSES) ?? 'RESERVED';
    const checkedInAt = readInstant(body.checkedInAt);
    const checkinSource = readEnum(body.checkinSource, CHECKIN_SOURCES);
    if (!room || !user || !start || !end || end.date <= start.date) {
      throw new Problem(400, 'roomId, userId, start und end (nach start) sind nötig.');
    }
    if ((checkedInAt === null) !== (checkinSource === null)) {
      throw new Problem(400, 'checkedInAt und checkinSource nur gemeinsam.');
    }
    const booking = {
      id: db.nextId.booking++,
      roomId: room.id,
      userId: user.id,
      start: start.date,
      end: end.date,
      status,
      checkinDeadline: new Date(start.date.getTime() + RULES.checkinWindowMinutes * MS_PER_MINUTE),
      checkedInAt: checkedInAt ? checkedInAt.date : null,
      checkinSource,
      doorPin: room.accessType === 'DIGITAL' ? newDoorPin() : null,
      createdAt: now(),
    };
    if (
      holdsRoom(booking) &&
      db.bookings.some(
        (b) =>
          b.roomId === room.id && holdsRoom(b) && b.start < booking.end && booking.start < b.end,
      )
    ) {
      throw bookingConflict('ROOM_TAKEN', 'Der Raum ist in diesem Zeitraum bereits gebucht.');
    }
    db.bookings.push(booking);
    return created(adminBookingResponse(booking));
  }

  function reset() {
    db = createSeed(now(), RULES.checkinWindowMinutes);
    push.reset();
  }

  // ----- Geräte mit Ereignislog (INT-38) und Türsystem-Simulator (INT-36), eigene Module -----

  const devices = createDevices({
    db: () => db,
    now,
    iso,
    Problem,
    invalid,
    invalidField,
    ok,
    roomById,
    visibleRoom,
    isStudent,
    readBoolean,
    longParam,
    optionalLongParam,
    intParam,
  });

  const door = createDoorSystem({
    devices,
    db: () => db,
    now,
    iso,
    Problem,
    invalid,
    invalidField,
    ok,
    roomById,
    userById,
    readInteger,
    readString,
    optionalLongParam,
    intParam,
  });

  // ----- Alternativvorschläge (INT-25, eigenes Modul) -----

  const alternatives = createAlternatives({
    db: () => db,
    now,
    iso,
    Problem,
    invalidField,
    ok,
    RULES,
    roomById,
    buildingOf,
    floorById,
    hoursFor,
    isActiveRoom,
    isStudent,
    simulatedLocation,
    locationHeader: LOCATION_HEADER,
  });

  // ----- Nutzerverwaltung und eigenes Passwort (INT-14, eigenes Modul) -----

  const userAdmin = createUserAdmin({
    db: () => db,
    now,
    Problem,
    invalid,
    invalidField,
    ok,
    created,
    longParam,
    intParam,
    readString,
    readEnum,
    readBoolean,
    booleanParam,
    issueLogin,
    isActiveAt,
    defaultPassword: password,
  });

  // ----- Routen -----

  // Zugriff wie `SecurityConfig`: public, user (angemeldet), admin, fake (Steuerung, ohne Anmeldung)
  const routes = [
    ...devices.routes,
    ...door.routes,
    ...alternatives.routes,
    ...userAdmin.routes,
    ['GET', /^\/actuator\/health$/, 'public', () => ok({ status: 'UP' })],
    ['POST', /^\/api\/v1\/auth\/login$/, 'public', login],
    ['GET', /^\/api\/v1\/display\/rooms\/([^/]+)$/, 'public', displayRoute],
    ['GET', /^\/api\/v1\/me$/, 'user', ({ user }) => ok(userResponse(user))],
    [
      'GET',
      /^\/api\/v1\/buildings$/,
      'user',
      () =>
        ok(
          db.buildings
            .filter((building) => building.active)
            .sort((a, b) => byName(a.name, b.name))
            .map(buildingResponse),
        ),
    ],
    [
      'GET',
      /^\/api\/v1\/tags$/,
      'user',
      () => ok([...db.tags].sort((a, b) => byName(a.name, b.name)).map(tagResponse)),
    ],
    ['GET', /^\/api\/v1\/rooms$/, 'user', searchRooms],
    [
      'GET',
      /^\/api\/v1\/rooms\/([^/]+)$/,
      'user',
      ({ match, user }) =>
        ok(roomResponse(visibleRoom(longParam('id', match[1]), isStudent(user)), { at: now() })),
    ],
    ['GET', /^\/api\/v1\/rooms\/([^/]+)\/timeline$/, 'user', roomTimelineRoute],
    ['GET', /^\/api\/v1\/buildings\/([^/]+)\/timeline$/, 'user', buildingTimelineRoute],
    ['POST', /^\/api\/v1\/bookings$/, 'user', createBooking],
    ...calendar.routes,
    ['GET', /^\/api\/v1\/bookings\/me$/, 'user', myBookings],
    ['GET', /^\/api\/v1\/bookings\/([^/]+)$/, 'user', myBooking],
    ['DELETE', /^\/api\/v1\/bookings\/([^/]+)$/, 'user', cancelBooking],
    ['POST', /^\/api\/v1\/bookings\/([^/]+)\/checkin$/, 'user', checkInBooking],
    ['POST', /^\/api\/v1\/bookings\/([^/]+)\/checkout$/, 'user', checkoutBooking],
    ['GET', /^\/api\/v1\/admin\/bookings$/, 'admin', adminBookings],
    [
      'GET',
      /^\/api\/v1\/admin\/tags\/([^/]+)$/,
      'admin',
      ({ match }) => ok(tagResponse(tagFor(longParam('id', match[1])))),
    ],
    ['POST', /^\/api\/v1\/admin\/tags$/, 'admin', createTag],
    ['PUT', /^\/api\/v1\/admin\/tags\/([^/]+)$/, 'admin', updateTag],
    ['DELETE', /^\/api\/v1\/admin\/tags\/([^/]+)$/, 'admin', deleteTag],
    [
      'GET',
      /^\/api\/v1\/admin\/buildings$/,
      'admin',
      () => ok([...db.buildings].sort((a, b) => byName(a.name, b.name)).map(buildingResponse)),
    ],
    [
      'GET',
      /^\/api\/v1\/admin\/buildings\/([^/]+)$/,
      'admin',
      ({ match }) => ok(buildingResponse(buildingFor(longParam('id', match[1])))),
    ],
    ['POST', /^\/api\/v1\/admin\/buildings$/, 'admin', createBuilding],
    ['PUT', /^\/api\/v1\/admin\/buildings\/([^/]+)$/, 'admin', updateBuilding],
    ['DELETE', /^\/api\/v1\/admin\/buildings\/([^/]+)$/, 'admin', deactivateBuilding],
    ['GET', /^\/api\/v1\/admin\/floors$/, 'admin', listFloors],
    [
      'GET',
      /^\/api\/v1\/admin\/floors\/([^/]+)$/,
      'admin',
      ({ match }) => ok(floorResponse(floorFor(longParam('id', match[1])))),
    ],
    ['POST', /^\/api\/v1\/admin\/floors$/, 'admin', createFloor],
    ['PUT', /^\/api\/v1\/admin\/floors\/([^/]+)$/, 'admin', updateFloor],
    ['DELETE', /^\/api\/v1\/admin\/floors\/([^/]+)$/, 'admin', deleteFloor],
    ['GET', /^\/api\/v1\/admin\/rooms$/, 'admin', listAdminRooms],
    [
      'GET',
      /^\/api\/v1\/admin\/rooms\/([^/]+)$/,
      'admin',
      ({ match }) => ok(roomResponse(roomFor(longParam('id', match[1])), { admin: true })),
    ],
    ['POST', /^\/api\/v1\/admin\/rooms$/, 'admin', createRoom],
    ['PUT', /^\/api\/v1\/admin\/rooms\/([^/]+)$/, 'admin', updateRoom],
    ['DELETE', /^\/api\/v1\/admin\/rooms\/([^/]+)$/, 'admin', deactivateRoom],
    // Statistik (INT-39/INT-40) in eigener Datei
    ...statsRoutes({
      db: () => db,
      now,
      hoursFor,
      buildingOf,
      ok,
      invalidField,
      typeMismatch,
      dateParam,
      notFound: (detail) => new Problem(404, detail),
    }),
    [
      'POST',
      /^\/__fake\/reset$/,
      'fake',
      () => {
        reset();
        return noContent();
      },
    ],
    ['GET', /^\/__fake\/clock$/, 'fake', () => ok({ now: iso(now()) })],
    ['POST', /^\/__fake\/bookings$/, 'fake', insertBooking],
    ...push.routes,
  ];

  // Handler mit `@RequestBody`; die übrigen lesen keinen Body (etwa Auschecken)
  const withBody = new Set([
    login,
    createBooking,
    ...calendar.withBody,
    createTag,
    updateTag,
    createBuilding,
    updateBuilding,
    createFloor,
    updateFloor,
    createRoom,
    updateRoom,
    insertBooking,
    ...devices.withBody,
    ...door.withBody,
    ...userAdmin.withBody,
    ...push.withBody,
    ...alternatives.withBody,
  ]);

  /** Wer darf auf den Pfad, unabhängig von der Methode (`SecurityConfig`). */
  function accessFor(method, path) {
    if (path.startsWith('/__fake/')) return 'fake';
    if (path === '/actuator/health') return 'public';
    if (method === 'POST' && path === '/api/v1/auth/login') return 'public';
    if (method === 'GET' && /^\/api\/v1\/display\/rooms\/[^/]+$/.test(path)) return 'public';
    if ((method === 'GET' || method === 'HEAD') && path === '/api/v1/bookings/me.ics')
      return 'public';
    if (path.startsWith('/api/v1/admin/')) return 'admin';
    return 'user';
  }

  async function dispatch(req) {
    const url = new URL(req.url, 'http://localhost');
    const path = url.pathname;
    const method = req.method;
    const access = accessFor(method, path);

    // Bearer-Token wie der Resource Server: ein ungültiges Token gibt 401, auch auf öffentlichen Pfaden
    let user = null;
    const header = req.headers.authorization;
    const bearer = header && /^bearer (.+)$/i.exec(header);
    if (bearer && access !== 'fake') {
      user = userFromToken(bearer[1].trim());
      if (!user) throw new Denied(401);
    }
    if ((access === 'user' || access === 'admin') && !user) throw new Denied(401);
    if (access === 'admin' && user.role !== 'ADMIN') throw new Denied(403);

    const candidates = routes.filter(([, pattern]) => pattern.test(path));
    if (candidates.length === 0) throw new Problem(404, `No static resource ${path.slice(1)}.`);
    const route = candidates.find(([routeMethod]) => routeMethod === method);
    if (!route) throw new Problem(405, `Method '${method}' is not supported.`);
    const [, pattern, , handler] = route;
    const body = withBody.has(handler) ? await readJsonBody(req) : null;
    return handler({
      match: pattern.exec(path),
      params: url.searchParams,
      user,
      body,
      headers: req.headers,
    });
  }

  const server = http.createServer((req, res) => {
    const path = new URL(req.url, 'http://localhost').pathname;
    dispatch(req)
      .then((reply) => send(res, reply))
      .catch((error) => {
        if (error instanceof Denied) {
          const headers = error.status === 401 ? { 'WWW-Authenticate': 'Bearer' } : {};
          return send(res, { status: error.status, headers });
        }
        if (error instanceof Problem) return sendProblem(res, path, error);
        console.error('Ersatz-Backend: Fehler bei', req.method, req.url, error);
        return sendProblem(res, path, new Problem(500, 'Fehler im Ersatz-Backend.'));
      });
  });

  return { server, now, reset, setNow };
}

// ---------- Antworten ----------

const ok = (body) => ({ status: 200, body });
const created = (body) => ({ status: 201, body });
const noContent = () => ({ status: 204 });

/** Antwort senden; `raw` (Buffer, etwa die CSV der Statistik) geht unverändert statt als JSON. */
function send(res, { status, body, raw, headers = {} }) {
  const payload = raw ?? (body === undefined ? '' : JSON.stringify(body));
  res.writeHead(status, {
    ...(body === undefined
      ? {}
      : { 'Content-Type': headers['Content-Type'] ?? 'application/json' }),
    ...headers,
  });
  res.end(payload);
}

function sendProblem(res, path, problem) {
  const { title, ...properties } = problem.properties;
  send(res, {
    status: problem.status,
    headers: { 'Content-Type': 'application/problem+json' },
    body: {
      type: 'about:blank',
      title: title ?? REASONS[problem.status] ?? 'Error',
      status: problem.status,
      detail: problem.message,
      instance: path,
      ...properties,
    },
  });
}

/** `@RequestBody`: fehlender oder unlesbarer Body (kein JSON-Objekt) ergibt 400. */
function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.setEncoding('utf8');
    req.on('data', (chunk) => (raw += chunk));
    req.on('error', reject);
    req.on('end', () => {
      try {
        const body = JSON.parse(raw);
        if (body === null || typeof body !== 'object' || Array.isArray(body)) {
          return reject(unreadable());
        }
        resolve(body);
      } catch {
        reject(unreadable());
      }
    });
  });
}

/** `FAKE_API_NOW`: Zeitpunkt mit Zone oder Wiener Wanduhr `JJJJ-MM-TTTHH:MM[:SS]`. */
function parseClockStart(text) {
  if (!text) return null;
  const instant = time.parseInstant(text);
  if (instant) return instant.date;
  const match = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2}(?::\d{2})?)$/.exec(text);
  if (!match) throw new Error(`FAKE_API_NOW ist kein Zeitpunkt: ${text}`);
  return time.atClock(match[1], match[2]);
}

module.exports = { RULES, createFakeApi, parseClockStart };

if (require.main === module) {
  const port = Number(process.env.FAKE_API_PORT ?? 8090);
  const api = createFakeApi({ start: parseClockStart(process.env.FAKE_API_NOW) });
  api.server.on('error', (error) => {
    console.error(`Ersatz-Backend: Port ${port} geht nicht (${error.code ?? error.message}).`);
    process.exit(1);
  });
  api.server.listen(port, '127.0.0.1', () => {
    const clock = process.env.FAKE_API_NOW ? `, Uhr ab ${time.instantJson(api.now())}` : '';
    console.log(`Ersatz-Backend mit Demo-Daten auf http://127.0.0.1:${port}${clock}`);
  });
}
