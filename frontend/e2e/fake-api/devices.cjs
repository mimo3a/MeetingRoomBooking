'use strict';

/**
 * Geräte im Ersatz-Backend (INT-37, INT-38), als eigenes Modul neben `server.cjs` und `door.cjs`:
 * - `GET /api/v1/rooms/{id}/devices` (`DeviceController`): Soll-Zustand von Tür, Licht und Lüftung
 *   eines sichtbaren Raums (sonst 404, Students nur mit Student-Flag), `pending` für einen noch
 *   nicht bestätigten Befehl, `ventilationOverridable` und `lightOverridable` für die buchende Person
 *   der laufenden eingecheckten Buchung. Räume ohne Zugangsart DIGITAL: `controlled: false`, keine Geräte.
 * - `POST /api/v1/rooms/{id}/devices/ventilation` und `…/light` (INT-101) `{on}`: 400 ohne `on`, 409 ohne Steuerung oder
 *   ohne eingecheckte Buchung, 403 für alle anderen (auch Admins). Gilt bis zum Ende der Nutzung.
 *   Die Antwort kommt wie im Backend vor dem Senden, mit `pending: true`.
 * - `GET /api/v1/admin/devices/events?room=&page=&size=` (`AdminDeviceController`): das
 *   Ereignislog, neueste zuerst, seitenweise. Hier schreibt auch das Türsystem (`door.cjs`) hinein.
 *
 * Wie `DeviceService`: Abgleich mit der Buchungslage (eingecheckt und laufend: alles an, eine
 * Übersteuerung von Licht oder Lüftung bleibt; sonst Tür und Licht aus, die Lüftung nach
 * `devices.ventilation-follow-up-minutes`), dann Senden. Die Simulation bestätigt jeden Befehl
 * sofort und schreibt ihn ins Log. Einen Abgleich-Job im Takt hat der Ersatz nicht: abgeglichen
 * wird bei jeder Anfrage an Geräte oder Log und nach einem Check-in an der Tür. Ein Check-in in der
 * App, Auschecken und Storno erscheinen deshalb erst mit der nächsten solchen Anfrage im Log.
 */

const MS_PER_MINUTE = 60_000;
const MAX_PAGE_SIZE = 100;
/** `devices.ventilation-follow-up-minutes` */
const VENTILATION_FOLLOW_UP_MINUTES = 10;
const DEVICES = ['DOOR', 'LIGHT', 'VENTILATION'];

/** `DeviceService.action` */
const action = (device, on) => (device === 'DOOR' ? (on ? 'UNLOCK' : 'LOCK') : on ? 'ON' : 'OFF');

/**
 * Baut die Routen. `ctx` kommt aus `createFakeApi`: Zugriff auf den aktuellen Stand (`db()`, nach
 * `reset` ein neuer), Uhr, Fehler, Antworten und Lesen wie dort.
 */
function createDevices(ctx) {
  const { db, now, iso, Problem, invalid, invalidField, ok, roomById, visibleRoom, isStudent } =
    ctx;
  const { readBoolean, longParam, optionalLongParam, intParam } = ctx;

  /** Zustand und Log am aktuellen Stand; ein frischer Stand (`reset`) beginnt leer. */
  function store() {
    const state = db();
    state.deviceEvents ??= [];
    state.nextId.deviceEvent ??= 1;
    // `room_device_state`: je Raum und Gerät; dazu die Buchung, für die der Raum zuletzt lief
    state.deviceStates ??= {};
    state.deviceUse ??= {};
    return state;
  }

  /** Eintrag im Ereignislog (auch für das Türsystem). */
  function record(roomId, device, act, actor) {
    const state = store();
    state.deviceEvents.push({
      id: state.nextId.deviceEvent++,
      roomId,
      device,
      action: act,
      actor,
      at: new Date(now().getTime()),
    });
  }

  const isDigital = (roomId) => roomById(roomId)?.accessType === 'DIGITAL';

  /** Laufende eingecheckte Buchung des Raums (`DeviceBookingQueries.IN_USE`). */
  function running(roomId, at) {
    return store().bookings.find(
      (b) => b.roomId === roomId && b.status === 'CHECKED_IN' && b.start <= at && b.end > at,
    );
  }

  /** Zeilen aller drei Geräte des Raums; fehlende mit Soll-Zustand AUS (`DeviceService.load`). */
  function rowsOf(roomId) {
    const states = store().deviceStates;
    states[roomId] ??= {};
    for (const device of DEVICES) {
      states[roomId][device] ??= {
        desired: false,
        desiredBy: 'SYSTEM',
        confirmed: null,
        reported: null,
        offAt: null,
      };
    }
    return states[roomId];
  }

  function want(row, on, by) {
    row.desired = on;
    row.desiredBy = by;
    row.offAt = null;
  }

  /** Sendet, was noch nicht bestätigt ist; die Simulation bestätigt sofort. */
  function send(roomId) {
    const rows = store().deviceStates[roomId];
    if (!rows) return;
    for (const device of DEVICES) {
      const row = rows[device];
      if (!row || row.confirmed === row.desired) continue;
      row.confirmed = row.desired;
      // Wie `SimulatedDeviceAdapter.readState`: die Simulation meldet den gesendeten Wert
      row.reported = row.desired;
      record(roomId, device, action(device, row.desired), row.desiredBy);
    }
  }

  /** `DeviceService.reconcile` (mit `startUse` für eine neu laufende Buchung), dann senden. */
  function reconcile(roomId) {
    const state = store();
    const at = now();
    const booking = isDigital(roomId) ? running(roomId, at) : undefined;
    if (booking) {
      const rows = rowsOf(roomId);
      const fresh = state.deviceUse[roomId] !== booking.id;
      state.deviceUse[roomId] = booking.id;
      for (const device of DEVICES) {
        const row = rows[device];
        const userChoice = device !== 'DOOR' && row.desiredBy === 'USER' && !fresh;
        if (!userChoice && (fresh || !row.desired || row.offAt)) want(row, true, 'SYSTEM');
      }
    } else if (state.deviceStates[roomId]) {
      delete state.deviceUse[roomId];
      const rows = rowsOf(roomId);
      for (const device of DEVICES) {
        const row = rows[device];
        if (device !== 'VENTILATION') {
          if (row.desired || row.desiredBy === 'USER') want(row, false, 'SYSTEM');
        } else if (row.offAt) {
          if (at >= row.offAt) want(row, false, 'SYSTEM');
        } else if (row.desired) {
          row.offAt = new Date(at.getTime() + VENTILATION_FOLLOW_UP_MINUTES * MS_PER_MINUTE);
          row.desiredBy = 'SYSTEM';
        } else if (row.desiredBy === 'USER') {
          want(row, false, 'SYSTEM');
        }
      }
    }
    send(roomId);
  }

  /** Alle DIGITAL-Räume und alle mit Geräte-Zeilen (Abgleich-Job). */
  function reconcileAll() {
    const state = store();
    const ids = new Set([
      ...state.rooms.filter((room) => room.accessType === 'DIGITAL').map((room) => room.id),
      ...Object.keys(state.deviceStates).map(Number),
    ]);
    for (const id of ids) reconcile(id);
  }

  /** `DeviceService.toResponse` */
  function devicesResponse(room, user) {
    const controlled = room.accessType === 'DIGITAL';
    const rows = store().deviceStates[room.id];
    const booking = controlled ? running(room.id, now()) : undefined;
    const overridable = Boolean(booking && booking.userId === user.id);
    return {
      roomId: room.id,
      controlled,
      ventilationOverridable: overridable,
      lightOverridable: overridable,
      devices: controlled
        ? DEVICES.map((device) => {
            const row = rows?.[device];
            return {
              device,
              on: row ? row.desired : false,
              changedBy: row ? row.desiredBy : 'SYSTEM',
              pending: row ? row.confirmed !== row.desired : false,
              reported: row?.reported ?? null,
              offAt: row?.offAt ? iso(row.offAt) : null,
            };
          })
        : [],
    };
  }

  function state({ match, user }) {
    const room = visibleRoom(longParam('id', match[1]), isStudent(user));
    reconcile(room.id);
    return ok(devicesResponse(room, user));
  }

  /** `DeviceService.override`: Lüftung (INT-38) oder Licht (INT-101) von Hand. */
  function switchDevice(device, { match, user, body }) {
    const subject = device === 'LIGHT' ? 'das Licht' : 'die Lüftung';
    const on = readBoolean(body.on);
    if (on === null) throw invalid({ on: 'on fehlt.' });
    const room = visibleRoom(longParam('id', match[1]), isStudent(user));
    if (room.accessType !== 'DIGITAL') {
      throw new Problem(409, 'Dieser Raum hat keine Gerätesteuerung.');
    }
    reconcile(room.id);
    const booking = running(room.id, now());
    if (!booking || booking.userId === null) {
      throw new Problem(
        409,
        `${subject[0].toUpperCase()}${subject.slice(1)} lässt sich nur während einer eingecheckten Buchung steuern.`,
      );
    }
    if (booking.userId !== user.id) {
      throw new Problem(403, `Nur die eingecheckte buchende Person kann ${subject} steuern.`);
    }
    want(rowsOf(room.id)[device], on, 'USER');
    // Antwort vor dem Senden wie im Backend: der Befehl ist noch unterwegs
    const answer = devicesResponse(room, user);
    send(room.id);
    return ok(answer);
  }

  const ventilation = (request) => switchDevice('VENTILATION', request);
  const light = (request) => switchDevice('LIGHT', request);

  /** `DeviceService.events`: neueste zuerst (Zeitpunkt, dann ID), Seiten wie im Backend. */
  function events({ params }) {
    const room = optionalLongParam(params, 'room');
    const page = intParam(params, 'page', 0);
    const size = intParam(params, 'size', 20);
    if (page < 0) throw invalidField('page', 'page darf nicht negativ sein.');
    if (size < 1 || size > MAX_PAGE_SIZE) {
      throw invalidField('size', `size muss zwischen 1 und ${MAX_PAGE_SIZE} liegen.`);
    }
    reconcileAll();
    const hits = store()
      .deviceEvents.filter((event) => room === null || event.roomId === room)
      .sort((a, b) => b.at - a.at || b.id - a.id);
    return ok({
      content: hits.slice(page * size, page * size + size).map((event) => ({
        id: event.id,
        roomId: event.roomId,
        roomName: roomById(event.roomId).name,
        device: event.device,
        action: event.action,
        actor: event.actor,
        at: iso(event.at),
      })),
      page,
      size,
      totalElements: hits.length,
      totalPages: Math.ceil(hits.length / size),
    });
  }

  return {
    routes: [
      ['GET', /^\/api\/v1\/rooms\/([^/]+)\/devices$/, 'user', state],
      ['POST', /^\/api\/v1\/rooms\/([^/]+)\/devices\/ventilation$/, 'user', ventilation],
      ['POST', /^\/api\/v1\/rooms\/([^/]+)\/devices\/light$/, 'user', light],
      ['GET', /^\/api\/v1\/admin\/devices\/events$/, 'admin', events],
    ],
    withBody: [ventilation, light],
    record,
    reconcile,
  };
}

module.exports = { createDevices };
