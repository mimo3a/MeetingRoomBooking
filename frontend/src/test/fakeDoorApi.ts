import type { MyBooking } from '@/api/bookings';
import type { DeviceEvent, DoorEntry } from '@/api/doorSimulator';
import { timeFormat, zonedFormat } from '@/lib/time';
import { isSameDay } from '@/lib/zone';
import { json, rooms, users, type FakeApiOverrides, type FakeBookingApi } from '@/test/fakeApi';

type FakeHandler = NonNullable<FakeApiOverrides['other']>;

/**
 * Ersatz für den Türsystem-Simulator (INT-36) in Vitest, neben `fakeApi.ts`: Tür-PINs der
 * Buchungen in DIGITAL-Räumen, `POST /admin/simulator/door-entry` mit den Regeln aus
 * `SimulatedDoorSystem` und `DoorSimulatorService`, dazu das Ereignislog
 * (`GET /admin/devices/events`). Arbeitet auf dem Stand eines `createFakeBookingApi()`.
 */
export interface FakeDoorApi {
  /** Tür-PIN je Buchung; neue Buchungen in DIGITAL-Räumen bekommen beim Anlegen einen. */
  pins: Record<number, string>;
  /** Ereignislog aller Räume in der Reihenfolge des Eintragens. */
  events: DeviceEvent[];
  /** `devices.door-simulator.enabled` */
  enabled: boolean;
  /** Buchungen wie `store.handle`, mit PIN in `/bookings/me` (für `installFakeApi({ bookings })`). */
  bookings: FakeHandler;
  /** Simulator und Ereignislog; sonst `undefined` (zum Verketten mit anderen `other`-Handlern). */
  handle: FakeHandler;
}

const ACTIVE = ['RESERVED', 'CHECKED_IN'];
const dayMonth = zonedFormat({ day: '2-digit', month: '2-digit' });

function problem(status: number, code: string, title: string, detail: string) {
  return json(status, { type: 'about:blank', status, title, detail, code });
}

export function createFakeDoorApi(
  store: FakeBookingApi,
  { pins = {}, enabled = true }: { pins?: Record<number, string>; enabled?: boolean } = {},
): FakeDoorApi {
  const state = { pins, events: [] as DeviceEvent[], enabled };
  let nextEventId = 1;
  let nextPin = 482_913;

  const roomOf = (id: number) => rooms.find((room) => room.id === id);
  const userOf = (token: string | undefined) =>
    Object.values(users).find((user) => token === `Bearer token-${user.id}`);

  function record(
    roomId: number,
    device: DeviceEvent['device'],
    action: string,
    actor: 'SYSTEM' | 'USER',
  ) {
    state.events.push({
      id: nextEventId++,
      roomId,
      roomName: roomOf(roomId)?.name ?? '',
      device,
      action,
      actor,
      at: new Date().toISOString(),
    });
  }

  /** Wie `GET /bookings/me`: Code nur, solange die Buchung aktiv ist. */
  function withPin(entry: MyBooking, now: Date): MyBooking {
    const booking = store.bookings.find((candidate) => candidate.id === entry.id);
    const pin = state.pins[entry.id];
    const active =
      booking !== undefined &&
      booking.end > now &&
      (booking.status === 'CHECKED_IN' ||
        (booking.status === 'RESERVED' && booking.checkinDeadline > now));
    if (entry.access.type !== 'DIGITAL' || !pin || !active) return entry;
    return { ...entry, access: { ...entry.access, code: pin } };
  }

  const bookings: FakeHandler = async (request) => {
    const answer = await store.handle(request);
    if (!answer) return answer;
    const path = request.url.pathname.replace(/^\/api\/v1/, '');
    const method = (request.init?.method ?? 'GET').toUpperCase();
    if (path === '/bookings' && method === 'POST' && answer.status === 201) {
      const created = (await answer.clone().json()) as { id: number; roomId: number };
      if (roomOf(created.roomId)?.accessType === 'DIGITAL') {
        state.pins[created.id] = String(nextPin);
        nextPin += 111_111;
        record(created.roomId, 'DOOR', 'PIN_PROVISIONED', 'SYSTEM');
      }
      return answer;
    }
    if (path === '/bookings/me' && method === 'GET' && answer.status === 200) {
      const list = (await answer.clone().json()) as MyBooking[];
      const now = new Date();
      return json(
        200,
        list.map((entry) => withPin(entry, now)),
      );
    }
    return answer;
  };

  function when(instant: Date, now: Date): string {
    const day = isSameDay(instant, now) ? '' : `am ${dayMonth.format(instant)} `;
    return `${day}um ${timeFormat.format(instant)}`;
  }

  function enter(body: Record<string, unknown>): Response {
    const errors: Record<string, string> = {};
    if (typeof body.roomId !== 'number') errors.roomId = 'Raum fehlt.';
    if (body.pin == null) errors.pin = 'PIN fehlt.';
    else if (typeof body.pin !== 'string' || !/^\d{1,12}$/.test(body.pin)) {
      errors.pin = 'Der PIN besteht nur aus Ziffern.';
    }
    if (Object.keys(errors).length > 0) {
      return json(400, {
        status: 400,
        title: 'Ungültige Eingabe',
        detail: 'Die Eingaben sind ungültig.',
        errors,
      });
    }
    if (!state.enabled) {
      return problem(
        404,
        'SIMULATOR_DISABLED',
        'Simulator ausgeschaltet',
        'Der Türsystem-Simulator ist ausgeschaltet.',
      );
    }
    const roomId = body.roomId as number;
    const room = roomOf(roomId);
    if (!room)
      return problem(
        404,
        'ROOM_NOT_FOUND',
        'Raum nicht gefunden',
        `Raum ${roomId} existiert nicht.`,
      );
    if (room.accessType !== 'DIGITAL') {
      return problem(
        409,
        'NO_DOOR_SYSTEM',
        'Kein Türsystem',
        `Raum ${room.name} hat kein Türsystem. Den Simulator gibt es nur für Räume mit PIN an der Tür.`,
      );
    }
    const now = new Date();
    const pin = (body.pin as string).trim();
    const match = store.bookings
      .filter(
        (booking) =>
          booking.roomId === roomId &&
          ACTIVE.includes(booking.status) &&
          booking.end > now &&
          state.pins[booking.id] !== undefined,
      )
      .sort((a, b) => a.start.getTime() - b.start.getTime())
      .find((booking) => state.pins[booking.id] === pin);

    if (!match) {
      record(roomId, 'DOOR', 'PIN_REJECTED', 'USER');
      // Schon freigegeben (No-Show), der Zeitraum läuft noch: wie beim Check-in in der App 410
      const released = store.bookings.find(
        (booking) =>
          booking.roomId === roomId &&
          booking.status === 'RELEASED' &&
          booking.start <= now &&
          booking.end > now &&
          state.pins[booking.id] === pin,
      );
      if (released) {
        return problem(
          410,
          'CHECKIN_EXPIRED',
          'Frist abgelaufen',
          `Frist abgelaufen: Einchecken ging nur bis ${timeFormat.format(released.checkinDeadline)}, der Raum wurde freigegeben.`,
        );
      }
      return problem(
        422,
        'PIN_INVALID',
        'PIN ungültig',
        'PIN ungültig: Er gehört zu keiner laufenden oder kommenden Buchung in diesem Raum.',
      );
    }
    if (now < match.start) {
      record(roomId, 'DOOR', 'PIN_REJECTED', 'USER');
      return problem(
        409,
        'CHECKIN_NOT_OPEN',
        'Zu früh',
        `Zu früh: Der PIN gilt erst ab Beginn der Buchung ${when(match.start, now)}.`,
      );
    }
    let result: DoorEntry['result'] = 'OPENED';
    if (match.status === 'RESERVED') {
      if (now >= match.checkinDeadline) {
        record(roomId, 'DOOR', 'PIN_REJECTED', 'USER');
        return problem(
          410,
          'CHECKIN_EXPIRED',
          'Frist abgelaufen',
          `Frist abgelaufen: Einchecken ging nur bis ${timeFormat.format(match.checkinDeadline)}, der Raum wird freigegeben.`,
        );
      }
      match.status = 'CHECKED_IN';
      match.checkedInAt = new Date(Math.floor(now.getTime() / 1000) * 1000);
      match.checkinSource = 'DOOR_SYSTEM';
      result = 'CHECKED_IN';
    }
    record(roomId, 'DOOR', 'PIN_ACCEPTED', 'USER');
    if (result === 'CHECKED_IN') {
      // Nach dem Check-in schaltet die Geräte-Steuerung alles an (INT-37)
      record(roomId, 'DOOR', 'UNLOCK', 'SYSTEM');
      record(roomId, 'LIGHT', 'ON', 'SYSTEM');
      record(roomId, 'VENTILATION', 'ON', 'SYSTEM');
    }
    const user = Object.values(users).find((candidate) => candidate.id === match.userId);
    return json(200, {
      result,
      roomId,
      roomName: room.name,
      bookingId: match.id,
      userName: user?.name ?? null,
      start: match.start.toISOString(),
      end: match.end.toISOString(),
      checkedInAt: match.checkedInAt!.toISOString(),
      checkinSource: match.checkinSource,
    } satisfies DoorEntry);
  }

  const handle: FakeHandler = ({ url, init, headers }) => {
    const path = url.pathname.replace(/^\/api\/v1/, '');
    const method = (init?.method ?? 'GET').toUpperCase();
    const simulator = path === '/admin/simulator/door-entry';
    const log = path === '/admin/devices/events';
    if (!simulator && !log) return undefined;
    const user = userOf(headers.get('Authorization') ?? undefined);
    if (!user) return json(401, {});
    if (user.role !== 'ADMIN') return json(403, {});
    if (simulator && method === 'POST') {
      return enter(JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>);
    }
    if (log && method === 'GET') {
      const room = url.searchParams.get('room');
      const size = Number(url.searchParams.get('size') ?? 20);
      const hits = state.events
        .filter((event) => room === null || event.roomId === Number(room))
        .sort((a, b) => b.at.localeCompare(a.at) || b.id - a.id);
      return json(200, {
        content: hits.slice(0, size),
        page: 0,
        size,
        totalElements: hits.length,
        totalPages: Math.ceil(hits.length / size),
      });
    }
    return json(405, {});
  };

  return Object.assign(state, { bookings, handle });
}
