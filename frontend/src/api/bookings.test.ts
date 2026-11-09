import { QueryClient } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fieldError } from '@/api/admin';
import {
  BookingOutcomeUnknown,
  bookingConflictCode,
  bookingKeys,
  bookRoom,
  cancelBooking,
  checkInBooking,
  checkoutBooking,
  conflictAlternatives,
  createBooking,
  fetchAdminBookings,
  fetchAlternatives,
  fetchMyBookings,
  isBookingAlternatives,
  isCheckinExpired,
  refreshAfterBookingChange,
} from '@/api/bookings';
import { ApiError } from '@/api/client';
import { tokenStore } from '@/auth/tokenStore';
import { clearNetworkChoice, saveNetworkChoice } from '@/booking/network';
import { viennaTime } from '@/lib/zone';
import {
  createFakeBookingApi,
  fakeBooking,
  installFakeApi,
  json,
  networkError,
  users,
  type FakeBookingApi,
} from '@/test/fakeApi';

/** Montag, 26. Oktober 2026 (nach der Zeitumstellung), 08:00 in Wien. */
const NOW = viennaTime(2026, 10, 26, 8, 0);
const at = (hour: number, minute = 0, day = 26) => viennaTime(2026, 10, day, hour, minute);

let store: FakeBookingApi;
let fetchMock: ReturnType<typeof installFakeApi>;

function signIn(role: keyof typeof users) {
  tokenStore.set(`token-${users[role].id}`);
}

/** Methode, Pfad mit Abfrage, Body und simulierter Standort (Header) des letzten Aufrufs. */
function lastCall() {
  const [input, init] = fetchMock.mock.calls.at(-1)!;
  const url = new URL(String(input), 'http://localhost');
  return {
    method: init?.method ?? 'GET',
    path: `${url.pathname}${url.search}`,
    body: init?.body ? (JSON.parse(String(init.body)) as unknown) : undefined,
    location: new Headers(init?.headers).get('X-Simulated-Location'),
  };
}

async function failure(promise: Promise<unknown>): Promise<ApiError> {
  const error = await promise.then(
    () => undefined,
    (reason: unknown) => reason,
  );
  expect(error).toBeInstanceOf(ApiError);
  return error as ApiError;
}

describe('Buchungs-Client (api/bookings)', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(NOW);
    store = createFakeBookingApi();
    fetchMock = installFakeApi({ bookings: store.handle });
    signIn('USER');
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    tokenStore.clear();
    clearNetworkChoice();
  });

  it('bucht mit UTC-Zeiten, liefert die Buchung und zeigt sie danach unter „Meine Buchungen“', async () => {
    const booking = await createBooking({ roomId: 11, start: at(10), end: at(11) });

    // Den Standort trägt der Header (INT-29), ohne Wahl „remote“; im Body steht kein Gebäude mehr
    expect(lastCall()).toEqual({
      method: 'POST',
      path: '/api/v1/bookings',
      body: {
        roomId: 11,
        start: '2026-10-26T09:00:00.000Z',
        end: '2026-10-26T10:00:00.000Z',
      },
      location: 'remote',
    });
    expect(booking).toMatchObject({
      roomId: 11,
      roomName: 'I-1.04 Meeting',
      status: 'RESERVED',
      start: '2026-10-26T09:00:00.000Z',
      // Check-in-Frist: fünf Minuten nach Beginn
      checkinDeadline: '2026-10-26T09:05:00.000Z',
    });
    expect(store.bookings.map((entry) => entry.id)).toContain(booking.id);
    expect((await fetchMyBookings()).map((entry) => entry.id)).toContain(booking.id);
  });

  it('meldet Regelverstöße als 400 am Feld: ohne Netz 60 Minuten Vorlauf, im Gebäude die Gehzeit', async () => {
    const tooSoon = await failure(createBooking({ roomId: 11, start: at(8, 45), end: at(9, 45) }));
    expect(tooSoon.status).toBe(400);
    // Wie das Backend: frühester Beginn als Uhrzeit und der Grund (`LeadTime.message`)
    expect(fieldError(tooSoon, 'start')).toBe(
      'Nicht im MCI-Netz frühestens ab 09:00 buchbar (60 Minuten Vorlauf).',
    );

    const offGrid = await failure(createBooking({ roomId: 11, start: at(10, 5), end: at(11) }));
    expect(fieldError(offGrid, 'start')).toBe('Beginn muss auf einer vollen Viertelstunde liegen.');
    const tooLong = await failure(createBooking({ roomId: 11, start: at(10), end: at(14, 15) }));
    expect(fieldError(tooLong, 'end')).toBe('Eine Buchung dauert höchstens 240 Minuten.');

    // Im Netz eines anderen Gebäudes (MCI IV) gelten ebenso 60 Minuten
    saveNetworkChoice(4);
    const elsewhere = await failure(
      createBooking({ roomId: 11, start: at(8, 15), end: at(8, 45) }),
    );
    expect(lastCall().location).toBe('building:4');
    expect(fieldError(elsewhere, 'start')).toBe(
      'Aus dem Netz eines anderen Gebäudes frühestens ab 09:00 buchbar (60 Minuten Vorlauf).',
    );

    // Im Netz des Gebäudes (MCI I) reicht die Gehzeit von vier Minuten
    saveNetworkChoice(1);
    const early = await failure(createBooking({ roomId: 11, start: at(8), end: at(8, 30) }));
    expect(fieldError(early, 'start')).toBe(
      'Im Netz von MCI I frühestens ab 08:15 buchbar (4 Minuten Gehzeit).',
    );
    const nearby = await createBooking({ roomId: 11, start: at(8, 15), end: at(8, 45) });
    expect(lastCall()).toMatchObject({ location: 'building:1' });
    expect(lastCall().body).not.toHaveProperty('networkBuildingId');
    expect(nearby.status).toBe('RESERVED');
  });

  it('liest den Konfliktcode einer 409: Raum belegt, Limit gleichzeitiger Buchungen erreicht', async () => {
    // I-2.01 ist von 09:00 bis 12:00 belegt (Timeline des Ersatzes)
    const taken = await failure(createBooking({ roomId: 12, start: at(9), end: at(10) }));
    expect(taken.status).toBe(409);
    expect(bookingConflictCode(taken)).toBe('ROOM_TAKEN');

    await createBooking({ roomId: 11, start: at(12), end: at(13) });
    await createBooking({ roomId: 41, start: at(12), end: at(13) });
    const third = await failure(createBooking({ roomId: 12, start: at(12), end: at(13) }));
    expect(bookingConflictCode(third)).toBe('LIMIT_REACHED');

    expect(bookingConflictCode(new ApiError(409, { title: 'Konflikt' }))).toBeUndefined();
    expect(bookingConflictCode(new ApiError(400, { code: 'ROOM_TAKEN' }))).toBeUndefined();
    expect(bookingConflictCode(new Error('offline'))).toBeUndefined();
  });

  it('Alternativen (INT-25): die 409 ROOM_TAKEN trägt sie, GET /bookings/alternatives liefert dasselbe', async () => {
    // I-2.01 ist von 09:00 bis 12:00 und von 13:00 bis 15:00 belegt; nicht im MCI-Netz ab 09:00
    const taken = await failure(createBooking({ roomId: 12, start: at(9), end: at(10) }));
    const offered = conflictAlternatives(taken);
    expect(offered).toEqual({
      sameRoom: [
        { start: at(12).toISOString(), end: at(13).toISOString() },
        { start: at(15).toISOString(), end: at(16).toISOString() },
        { start: at(16).toISOString(), end: at(17).toISOString() },
      ],
      // 20 Plätze: im MCI I gibt es weder einen ähnlichen noch einen größeren Raum
      otherRooms: [],
      largerRooms: [],
    });

    expect(await fetchAlternatives({ roomId: 12, start: at(9), end: at(10) })).toEqual(offered);
    expect(lastCall()).toEqual({
      method: 'GET',
      path: `/api/v1/bookings/alternatives?roomId=12&start=${encodeURIComponent(at(9).toISOString())}&end=${encodeURIComponent(at(10).toISOString())}`,
      body: undefined,
      location: 'remote',
    });

    // I-1.04 ist ab 15:00 reserviert, I-2.01 dann frei: ein größerer Raum mit Angaben
    expect(
      (await fetchAlternatives({ roomId: 11, start: at(15), end: at(16) })).largerRooms,
    ).toEqual([
      {
        roomId: 12,
        roomName: 'I-2.01 Konferenz',
        buildingName: 'MCI I',
        seats: 20,
        walkMinutes: 6,
        // I-2.01 hat alles, was I-1.04 hat (Beamer, Videokonferenz)
        missingTags: [],
        start: at(15).toISOString(),
        end: at(16).toISOString(),
      },
    ]);

    const invalid = await failure(fetchAlternatives({ roomId: 12, start: at(10), end: at(10) }));
    expect(fieldError(invalid, 'end')).toBe('Ende muss nach dem Beginn liegen.');
  });

  it('Alternativen: aus einer 409 ROOM_TAKEN oder LIMIT_REACHED und nur in der Form von BookingAlternatives', async () => {
    await createBooking({ roomId: 11, start: at(12), end: at(13) });
    await createBooking({ roomId: 41, start: at(12), end: at(13) });
    const limit = await failure(createBooking({ roomId: 12, start: at(12), end: at(13) }));
    expect(bookingConflictCode(limit)).toBe('LIMIT_REACHED');
    // Beim Limit nur andere Zeiten (Linear: „Bei 409 Conflict …“); andere Räume gingen ebenso wenig.
    // Nicht im MCI-Netz ab 09:00; I-2.01 ist von 09:00 bis 12:00 belegt, 13:00 bis 15:00 auch
    expect(conflictAlternatives(limit)).toEqual({
      sameRoom: [
        { start: at(15).toISOString(), end: at(16).toISOString() },
        { start: at(16).toISOString(), end: at(17).toISOString() },
        { start: at(17).toISOString(), end: at(18).toISOString() },
      ],
      otherRooms: [],
      largerRooms: [],
    });
    expect(await fetchAlternatives({ roomId: 12, start: at(12), end: at(13) })).toEqual(
      conflictAlternatives(limit),
    );

    const room = {
      roomId: 1,
      roomName: 'A',
      buildingName: 'B',
      seats: 2,
      walkMinutes: 1,
      missingTags: ['Whiteboard'],
    };
    const time = { start: 'x', end: 'y' };
    expect(isBookingAlternatives({ sameRoom: [time], otherRooms: [], largerRooms: [] })).toBe(true);
    expect(
      isBookingAlternatives({ sameRoom: [], otherRooms: [{ ...room, ...time }], largerRooms: [] }),
    ).toBe(true);
    expect(isBookingAlternatives({ sameRoom: [], otherRooms: [time], largerRooms: [] })).toBe(
      false,
    );
    // Fehlende Tags gehören dazu, als Liste von Namen
    expect(
      isBookingAlternatives({
        sameRoom: [],
        otherRooms: [],
        largerRooms: [{ ...room, missingTags: undefined, ...time }],
      }),
    ).toBe(false);
    expect(
      isBookingAlternatives({
        sameRoom: [],
        otherRooms: [],
        largerRooms: [{ ...room, missingTags: [1], ...time }],
      }),
    ).toBe(false);
    // Jede Gruppe zählt: ein Raum ohne Zeit, eine Zeit ohne Raum
    expect(isBookingAlternatives({ sameRoom: [room], otherRooms: [], largerRooms: [] })).toBe(
      false,
    );
    expect(isBookingAlternatives({ sameRoom: [], otherRooms: [], largerRooms: [time] })).toBe(
      false,
    );
    expect(isBookingAlternatives({ sameRoom: [], otherRooms: [] })).toBe(false);
    expect(isBookingAlternatives(null)).toBe(false);
    expect(
      conflictAlternatives(
        new ApiError(409, { code: 'ROOM_TAKEN', alternatives: { sameRoom: 1 } }),
      ),
    ).toBeUndefined();
    // Vorschläge gehören zu ROOM_TAKEN und LIMIT_REACHED, nicht zu Status-Konflikten
    const shaped = { sameRoom: [time], otherRooms: [], largerRooms: [] };
    expect(
      conflictAlternatives(new ApiError(409, { code: 'ROOM_TAKEN', alternatives: shaped })),
    ).toEqual(shaped);
    expect(
      conflictAlternatives(new ApiError(409, { code: 'LIMIT_REACHED', alternatives: shaped })),
    ).toEqual(shaped);
    expect(
      conflictAlternatives(new ApiError(409, { code: 'INVALID_STATUS', alternatives: shaped })),
    ).toBeUndefined();

    // Eine Antwort ohne diese Form ist ein Fehler, dann rechnet der Dialog selbst
    fetchMock = installFakeApi({
      bookings: (request) =>
        request.url.pathname.endsWith('/bookings/alternatives')
          ? json(200, { sameRoom: [] })
          : store.handle(request),
    });
    await expect(fetchAlternatives({ roomId: 12, start: at(9), end: at(10) })).rejects.toThrow(
      'lieferte keine Alternativen',
    );
  });

  it('bookRoom: findet die Buchung, wenn die Antwort verloren ging oder ein zweiter Versuch 409 bekommt', async () => {
    // Angelegt, aber die Antwort kommt nicht an
    fetchMock = installFakeApi({
      bookings: async (request) => {
        if (request.init?.method !== 'POST') return store.handle(request);
        await store.handle(request);
        return networkError();
      },
    });
    const lost = await bookRoom({ roomId: 11, start: at(10), end: at(11) });
    expect(lost).toMatchObject({ roomId: 11, roomName: 'I-1.04 Meeting', status: 'RESERVED' });
    expect(lost.id).toBe(store.bookings.at(-1)?.id);
    expect(lastCall()).toMatchObject({
      method: 'GET',
      path: expect.stringMatching(/^\/api\/v1\/bookings\/me\?/),
    });

    // Zweiter Versuch: 409, aber genau diese Buchung ist die eigene
    fetchMock = installFakeApi({ bookings: store.handle });
    const again = await bookRoom({ roomId: 11, start: at(10), end: at(11) });
    expect(again.id).toBe(lost.id);

    // 409 durch eine fremde Buchung bleibt ein Konflikt; ebenso eine eigene mit anderer Zeit
    const foreign = await failure(bookRoom({ roomId: 12, start: at(9), end: at(10) }));
    expect(bookingConflictCode(foreign)).toBe('ROOM_TAKEN');
    const shifted = await failure(bookRoom({ roomId: 11, start: at(10, 30), end: at(11, 30) }));
    expect(bookingConflictCode(shifted)).toBe('ROOM_TAKEN');

    // Läuft noch eine zweite eigene Buchung zur selben Zeit, prüft der Server das Limit zuerst:
    // 409 LIMIT_REACHED, und doch steht genau diese Buchung schon
    const first = await createBooking({ roomId: 11, start: at(12), end: at(13) });
    await createBooking({ roomId: 41, start: at(12), end: at(13) });
    const limited = await bookRoom({ roomId: 11, start: at(12), end: at(13) });
    expect(limited.id).toBe(first.id);
    const third = await failure(bookRoom({ roomId: 12, start: at(12), end: at(13) }));
    expect(bookingConflictCode(third)).toBe('LIMIT_REACHED');
  });

  it('bookRoom: Regelfehler ohne Nachsehen; ohne jede Antwort ist der Ausgang offen', async () => {
    const tooSoon = await failure(bookRoom({ roomId: 11, start: at(8, 45), end: at(9, 45) }));
    expect(tooSoon.status).toBe(400);
    expect(lastCall().method).toBe('POST');

    fetchMock = installFakeApi({ bookings: () => networkError() });
    const unknown = await bookRoom({ roomId: 11, start: at(10), end: at(11) }).catch(
      (error: unknown) => error,
    );
    expect(unknown).toBeInstanceOf(BookingOutcomeUnknown);
    expect((unknown as BookingOutcomeUnknown).original).toBeInstanceOf(TypeError);

    // 500 und das Nachsehen findet nichts: der Fehler des Servers bleibt
    fetchMock = installFakeApi({
      bookings: (request) =>
        request.init?.method === 'POST' ? json(500, {}) : store.handle(request),
    });
    expect((await failure(bookRoom({ roomId: 11, start: at(10), end: at(11) }))).status).toBe(500);
  });

  it('lädt eigene Buchungen im Zeitraum, chronologisch, mit Zutritt je Zugangsart', async () => {
    const today = await fetchMyBookings({ from: at(0), to: at(0, 0, 27) });
    expect(lastCall().path).toBe(
      '/api/v1/bookings/me?from=2026-10-25T23%3A00%3A00.000Z&to=2026-10-26T23%3A00%3A00.000Z',
    );
    // Die eingecheckte von 07:45 und die von 13:00; die von morgen fehlt
    expect(today.map((booking) => booking.id)).toEqual([503, 501]);
    expect(today[0]).toMatchObject({ status: 'CHECKED_IN', access: { type: 'DIGITAL' } });
    expect(today[0]?.checkedInAt).toBeDefined();
    expect(today[1]?.checkedInAt).toBeUndefined();

    const all = await fetchMyBookings();
    expect(lastCall().path).toBe('/api/v1/bookings/me');
    expect(all.map((booking) => booking.id)).toEqual([505, 506, 504, 503, 501, 502]);
    // Schlüsselbox: Code nur, solange die Buchung aktiv ist; der Abholhinweis bleibt
    expect(all.find((booking) => booking.id === 502)?.access).toEqual({
      type: 'KEYBOX',
      code: '4711',
      keyPickupInfo: 'Schlüsselbox neben der Tür, Code steht in der Buchung',
    });
    expect(all.find((booking) => booking.id === 506)?.access).toEqual({
      type: 'KEYBOX',
      keyPickupInfo: 'Schlüsselbox neben der Tür, Code steht in der Buchung',
    });

    const empty = await failure(fetchMyBookings({ from: at(10), to: at(10) }));
    expect(fieldError(empty, 'to')).toBe('to muss nach from liegen.');
  });

  it('storniert und checkt vorzeitig aus; Fehler mit Status und Code', async () => {
    await expect(cancelBooking(501)).resolves.toBeUndefined();
    expect(lastCall()).toMatchObject({ method: 'DELETE', path: '/api/v1/bookings/501' });
    expect(store.bookings.find((booking) => booking.id === 501)?.status).toBe('CANCELLED');
    expect(bookingConflictCode(await failure(cancelBooking(501)))).toBe('INVALID_STATUS');

    const done = await checkoutBooking(503);
    expect(lastCall()).toMatchObject({ method: 'POST', path: '/api/v1/bookings/503/checkout' });
    // Ende = jetzt, der Raum ist sofort frei
    expect(done).toMatchObject({ status: 'COMPLETED', end: NOW.toISOString() });

    // Saras Buchung: fremd, auch zum Auschecken
    expect((await failure(checkoutBooking(507))).status).toBe(403);
    expect((await failure(cancelBooking(999))).status).toBe(404);
  });

  it('checkt ab Beginn bis vor der Frist ein; zu früh 409, zu spät 410, fremd 403', async () => {
    const userId = users.USER.id;
    store.bookings.push(
      fakeBooking({ id: 700, roomId: 11, userId, start: at(7, 58), end: at(9) }),
      fakeBooking({ id: 701, roomId: 12, userId, start: at(8, 30), end: at(9) }),
      fakeBooking({ id: 702, roomId: 13, userId, start: at(7, 50), end: at(9) }),
    );

    const booking = await checkInBooking(700);
    expect(lastCall()).toMatchObject({ method: 'POST', path: '/api/v1/bookings/700/checkin' });
    expect(booking).toMatchObject({ status: 'CHECKED_IN', checkedInAt: NOW.toISOString() });
    expect(store.bookings.find((b) => b.id === 700)?.checkinSource).toBe('APP');
    expect(bookingConflictCode(await failure(checkInBooking(700)))).toBe('INVALID_STATUS');

    expect(bookingConflictCode(await failure(checkInBooking(701)))).toBe('CHECKIN_NOT_OPEN');
    const late = await failure(checkInBooking(702));
    expect(isCheckinExpired(late)).toBe(true);
    expect(bookingConflictCode(late)).toBeUndefined();
    // Saras Buchung
    expect((await failure(checkInBooking(507))).status).toBe(403);
  });

  it('Admin-Liste: Filter und Seite als Parameter, leere Werte fehlen; nur für Admins', async () => {
    expect((await failure(fetchAdminBookings())).status).toBe(403);

    signIn('ADMIN');
    const page = await fetchAdminBookings({ user: users.USER.id, page: 1, size: 2 });
    expect(lastCall().path).toBe('/api/v1/admin/bookings?user=2&page=1&size=2');
    expect(page).toMatchObject({ page: 1, size: 2, totalElements: 6, totalPages: 3 });
    expect(page.content.map((booking) => booking.id)).toEqual([504, 503]);
    expect(page.content[1]).toMatchObject({
      userName: 'Lena Lehrende',
      userEmail: 'lena@demo.mci.local',
      checkinSource: 'APP',
    });

    await fetchAdminBookings();
    expect(lastCall().path).toBe('/api/v1/admin/bookings');
    await fetchAdminBookings({ room: 12, from: at(0), to: at(0, 0, 28) });
    expect(lastCall().path).toBe(
      '/api/v1/admin/bookings?room=12&from=2026-10-25T23%3A00%3A00.000Z&to=2026-10-27T23%3A00%3A00.000Z',
    );
  });
});

describe('Abfragen rund um Buchungen', () => {
  it('lädt nach einer Änderung alles neu, was Buchungen zeigt; die Verwaltung bleibt, wie sie ist', () => {
    const client = new QueryClient();
    const affected = [
      ['rooms', 'size=100&page=0'],
      ['room', 11],
      ['timeline', 'room', 11, '2026-10-26', 7],
      ['timeline', 'building', 1, '2026-10-26'],
      ['display', 11],
      bookingKeys.mine(),
      bookingKeys.mine({ from: at(0) }),
      bookingKeys.admin({ user: 2 }),
    ];
    const untouched = [['admin', 'rooms'], ['admin', 'buildings'], ['tags'], ['buildings']];
    for (const key of [...affected, ...untouched]) client.setQueryData(key, []);

    refreshAfterBookingChange(client);

    for (const key of affected)
      expect(client.getQueryState(key)?.isInvalidated, String(key)).toBe(true);
    for (const key of untouched) {
      expect(client.getQueryState(key)?.isInvalidated, String(key)).toBe(false);
    }
  });

  it('gleicher Zeitraum und gleiche Filter ergeben denselben Schlüssel', () => {
    expect(bookingKeys.mine({ from: at(8) })).toEqual(bookingKeys.mine({ from: at(8) }));
    expect(bookingKeys.mine({ from: at(8) })).not.toEqual(bookingKeys.mine({ from: at(9) }));
    expect(bookingKeys.admin()).toEqual(bookingKeys.admin({ page: 0, size: 20 }));
    expect(bookingKeys.admin({ room: 11 })).not.toEqual(bookingKeys.admin({ user: 11 }));
  });
});
