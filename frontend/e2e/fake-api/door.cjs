'use strict';

/**
 * Türsystem-Simulator im Ersatz-Backend (INT-36), als eigenes Modul neben `server.cjs`:
 * - `POST /api/v1/admin/simulator/door-entry` `{roomId, pin}` mit den Regeln aus
 *   `SimulatedDoorSystem` und `DoorSimulatorService`: gültiger PIN einer Buchung des Raums im
 *   Check-in-Fenster [Beginn, Frist) → Check-in mit Quelle DOOR_SYSTEM; schon eingecheckt → die
 *   Tür öffnet erneut; sonst Problem Details mit `code` („PIN ungültig“, „zu früh“, „Frist
 *   abgelaufen“ auch nach der Freigabe, solange der Zeitraum läuft, kein Türsystem, Raum
 *   unbekannt). Jede Eingabe an einer Tür steht im Log.
 * - „PIN übergeben“ im Log bei neuen Buchungen in einem DIGITAL-Raum.
 *
 * Das Ereignislog (`GET /api/v1/admin/devices/events`) und die Geräte, die nach einem Check-in an
 * der Tür angehen, gehören dem Geräte-Modul `devices.cjs` (INT-38); dieses Modul schreibt nur
 * hinein.
 *
 * Gültig ist ein PIN wie im Backend (`door_pin_valid`): Buchung RESERVED oder CHECKED_IN, noch
 * nicht zu Ende. `devices.door-simulator.enabled` ist hier immer an.
 */

const time = require('./time.cjs');

const pad = (n) => String(n).padStart(2, '0');

/** „10:05“ in Wiener Zeit. */
function clock(date) {
  const seconds = time.secondsOfDay(date);
  return `${pad(Math.floor(seconds / 3600))}:${pad(Math.floor((seconds % 3600) / 60))}`;
}

/** „um 10:00“ am selben Tag, sonst „am 03.11. um 10:00“ (`DoorSimulatorService.when`). */
function when(date, now) {
  const day = time.dayOf(date);
  if (day === time.dayOf(now)) return `um ${clock(date)}`;
  const [, month, dayOfMonth] = day.split('-');
  return `am ${dayOfMonth}.${month}. um ${clock(date)}`;
}

/**
 * Baut die Routen. `ctx` kommt aus `createFakeApi`: Zugriff auf den aktuellen Stand (`db()`, nach
 * `reset` ein neuer), Uhr, Fehler und Antworten wie dort.
 */
function createDoorSystem(ctx) {
  const { db, now, iso, Problem, invalid, ok, roomById, userById, devices } = ctx;
  const { readInteger, readString } = ctx;
  const record = devices.record;

  /** Nach `POST /bookings`: PIN ans (simulierte) Türsystem (`DoorPinListener`, INT-35). */
  function provisioned(booking) {
    if (booking.doorPin) record(booking.roomId, 'DOOR', 'PIN_PROVISIONED', 'SYSTEM');
  }

  const rejected = (status, code, title, detail) => new Problem(status, detail, { title, code });

  function doorEntry({ body }) {
    const roomId = readInteger(body.roomId);
    const pin = readString(body.pin);
    const errors = {};
    if (roomId === null) errors.roomId = 'Raum fehlt.';
    if (pin === null) errors.pin = 'PIN fehlt.';
    else if (!/^\d{1,12}$/.test(pin)) errors.pin = 'Der PIN besteht nur aus Ziffern.';
    if (Object.keys(errors).length > 0) throw invalid(errors);

    const room = roomById(roomId);
    if (!room) {
      throw rejected(
        404,
        'ROOM_NOT_FOUND',
        'Raum nicht gefunden',
        `Raum ${roomId} existiert nicht.`,
      );
    }
    if (room.accessType !== 'DIGITAL') {
      throw rejected(
        409,
        'NO_DOOR_SYSTEM',
        'Kein Türsystem',
        `Raum ${room.name} hat kein Türsystem. Den Simulator gibt es nur für Räume mit PIN an der Tür.`,
      );
    }

    const at = now();
    // Nach Beginn sortiert: die laufende Buchung vor späteren mit demselben PIN
    const match = db()
      .bookings.filter(
        (b) =>
          b.roomId === room.id &&
          b.doorPin &&
          (b.status === 'RESERVED' || b.status === 'CHECKED_IN') &&
          b.end > at,
      )
      .sort((a, b) => a.start - b.start)
      .find((b) => b.doorPin === pin.trim());

    const reject = (status, code, title, detail) => {
      record(room.id, 'DOOR', 'PIN_REJECTED', 'USER');
      return rejected(status, code, title, detail);
    };
    if (!match) {
      // Schon freigegeben (No-Show), der Zeitraum läuft noch: wie beim Check-in in der App 410
      const released = db().bookings.find(
        (b) =>
          b.roomId === room.id &&
          b.status === 'RELEASED' &&
          b.start <= at &&
          b.end > at &&
          b.doorPin === pin.trim(),
      );
      if (released) {
        throw reject(
          410,
          'CHECKIN_EXPIRED',
          'Frist abgelaufen',
          `Frist abgelaufen: Einchecken ging nur bis ${clock(released.checkinDeadline)}, der Raum wurde freigegeben.`,
        );
      }
      throw reject(
        422,
        'PIN_INVALID',
        'PIN ungültig',
        'PIN ungültig: Er gehört zu keiner laufenden oder kommenden Buchung in diesem Raum.',
      );
    }
    if (at < match.start) {
      throw reject(
        409,
        'CHECKIN_NOT_OPEN',
        'Zu früh',
        `Zu früh: Der PIN gilt erst ab Beginn der Buchung ${when(match.start, at)}.`,
      );
    }
    let result = 'OPENED';
    if (match.status === 'RESERVED') {
      if (at >= match.checkinDeadline) {
        throw reject(
          410,
          'CHECKIN_EXPIRED',
          'Frist abgelaufen',
          `Frist abgelaufen: Einchecken ging nur bis ${clock(match.checkinDeadline)}, der Raum wird freigegeben.`,
        );
      }
      // `CheckInService.checkIn(id, DOOR_SYSTEM)`: Zeitpunkt auf Sekunden gekürzt
      match.status = 'CHECKED_IN';
      match.checkedInAt = new Date(Math.floor(at.getTime() / 1000) * 1000);
      match.checkinSource = 'DOOR_SYSTEM';
      result = 'CHECKED_IN';
    }
    record(room.id, 'DOOR', 'PIN_ACCEPTED', 'USER');
    // Nach dem Check-in schaltet die Geräte-Steuerung alles an (`DeviceBookingListener`, INT-37)
    if (result === 'CHECKED_IN') devices.reconcile(room.id);
    const user = match.userId === null ? null : userById(match.userId);
    return ok({
      result,
      roomId: room.id,
      roomName: room.name,
      bookingId: match.id,
      userName: user ? user.name : null,
      start: iso(match.start),
      end: iso(match.end),
      checkedInAt: iso(match.checkedInAt),
      checkinSource: match.checkinSource,
    });
  }

  return {
    routes: [['POST', /^\/api\/v1\/admin\/simulator\/door-entry$/, 'admin', doorEntry]],
    withBody: [doorEntry],
    provisioned,
  };
}

module.exports = { createDoorSystem };
