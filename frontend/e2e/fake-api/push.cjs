'use strict';

/**
 * Benachrichtigungen und Web Push im Ersatz-Backend (INT-34), wie `notification/…` im Backend
 * (INT-33, Josef): öffentlicher VAPID-Schlüssel, Subscriptions pro Gerät, In-App-Liste mit
 * Gelesen-Status. Eigene Datei, damit `server.cjs` nur die Routen einhängt (`createPushRoutes`).
 *
 * Verschickt wird nichts: Es gibt keinen privaten Schlüssel und keinen Push-Dienst. Der Schlüssel
 * unten ist ein gültiger öffentlicher P-256-Punkt ohne privaten Teil, damit `PushManager.subscribe`
 * ihn annimmt. Mit `FAKE_API_PUSH=off` antwortet der Ersatz wie ein Backend ohne VAPID-Schlüssel
 * (`enabled = false`, nur In-App).
 *
 * Erinnerungen und Hinweise entstehen wie beim Erinnerungs-Job und den Ereignissen im Backend, nur
 * ohne Takt: bei jeder Abfrage der Liste (`ReminderService`, `BookingNotificationListener`, Texte
 * wie `NotificationTexts`). Erinnerung vor Beginn und vor Ablauf der Frist, „Buchung freigegeben“
 * (kein Check-in) und „Buchung beendet“ bzw. „Schlüssel zurücklegen“ nach dem regulären Ende. Jede
 * höchstens einmal pro Buchung; Freigabe und Ende nur, wenn sie nach dem Start des Ersatzes liegen,
 * damit der Seed keine Flut alter Nachrichten auslöst. Storno durch die Verwaltung, Wechsel der
 * Zugangsart und Auto-Storno einer Serie (`CANCELLED`, `ACCESS_CHANGED`, `SERIES_CANCELLED`; der Ersatz
 * hat kein Auto-Storno) entstehen hier nicht; Tests legen Einträge über die Steuerung an.
 *
 * Steuerung (nur Tests): `POST /__fake/notifications` legt einen Eintrag an (`userId` oder
 * `email`, `kind`, `title`, `body`, optional `url`, `bookingId`, `createdAt`, `read`),
 * `GET /__fake/push/subscriptions` zeigt die gespeicherten Subscriptions.
 */

const { MS_PER_MINUTE } = require('./time.cjs');

/** Erzeugt für diesen Ersatz, nur der öffentliche Teil (siehe oben). */
const PUBLIC_KEY =
  'BExeKp_1qVxdjppRBQfLhCcpjNmA3bcWkHBx_j91u4li2kgbjaKAJEw7OwhDJLjITKm079EdmImsIHe7kgrDe1k';

/** `booking.reminder-before-start-minutes` und `booking.reminder-before-deadline-minutes` */
const REMINDER_BEFORE_START_MINUTES = 5;
const REMINDER_BEFORE_DEADLINE_MINUTES = 2;
/** `NotificationService.LIST_LIMIT` */
const LIST_LIMIT = 50;

const KINDS = [
  'REMINDER_START',
  'REMINDER_DEADLINE',
  'RELEASED',
  'ENDED',
  'CANCELLED',
  'ACCESS_CHANGED',
  'SERIES_CANCELLED',
];

const clock = new Intl.DateTimeFormat('de-AT', {
  timeZone: 'Europe/Vienna',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});
const hhmm = (date) => clock.format(date);

const isBlank = (value) => typeof value !== 'string' || value.trim() === '';

/**
 * Nur die Push-Dienste der Browser, wie `PushEndpoints` im Backend (Bug INT-98): https auf dem
 * Standardport, ohne Zugangsdaten, Host exakt oder als Unterdomain mit führendem Punkt.
 */
const PUSH_HOSTS = ['fcm.googleapis.com', 'web.push.apple.com'];
const PUSH_HOST_SUFFIXES = ['.push.services.mozilla.com', '.notify.windows.com'];

function isKnownPushService(endpoint) {
  let url;
  try {
    url = new URL(endpoint.trim());
  } catch {
    return false;
  }
  if (url.protocol !== 'https:' || url.username !== '' || url.password !== '') return false;
  if (url.port !== '' && url.port !== '443') return false;
  const host = url.hostname.toLowerCase();
  return PUSH_HOSTS.includes(host) || PUSH_HOST_SUFFIXES.some((suffix) => host.endsWith(suffix));
}

/** Länge nach Base64url-Dekodieren; -1, wenn es keines ist. */
function decodedLength(value) {
  if (!/^[A-Za-z0-9_-]+={0,2}$/.test(value)) return -1;
  return Buffer.from(value, 'base64url').length;
}

/**
 * Routen und Zustand. `now` ist die Uhr des Ersatzes, `db()` sein aktueller Stand (nach
 * `reset` neu), `invalid(errors)` der 400er von `server.cjs`.
 */
function createPushRoutes({ now, db, invalid, Problem }) {
  const enabled = process.env.FAKE_API_PUSH !== 'off';
  let state;

  function reset() {
    state = {
      startedAt: now(),
      subscriptions: [],
      notifications: [],
      // `<buchung>:<art>`, wie die Marker-Spalten an `booking`
      sent: new Set(),
      nextId: 1,
    };
  }
  reset();

  function add({ userId, kind, title, body, url = null, bookingId = null, createdAt = now() }) {
    const notification = {
      id: state.nextId++,
      userId,
      kind,
      title,
      body,
      url,
      bookingId,
      createdAt,
      readAt: null,
    };
    state.notifications.push(notification);
    return notification;
  }

  function roomOf(booking) {
    return db().rooms.find((room) => room.id === booking.roomId);
  }

  /** Erinnerungs-Job und Ereignisse im Kleinen; läuft vor jeder Abfrage der Liste. */
  function catchUp() {
    const at = now();
    const after = (moment) => moment >= state.startedAt;
    const once = (booking, kind, text, moment) => {
      const key = `${booking.id}:${kind}`;
      if (state.sent.has(key)) return;
      state.sent.add(key);
      add({ userId: booking.userId, kind, bookingId: booking.id, createdAt: moment, ...text });
    };
    for (const booking of db().bookings) {
      if (booking.userId == null) continue;
      const room = roomOf(booking);
      if (!room) continue;
      const span = `${hhmm(booking.start)}–${hhmm(booking.end)}`;
      const deadline = booking.checkinDeadline;
      const reserved = booking.status === 'RESERVED';
      const startReminder = new Date(
        booking.start.getTime() - REMINDER_BEFORE_START_MINUTES * MS_PER_MINUTE,
      );
      const deadlineReminder = new Date(
        deadline.getTime() - REMINDER_BEFORE_DEADLINE_MINUTES * MS_PER_MINUTE,
      );
      // Erinnerungen nur, solange sie Sinn ergeben (vor Beginn bzw. vor Ablauf der Frist), auch
      // für Buchungen, die erst kurz vorher angelegt wurden; alte gibt es dadurch nie
      if (reserved && at >= startReminder && at < booking.start) {
        once(
          booking,
          'REMINDER_START',
          {
            title: `Deine Buchung beginnt um ${hhmm(booking.start)}`,
            body: `${room.name}, ${span}. Check-in bis ${hhmm(deadline)}, sonst wird der Raum freigegeben.`,
            url: '/buchungen',
          },
          at,
        );
      }
      if (reserved && at >= booking.start && at >= deadlineReminder && at < deadline) {
        once(
          booking,
          'REMINDER_DEADLINE',
          {
            title: `Check-in nur noch bis ${hhmm(deadline)}`,
            body: `${room.name}, ${span}. Ohne Check-in wird der Raum um ${hhmm(deadline)} freigegeben.`,
            url: '/buchungen?ansicht=aktuell',
          },
          at,
        );
      }
      const noShow =
        (booking.status === 'RESERVED' || booking.status === 'RELEASED') && !booking.checkedInAt;
      if (noShow && deadline <= at && after(deadline)) {
        once(
          booking,
          'RELEASED',
          {
            title: 'Buchung freigegeben',
            body: `Kein Check-in bis ${hhmm(deadline)}: ${room.name} (${span}) ist wieder für alle frei.`,
            url: `/raeume/${room.id}`,
          },
          deadline,
        );
      }
      if (booking.status === 'CHECKED_IN' && booking.end <= at && after(booking.end)) {
        const keybox = room.accessType === 'KEYBOX';
        const pickup = room.keyPickupInfo?.trim();
        once(
          booking,
          'ENDED',
          keybox
            ? {
                title: 'Schlüssel zurücklegen',
                body: `Deine Buchung in ${room.name} ist um ${hhmm(booking.end)} zu Ende. Bitte leg den Schlüssel zurück in die Schlüsselbox.${pickup ? ` ${pickup}` : ''}`,
                url: '/buchungen?ansicht=vergangen',
              }
            : {
                title: 'Buchung beendet',
                body: `${room.name}, ${span}. Der Raum ist wieder frei.`,
                url: '/buchungen?ansicht=vergangen',
              },
          booking.end,
        );
      }
    }
  }

  const response = (n) => ({
    id: n.id,
    kind: n.kind,
    title: n.title,
    body: n.body,
    url: n.url,
    bookingId: n.bookingId,
    createdAt: n.createdAt.toISOString(),
    read: n.readAt !== null,
  });

  function list({ user }) {
    catchUp();
    const own = state.notifications.filter((n) => n.userId === user.id);
    const items = [...own]
      .sort((a, b) => b.createdAt - a.createdAt || b.id - a.id)
      .slice(0, LIST_LIMIT)
      .map(response);
    return {
      status: 200,
      body: { unreadCount: own.filter((n) => n.readAt === null).length, items },
    };
  }

  function markRead({ user }) {
    const at = now();
    for (const n of state.notifications) {
      if (n.userId === user.id && n.readAt === null) n.readAt = at;
    }
    return { status: 204 };
  }

  /** Bean Validation von `PushSubscriptionRequest`, danach die Prüfung von Push-Dienst und Schlüsseln im Service. */
  function subscribe({ body, user }) {
    const errors = {};
    const endpoint = body.endpoint;
    if (isBlank(endpoint)) errors.endpoint = 'darf nicht leer sein';
    else if (endpoint.length > 2048) errors.endpoint = 'Größe muss zwischen 0 und 2048 sein';
    else if (!/^https:\/\/\S+$/.test(endpoint)) errors.endpoint = 'muss eine https-Adresse sein';
    const keys = body.keys;
    if (keys == null || typeof keys !== 'object') {
      errors.keys = 'darf nicht null sein';
    } else {
      if (isBlank(keys.p256dh)) errors['keys.p256dh'] = 'darf nicht leer sein';
      if (isBlank(keys.auth)) errors['keys.auth'] = 'darf nicht leer sein';
    }
    if (Object.keys(errors).length > 0) throw invalid(errors);
    if (!isKnownPushService(endpoint))
      throw invalid({ endpoint: 'ist kein bekannter Push-Dienst' });
    const p256dh = keys.p256dh.trim();
    const auth = keys.auth.trim();
    if (decodedLength(p256dh) !== 65 || Buffer.from(p256dh, 'base64url')[0] !== 0x04) {
      throw invalid({ 'keys.p256dh': 'ist kein öffentlicher P-256-Schlüssel (Base64url)' });
    }
    if (decodedLength(auth) !== 16) {
      throw invalid({ 'keys.auth': 'muss 16 Byte lang sein (Base64url)' });
    }
    const existing = state.subscriptions.find((s) => s.endpoint === endpoint);
    if (existing) Object.assign(existing, { userId: user.id, p256dh, auth });
    else state.subscriptions.push({ userId: user.id, endpoint, p256dh, auth, createdAt: now() });
    return { status: 204 };
  }

  function unsubscribe({ body, user }) {
    if (isBlank(body.endpoint)) throw invalid({ endpoint: 'darf nicht leer sein' });
    state.subscriptions = state.subscriptions.filter(
      (s) => !(s.endpoint === body.endpoint && s.userId === user.id),
    );
    return { status: 204 };
  }

  /** Steuerung: Eintrag anlegen, als hätte ein Job oder Ereignis ihn erzeugt. */
  function insert({ body }) {
    const user = db().users.find(
      (candidate) =>
        candidate.id === body.userId ||
        (typeof body.email === 'string' && candidate.email === body.email.toLowerCase()),
    );
    if (!user) throw new Problem(400, 'userId oder email eines Testnutzers ist nötig.');
    if (!KINDS.includes(body.kind)) throw new Problem(400, `kind muss eines von ${KINDS} sein.`);
    if (isBlank(body.title)) throw new Problem(400, 'title ist nötig.');
    const createdAt = body.createdAt ? new Date(body.createdAt) : now();
    if (Number.isNaN(createdAt.getTime())) throw new Problem(400, 'createdAt ist kein Zeitpunkt.');
    const notification = add({
      userId: user.id,
      kind: body.kind,
      title: body.title,
      body: typeof body.body === 'string' ? body.body : '',
      url: typeof body.url === 'string' ? body.url : null,
      bookingId: Number.isInteger(body.bookingId) ? body.bookingId : null,
      createdAt,
    });
    if (body.read === true) notification.readAt = now();
    return { status: 201, body: response(notification) };
  }

  const routes = [
    [
      'GET',
      /^\/api\/v1\/push\/public-key$/,
      'user',
      () => ({
        status: 200,
        body: enabled
          ? { enabled: true, publicKey: PUBLIC_KEY }
          : { enabled: false, publicKey: null },
      }),
    ],
    ['POST', /^\/api\/v1\/push\/subscriptions$/, 'user', subscribe],
    ['DELETE', /^\/api\/v1\/push\/subscriptions$/, 'user', unsubscribe],
    ['GET', /^\/api\/v1\/notifications$/, 'user', list],
    ['POST', /^\/api\/v1\/notifications\/read$/, 'user', markRead],
    ['POST', /^\/__fake\/notifications$/, 'fake', insert],
    [
      'GET',
      /^\/__fake\/push\/subscriptions$/,
      'fake',
      () => ({
        status: 200,
        body: state.subscriptions.map(({ userId, endpoint }) => ({ userId, endpoint })),
      }),
    ],
  ];

  return { routes, withBody: [subscribe, unsubscribe, insert], reset };
}

module.exports = { PUBLIC_KEY, createPushRoutes };
