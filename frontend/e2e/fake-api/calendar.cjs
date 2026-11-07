'use strict';

/**
 * Kalenderexport im Ersatz-Backend (INT-41), als eigenes Modul neben `server.cjs`, nach
 * `CalendarController`, `BookingCalendar`, `CalendarFeedService` und `IcsWriter`:
 * - `GET /api/v1/bookings/{id}.ics`: eine Buchung als iCalendar-Datei, für die buchende Person und
 *   Admins (andere 403, unbekannt 404), `Content-Disposition: attachment`.
 * - `GET` und `HEAD /api/v1/bookings/me.ics?token=…`: das Abo aller eigenen Buchungen ohne
 *   Anmeldung (in `accessFor` öffentlich); gültig ist nur der zuletzt erstellte Schlüssel eines aktiven Kontos,
 *   sonst 404, ohne `token` 400. Enthält Buchungen, die vor höchstens 30 Tagen geendet haben oder
 *   noch kommen (`calendar.feed-past-days`), stornierte und freigegebene mit STATUS:CANCELLED.
 * - `GET`, `POST`, `DELETE /api/v1/me/calendar-feed`: Stand, Link erstellen bzw. ersetzen (201 mit
 *   `url`, nur dieses eine Mal), Abo beenden (204).
 *
 * Gespeichert wird wie im Backend nur der SHA-256-Hash des Schlüssels, im Stand (`db()`, nach
 * `reset` leer). Die Adresse der App (`calendar.app-url`) ist wie im Backend ein fester Wert:
 * FAKE_API_APP_URL, sonst `http://localhost:5173`. `launch.cjs` setzt sie auf die Adresse von
 * Vite (`dev:fake` und `e2e:fake`). Nie aus den Kopfzeilen der Anfrage: Eine Kalender-App schickt
 * weder `Origin` noch `Referer`, und der Vite-Proxy schreibt `Host` auf den Ersatz um; die Links
 * in den Terminen zeigten sonst auf den Ersatz selbst. Die UID hängt wie im Backend an keiner
 * Adresse (`buchung-42@raumbuchung.mci.edu`). Die Texte der Termine stehen wortgleich wie in
 * `BookingCalendar`.
 */

const { createHash, randomBytes } = require('node:crypto');
const time = require('./time.cjs');

const CRLF = '\r\n';
const MAX_OCTETS = 75;
const TZID = 'Europe/Vienna';
const PRODID = '-//MCI Raumbuchung//Buchungen//DE';
const FEED_PAST_DAYS = 30;
const FEED_NAME = 'MCI Raumbuchung';
const FEED_DESCRIPTION = 'Deine Buchungen in der MCI Raumbuchung';
const REFRESH = 'PT1H';
const WHERE_IN_APP = 'in der App unter „Meine Buchungen“';
const NOT_IN_CALENDAR = 'er steht aus Sicherheitsgründen nicht im Kalender.';
const TOKEN = /^[A-Za-z0-9_-]{43}$/;
/** `BookingCalendar.UID_DOMAIN` */
const UID_DOMAIN = 'raumbuchung.mci.edu';
/** Standard von `calendar.app-url` (`application.yml`). */
const DEFAULT_APP_URL = 'http://localhost:5173';
/** Umlaute und ß wie in `BookingCalendar.filename`. */
const GERMAN = { ä: 'ae', ö: 'oe', ü: 'ue', Ä: 'Ae', Ö: 'Oe', Ü: 'Ue', ß: 'ss', ẞ: 'SS' };

/** `IcsWriter.VTIMEZONE`: Wien mit den Regeln der EU seit 1996. */
const VTIMEZONE = [
  'BEGIN:VTIMEZONE',
  `TZID:${TZID}`,
  `X-LIC-LOCATION:${TZID}`,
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

const pad = (n) => String(n).padStart(2, '0');

// ---------- iCalendar schreiben (`IcsWriter`) ----------

/** Faltet nach 75 Oktetten (UTF-8), Folgezeile mit Leerzeichen, nie mitten in einem Zeichen. */
function fold(content) {
  const line = content.replace(/[\r\n]/g, '');
  let out = '';
  let octets = 0;
  for (const char of line) {
    const length = Buffer.byteLength(char, 'utf8');
    if (octets + length > MAX_OCTETS) {
      out += `${CRLF} `;
      octets = 1;
    }
    out += char;
    octets += length;
  }
  return out + CRLF;
}

/** Schützt TEXT: `\\`, `\;`, `\,`, `\n`; CR und Steuerzeichen außer Tab fallen weg. */
function text(value) {
  let out = '';
  for (const char of value.replace(/\r\n?/g, '\n')) {
    const code = char.charCodeAt(0);
    if (char === '\n') out += '\\n';
    else if (char === '\\' || char === ';' || char === ',') out += `\\${char}`;
    else if (code === 9 || (code >= 0x20 && code !== 0x7f)) out += char;
  }
  return out;
}

/** Wiener Ortszeit `JJJJMMTTTHHMMSS`. */
function vienna(date) {
  const day = time.dayOf(date).replace(/-/g, '');
  const seconds = Math.floor(time.secondsOfDay(date));
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  return `${day}T${pad(h)}${pad(m)}${pad(seconds % 60)}`;
}

/** UTC `JJJJMMTTTHHMMSSZ`. */
function utc(date) {
  return date
    .toISOString()
    .replace(/\.\d{3}Z$/, 'Z')
    .replace(/[-:]/g, '');
}

/** Zweite der beiden gleichen Stunden im Oktober: eine Stunde früher zeigte die Uhr dasselbe. */
function secondOccurrence(date) {
  return vienna(new Date(date.getTime() - 3_600_000)) === vienna(date);
}

/** `HH:mm` in Wien. */
function clock(date) {
  return vienna(date).slice(9, 11) + ':' + vienna(date).slice(11, 13);
}

function writeCalendar({ name, stamp }, events) {
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', `PRODID:${PRODID}`, 'CALSCALE:GREGORIAN'];
  lines.push('METHOD:PUBLISH');
  if (name) {
    lines.push(`NAME:${text(name)}`, `X-WR-CALNAME:${text(name)}`);
    lines.push(`X-WR-CALDESC:${text(FEED_DESCRIPTION)}`, `X-WR-TIMEZONE:${TZID}`);
    lines.push(`REFRESH-INTERVAL;VALUE=DURATION:${REFRESH}`, `X-PUBLISHED-TTL:${REFRESH}`);
  }
  lines.push(...VTIMEZONE);
  for (const event of events) {
    lines.push('BEGIN:VEVENT', `UID:${text(event.uid)}`, `DTSTAMP:${utc(stamp)}`);
    if (event.created) lines.push(`CREATED:${utc(event.created)}`);
    if (secondOccurrence(event.start) || secondOccurrence(event.end)) {
      lines.push(`DTSTART:${utc(event.start)}`, `DTEND:${utc(event.end)}`);
    } else {
      lines.push(`DTSTART;TZID=${TZID}:${vienna(event.start)}`);
      lines.push(`DTEND;TZID=${TZID}:${vienna(event.end)}`);
    }
    lines.push(`SEQUENCE:${event.sequence}`);
    lines.push(`STATUS:${event.cancelled ? 'CANCELLED' : 'CONFIRMED'}`);
    lines.push(`TRANSP:${event.cancelled ? 'TRANSPARENT' : 'OPAQUE'}`);
    lines.push(`SUMMARY:${text(event.summary)}`);
    if (event.location) lines.push(`LOCATION:${text(event.location)}`);
    if (event.description) lines.push(`DESCRIPTION:${text(event.description)}`);
    if (event.url) lines.push(`URL:${event.url}`);
    lines.push('END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  return lines.map(fold).join('');
}

// ---------- Buchung als Termin (`BookingCalendar`) ----------

const joined = (...values) =>
  values
    .filter((value) => value != null && String(value).trim() !== '')
    .map((value) => String(value).trim())
    .join(', ');

/** Wie `BookingCalendar.Phase`: eine Reservierung nach der Frist ist freigegeben. */
function phaseOf(booking, now) {
  if (booking.status === 'RESERVED') return booking.checkinDeadline > now ? 'ACTIVE' : 'RELEASED';
  if (booking.status === 'CHECKED_IN') return booking.end > now ? 'ACTIVE' : 'COMPLETED';
  return booking.status;
}

function sentence(value) {
  const stripped = value.trim();
  return /[.!?]$/.test(stripped) ? stripped : `${stripped}.`;
}

function accessText(room) {
  if (room.accessType === 'DIGITAL') {
    return `Zutritt: Tür mit PIN. Den PIN siehst du ${WHERE_IN_APP}, ${NOT_IN_CALENDAR}`;
  }
  if (room.accessType === 'KEYBOX') {
    const pickup = room.keyPickupInfo?.trim() ? ` ${sentence(room.keyPickupInfo)}` : '';
    return (
      `Zutritt: Schlüssel aus der Schlüsselbox.${pickup} Den Code der Box siehst du ` +
      `${WHERE_IN_APP}, ${NOT_IN_CALENDAR} Leg den Schlüssel am Ende zurück in die Box.`
    );
  }
  return 'Zutritt: Der Raum ist offen zugänglich.';
}

function checkInText(booking, room) {
  if (booking.status === 'CHECKED_IN') {
    return booking.checkedInAt
      ? `Check-in: erledigt um ${clock(booking.checkedInAt)}.`
      : 'Check-in: erledigt.';
  }
  const deadline = clock(booking.checkinDeadline);
  const where =
    room.accessType === 'DIGITAL' ? `mit dem PIN an der Tür oder ${WHERE_IN_APP}` : WHERE_IN_APP;
  return (
    `Check-in: von ${clock(booking.start)} bis ${deadline} ${where}. ` +
    `Ohne Check-in wird der Raum um ${deadline} wieder frei.`
  );
}

/**
 * Baut die Routen. `ctx` kommt aus `createFakeApi`: Stand (`db()`), Uhr, Fehler und Antworten wie
 * dort, `roomById`, `floorById`, `buildingById`, `userById`, `longParam`.
 */
function createCalendar(ctx) {
  const { db, now, Problem, missingParam, ok, created, noContent } = ctx;
  const { roomById, floorById, buildingById, userById, longParam } = ctx;

  function feeds() {
    const state = db();
    state.calendarFeeds ??= [];
    return state.calendarFeeds;
  }

  const hash = (token) => createHash('sha256').update(token, 'ascii').digest('hex');

  /** `calendar.app-url`, siehe Kopf der Datei. */
  function appUrl() {
    return (process.env.FAKE_API_APP_URL || DEFAULT_APP_URL).replace(/\/$/, '');
  }

  function event(booking, at, base) {
    const phase = phaseOf(booking, at);
    const room = roomById(booking.roomId);
    const floor = floorById(room.floorId);
    const building = buildingById(floor.buildingId);
    const summary =
      phase === 'CANCELLED'
        ? `Storniert: Raumbuchung ${room.name}`
        : phase === 'RELEASED'
          ? `Freigegeben: Raumbuchung ${room.name}`
          : `Raumbuchung ${room.name}`;
    const app = `${base}/buchungen`;
    const lines = [];
    if (phase === 'CANCELLED') {
      lines.push('Diese Buchung ist storniert. Der Raum ist wieder für andere frei.');
    } else if (phase === 'RELEASED') {
      lines.push(
        `Diese Buchung wurde freigegeben, weil bis ${clock(booking.checkinDeadline)} niemand eingecheckt hat.`,
      );
    } else if (phase === 'COMPLETED') {
      lines.push('Diese Buchung ist beendet.');
    }
    const walk = room.walkMinutes > 0 ? ` (${room.walkMinutes} Min Gehzeit vom Haupteingang)` : '';
    lines.push(`Raum: ${joined(room.name, floor.name, building.name)}${walk}`);
    if (phase === 'ACTIVE') lines.push(accessText(room), checkInText(booking, room));
    lines.push(`Zutritt, Check-in und Stornieren in der App: ${app}`);
    return {
      uid: `buchung-${booking.id}@${UID_DOMAIN}`,
      sequence: phase === 'ACTIVE' ? 0 : 1,
      cancelled: phase === 'CANCELLED' || phase === 'RELEASED',
      start: booking.start,
      end: booking.end,
      created: booking.createdAt ?? null,
      summary,
      location: joined(room.name, floor.name, building.name, building.address),
      description: lines.join('\n'),
      url: app,
    };
  }

  /** `BookingCalendar.filename` */
  function filename(booking) {
    let room = roomById(booking.roomId)
      .name.normalize('NFC')
      .replace(/[äöüÄÖÜßẞ]/g, (char) => GERMAN[char])
      .normalize('NFD')
      .replace(/\p{M}/gu, '')
      .replace(/[^A-Za-z0-9.-]+/g, '-')
      .replace(/^-+|-+$/g, '');
    if (room.length > 40) room = room.slice(0, 40).replace(/-+$/, '');
    return `raumbuchung-${time.dayOf(booking.start)}${room ? `-${room}` : ''}.ics`;
  }

  function calendarFile(content, disposition) {
    return {
      status: 200,
      raw: content,
      headers: {
        'Content-Type': 'text/calendar;charset=UTF-8',
        'Content-Disposition': disposition,
        'Cache-Control': 'no-store, private',
      },
    };
  }

  /** `GET /bookings/{id}.ics` */
  function single({ match, user }) {
    const id = longParam('id', match[1]);
    const booking = db().bookings.find((candidate) => candidate.id === id);
    if (!booking) throw new Problem(404, `Buchung ${id} existiert nicht.`);
    if (booking.userId !== user.id && user.role !== 'ADMIN') {
      throw new Problem(
        403,
        'Nur die buchende Person und Admins können diese Buchung exportieren.',
      );
    }
    const at = now();
    const content = writeCalendar({ name: null, stamp: at }, [event(booking, at, appUrl())]);
    return calendarFile(content, `attachment; filename="${filename(booking)}"`);
  }

  /** `GET` und `HEAD /bookings/me.ics?token=…` (HEAD: Node schickt den Inhalt nicht mit) */
  function feed({ params }) {
    const token = params.get('token');
    if (token === null) throw missingParam('token');
    const entry =
      TOKEN.test(token) && feeds().find((candidate) => candidate.tokenHash === hash(token));
    const owner = entry && userById(entry.userId);
    if (!entry || !owner || !owner.active) {
      throw new Problem(
        404,
        'Dieser Kalender-Link gilt nicht mehr. Erstell in der App unter „Meine Buchungen“ einen neuen.',
      );
    }
    const at = now();
    entry.lastUsedAt = at;
    const from = new Date(at.getTime() - FEED_PAST_DAYS * time.MS_PER_DAY);
    const base = appUrl();
    const events = db()
      .bookings.filter((b) => b.userId === owner.id && b.end > from)
      .sort((a, b) => a.start - b.start || a.id - b.id)
      .map((b) => event(b, at, base));
    const content = writeCalendar({ name: FEED_NAME, stamp: at }, events);
    return calendarFile(content, 'inline; filename="raumbuchung.ics"');
  }

  const iso = (date) => (date ? time.instantJson(date) : null);

  /** `GET /me/calendar-feed` */
  function status({ user }) {
    const entry = feeds().find((candidate) => candidate.userId === user.id);
    return ok({
      active: Boolean(entry),
      createdAt: iso(entry?.createdAt),
      lastUsedAt: iso(entry?.lastUsedAt),
    });
  }

  /** `POST /me/calendar-feed`: neuer Link, der alte gilt sofort nicht mehr. */
  function create({ user }) {
    if (!user.active) throw new Problem(401, 'Konto nicht gefunden.');
    const token = randomBytes(32).toString('base64url');
    const at = now();
    const list = feeds();
    const entry = list.find((candidate) => candidate.userId === user.id);
    if (entry) {
      Object.assign(entry, { tokenHash: hash(token), createdAt: at, lastUsedAt: null });
    } else {
      list.push({ userId: user.id, tokenHash: hash(token), createdAt: at, lastUsedAt: null });
    }
    return created({
      url: `${appUrl()}/api/v1/bookings/me.ics?token=${token}`,
      createdAt: iso(at),
    });
  }

  /** `DELETE /me/calendar-feed` */
  function revoke({ user }) {
    const state = db();
    state.calendarFeeds = feeds().filter((candidate) => candidate.userId !== user.id);
    return noContent();
  }

  return {
    // Vor `GET /bookings/{id}`, sonst nähme der die Datei als Buchungs-ID
    routes: [
      ['GET', /^\/api\/v1\/bookings\/(\d+)\.ics$/, 'user', single],
      ['GET', /^\/api\/v1\/bookings\/me\.ics$/, 'public', feed],
      ['HEAD', /^\/api\/v1\/bookings\/me\.ics$/, 'public', feed],
      ['GET', /^\/api\/v1\/me\/calendar-feed$/, 'user', status],
      ['POST', /^\/api\/v1\/me\/calendar-feed$/, 'user', create],
      ['DELETE', /^\/api\/v1\/me\/calendar-feed$/, 'user', revoke],
    ],
    // Kein Handler liest bisher einen Body; server.cjs nimmt die Liste trotzdem auf
    // (`...calendar.withBody` wie `...door.withBody` in INT-36), ein späterer bekommt ihn dann
    withBody: [],
  };
}

module.exports = { createCalendar, fold, text, vienna, writeCalendar, UID_DOMAIN, DEFAULT_APP_URL };
