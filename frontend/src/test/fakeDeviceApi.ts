import type { Device, DeviceActor, DeviceEvent, DeviceState, RoomDevices } from '@/api/devices';
import { DEVICES } from '@/api/devices';
import { VENTILATION_FOLLOW_UP_MINUTES } from '@/booking/deviceState';
import { json, rooms, users, type FakeApiOverrides, type FakeBookingApi } from '@/test/fakeApi';

type FakeHandler = NonNullable<FakeApiOverrides['other']>;

/** Soll- und Ist-Zustand eines Geräts wie die Zeile in `room_device_state`. */
export interface FakeDeviceRow {
  desired: boolean;
  desiredBy: DeviceActor;
  /** Zuletzt bestätigt gesendeter Wert; `null` = nie gesendet. */
  confirmed: boolean | null;
  /** Rückmeldung des Geräts; `null` = noch nie gesendet. Die Simulation meldet den gesendeten Wert. */
  reported: boolean | null;
  offAt: Date | null;
}

/**
 * Geräte in Vitest (INT-37, INT-38), neben `fakeApi.ts` und `fakeDoorApi.ts`, auf dem Stand eines
 * `createFakeBookingApi()`:
 * - `GET /rooms/{id}/devices`: Zustand wie `DeviceService.state` (nicht sichtbare Räume 404,
 *   Students nur mit Student-Flag), `ventilationOverridable` und `lightOverridable` für die buchende
 *   Person der laufenden eingecheckten Buchung.
 * - `POST /rooms/{id}/devices/ventilation` und `…/light` `{on}`: 400 ohne `on`, 404, 409 ohne
 *   Steuerung oder ohne eingecheckte Buchung, 403 für alle anderen (auch Admins). Antwort mit
 *   `pending`, wie im Backend.
 * - `GET /admin/devices/events?room=&page=&size=`: das Log, neueste zuerst, seitenweise.
 *
 * Abgeglichen wird wie im Backend (`DeviceService.reconcile`) bei jeder Anfrage: läuft eine
 * eingecheckte Buchung, ist alles an (eine Übersteuerung von Licht oder Lüftung bleibt), sonst gehen Tür und
 * Licht aus und die Lüftung nach dem Nachlauf. Befehle bestätigt die Simulation sofort, außer
 * `hold` ist gesetzt: dann bleiben sie offen (`pending`), bis ein Test `release()` ruft.
 */
export interface FakeDeviceApi {
  /** Zustand je Raum und Gerät; Tests dürfen ihn vorgeben (etwa eine abweichende Rückmeldung). */
  rows: Record<number, Partial<Record<Device, FakeDeviceRow>>>;
  /** Ereignislog aller Räume in der Reihenfolge des Eintragens. */
  events: DeviceEvent[];
  /** Befehle nicht bestätigen (Adapter langsam oder nicht erreichbar). */
  hold: boolean;
  /** Offene Befehle jetzt bestätigen. */
  release: () => void;
  /** Eintrag im Log (auch für das Türsystem, `fakeDoorApi.ts`). */
  record: (roomId: number, device: Device, action: string, actor: DeviceActor) => void;
  /** Soll-Zustand des Raums nach der Buchungslage, dann senden (nach einem Check-in an der Tür). */
  reconcile: (roomId: number) => void;
  handle: FakeHandler;
}

const MS_PER_MINUTE = 60_000;

const action = (device: Device, on: boolean) =>
  device === 'DOOR' ? (on ? 'UNLOCK' : 'LOCK') : on ? 'ON' : 'OFF';

function problem(status: number, detail: string, title: string) {
  return json(status, { type: 'about:blank', status, title, detail });
}

export function createFakeDeviceApi(store: FakeBookingApi): FakeDeviceApi {
  const state = {
    rows: {} as FakeDeviceApi['rows'],
    events: [] as DeviceEvent[],
    hold: false,
  };
  /** Buchung, für die der Raum zuletzt „in Benutzung“ war: eine neue fängt ohne Übersteuerung an. */
  const inUseBy: Record<number, number> = {};

  const roomOf = (id: number) => rooms.find((room) => room.id === id);
  const userOf = (token: string | null) =>
    Object.values(users).find((user) => token === `Bearer token-${user.id}`);
  const isDigital = (roomId: number) => roomOf(roomId)?.accessType === 'DIGITAL';

  function record(roomId: number, device: Device, act: string, actor: DeviceActor) {
    state.events.push({
      // Tests dürfen das Log vorab füllen: die nächste freie Nummer
      id: Math.max(0, ...state.events.map((event) => event.id)) + 1,
      roomId,
      roomName: roomOf(roomId)?.name ?? '',
      device,
      action: act,
      actor,
      at: new Date().toISOString(),
    });
  }

  /** Laufende eingecheckte Buchung des Raums (`DeviceBookingQueries.IN_USE`). */
  function running(roomId: number, now: Date) {
    return store.bookings.find(
      (booking) =>
        booking.roomId === roomId &&
        booking.status === 'CHECKED_IN' &&
        booking.start <= now &&
        booking.end > now,
    );
  }

  function rowsOf(roomId: number): Record<Device, FakeDeviceRow> {
    const rows = (state.rows[roomId] ??= {});
    for (const device of DEVICES) {
      rows[device] ??= {
        desired: false,
        desiredBy: 'SYSTEM',
        confirmed: null,
        reported: null,
        offAt: null,
      };
    }
    return rows as Record<Device, FakeDeviceRow>;
  }

  const want = (row: FakeDeviceRow, on: boolean, by: DeviceActor) => {
    row.desired = on;
    row.desiredBy = by;
    row.offAt = null;
  };

  function send(roomId: number) {
    if (state.hold || !state.rows[roomId]) return;
    for (const device of DEVICES) {
      const row = state.rows[roomId][device];
      if (!row || row.confirmed === row.desired) continue;
      row.confirmed = row.desired;
      // Wie `SimulatedDeviceAdapter.readState`: die Simulation meldet den gesendeten Wert
      row.reported = row.desired;
      record(roomId, device, action(device, row.desired), row.desiredBy);
    }
  }

  function reconcile(roomId: number) {
    const now = new Date();
    const booking = isDigital(roomId) ? running(roomId, now) : undefined;
    if (booking) {
      const rows = rowsOf(roomId);
      const fresh = inUseBy[roomId] !== booking.id;
      inUseBy[roomId] = booking.id;
      for (const device of DEVICES) {
        const row = rows[device];
        const userChoice = device !== 'DOOR' && row.desiredBy === 'USER' && !fresh;
        if (!userChoice && (fresh || !row.desired || row.offAt)) want(row, true, 'SYSTEM');
      }
    } else if (state.rows[roomId]) {
      delete inUseBy[roomId];
      const rows = rowsOf(roomId);
      for (const device of DEVICES) {
        const row = rows[device];
        if (device !== 'VENTILATION') {
          if (row.desired || row.desiredBy === 'USER') want(row, false, 'SYSTEM');
        } else if (row.offAt) {
          if (now >= row.offAt) want(row, false, 'SYSTEM');
        } else if (row.desired) {
          row.offAt = new Date(now.getTime() + VENTILATION_FOLLOW_UP_MINUTES * MS_PER_MINUTE);
          row.desiredBy = 'SYSTEM';
        } else if (row.desiredBy === 'USER') {
          want(row, false, 'SYSTEM');
        }
      }
    }
    send(roomId);
  }

  function reconcileAll() {
    const ids = new Set([
      ...rooms.filter((room) => room.accessType === 'DIGITAL').map((room) => room.id),
      ...Object.keys(state.rows).map(Number),
    ]);
    ids.forEach(reconcile);
  }

  function response(roomId: number, userId: number): RoomDevices {
    const controlled = isDigital(roomId);
    const rows = state.rows[roomId];
    const devices: DeviceState[] = controlled
      ? DEVICES.map((device) => {
          const row = rows?.[device];
          return {
            device,
            on: row?.desired ?? false,
            changedBy: row?.desiredBy ?? 'SYSTEM',
            pending: row ? row.confirmed !== row.desired : false,
            reported: row?.reported ?? null,
            offAt: row?.offAt?.toISOString() ?? null,
          };
        })
      : [];
    const overridable = controlled && running(roomId, new Date())?.userId === userId;
    return {
      roomId,
      controlled,
      ventilationOverridable: overridable,
      lightOverridable: overridable,
      devices,
    };
  }

  const handle: FakeHandler = ({ url, init, headers }) => {
    const path = url.pathname.replace(/^\/api\/v1/, '');
    const method = (init?.method ?? 'GET').toUpperCase();
    const roomMatch = /^\/rooms\/(\d+)\/devices(?:\/(ventilation|light))?$/.exec(path);
    const log = path === '/admin/devices/events';
    if (!roomMatch && !log) return undefined;
    const user = userOf(headers.get('Authorization'));
    if (!user) return json(401, {});

    if (log) {
      if (user.role !== 'ADMIN') return json(403, {});
      if (method !== 'GET') return json(405, {});
      reconcileAll();
      const room = url.searchParams.get('room');
      const page = Number(url.searchParams.get('page') ?? 0);
      const size = Number(url.searchParams.get('size') ?? 20);
      const hits = state.events
        .filter((event) => room === null || event.roomId === Number(room))
        .sort((a, b) => b.at.localeCompare(a.at) || b.id - a.id);
      return json(200, {
        content: hits.slice(page * size, page * size + size),
        page,
        size,
        totalElements: hits.length,
        totalPages: Math.ceil(hits.length / size),
      });
    }

    const roomId = Number(roomMatch![1]);
    const room = roomOf(roomId);
    if (!room || (user.role === 'STUDENT' && !room.studentBookable)) {
      return problem(404, `Raum ${roomId} existiert nicht.`, 'Not Found');
    }
    if (!roomMatch![2]) {
      if (method !== 'GET') return json(405, {});
      reconcile(roomId);
      return json(200, response(roomId, user.id));
    }

    if (method !== 'POST') return json(405, {});
    const body = JSON.parse(String(init?.body ?? '{}')) as { on?: unknown };
    if (typeof body.on !== 'boolean') {
      return json(400, {
        status: 400,
        title: 'Ungültige Eingabe',
        detail: 'Die Eingaben sind ungültig.',
        errors: { on: 'on fehlt.' },
      });
    }
    if (!isDigital(roomId)) {
      return problem(409, 'Dieser Raum hat keine Gerätesteuerung.', 'Conflict');
    }
    reconcile(roomId);
    const device: Device = roomMatch![2] === 'light' ? 'LIGHT' : 'VENTILATION';
    const subject = device === 'LIGHT' ? 'das Licht' : 'die Lüftung';
    const booking = running(roomId, new Date());
    if (!booking) {
      return problem(
        409,
        `${subject[0]!.toUpperCase()}${subject.slice(1)} lässt sich nur während einer eingecheckten Buchung steuern.`,
        'Conflict',
      );
    }
    if (booking.userId !== user.id) {
      return problem(
        403,
        `Nur die eingecheckte buchende Person kann ${subject} steuern.`,
        'Forbidden',
      );
    }
    want(rowsOf(roomId)[device], body.on, 'USER');
    // Wie das Backend: Antwort vor dem Senden (der Befehl ist noch unterwegs), dann senden
    const answer = response(roomId, user.id);
    send(roomId);
    return json(200, answer);
  };

  return Object.assign(state, {
    release: () => {
      state.hold = false;
      Object.keys(state.rows).map(Number).forEach(send);
    },
    record,
    reconcile,
    handle,
  });
}
