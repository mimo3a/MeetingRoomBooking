import { QueryClient } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fieldError } from '@/api/admin';
import { bookingKeys, refreshAfterBookingChange } from '@/api/bookings';
import { ApiError } from '@/api/client';
import {
  cancelSeries,
  createSeries,
  fetchSeries,
  isSeriesPreview,
  previewSeries,
  seriesKeys,
  seriesNothingFree,
  type SeriesRequest,
} from '@/api/series';
import { tokenStore } from '@/auth/tokenStore';
import { clearNetworkChoice, saveNetworkChoice } from '@/booking/network';
import { viennaTime } from '@/lib/zone';
import {
  createFakeBookingApi,
  fakeBooking,
  installFakeApi,
  json,
  users,
  type FakeBookingApi,
} from '@/test/fakeApi';
import { createFakeSeriesApi } from '@/test/fakeSeriesApi';

/** Montag, 9. November 2026, 09:50 in Wien. */
const NOW = viennaTime(2026, 11, 9, 9, 50);
/** I-1.04 Meeting (MCI I, Gehzeit 4 Min) ab Dienstag, 10. November, 11:00 bis 12:00. */
const REQUEST: SeriesRequest = {
  roomId: 11,
  start: viennaTime(2026, 11, 10, 11),
  end: viennaTime(2026, 11, 10, 12),
  rhythm: 'WEEKLY',
  until: '2026-12-01',
};

let store: FakeBookingApi;
let fetchMock: ReturnType<typeof installFakeApi>;

function signIn(role: keyof typeof users) {
  tokenStore.set(`token-${users[role].id}`);
}

/** Methode, Pfad mit Abfrage, Body und simulierter Standort des letzten Aufrufs. */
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

describe('api/series (INT-94)', () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true, now: NOW });
    store = createFakeBookingApi({ bookings: [] });
    fetchMock = installFakeApi({
      bookings: store.handle,
      series: createFakeSeriesApi({ bookingApi: store }).handle,
    });
    signIn('USER');
    saveNetworkChoice(1);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    tokenStore.clear();
    clearNetworkChoice();
  });

  it('Vorschau: POST mit Raum, erstem Termin, Rhythmus und Enddatum, Standort im Header', async () => {
    // Der dritte Termin ist für eine andere Person gebucht
    store.bookings.push(
      fakeBooking({
        id: 900,
        roomId: 11,
        userId: users.ADMIN.id,
        start: viennaTime(2026, 11, 24, 11),
        end: viennaTime(2026, 11, 24, 12),
      }),
    );
    const preview = await previewSeries(REQUEST);
    expect(lastCall()).toEqual({
      method: 'POST',
      path: '/api/v1/booking-series/preview',
      body: {
        roomId: 11,
        start: '2026-11-10T10:00:00.000Z',
        end: '2026-11-10T11:00:00.000Z',
        rhythm: 'WEEKLY',
        until: '2026-12-01',
      },
      location: 'building:1',
    });
    expect(preview.occurrences.map((entry) => entry.status)).toEqual([
      'FREE',
      'FREE',
      'TAKEN',
      'FREE',
    ]);
    // Belegt mit Grund, Meldung und je Gruppe höchstens einem Vorschlag
    const taken = preview.occurrences[2]!;
    expect(taken.reason).toBe('ROOM_TAKEN');
    expect(taken.message).toBe('Der Raum ist in diesem Zeitraum bereits gebucht.');
    expect(taken.alternatives?.sameRoom).toHaveLength(1);
    expect(taken.alternatives?.otherRooms.length).toBeLessThanOrEqual(1);
    expect(taken.alternatives?.largerRooms.length).toBeLessThanOrEqual(1);
    expect(preview.occurrences[0]).not.toHaveProperty('reason');
  });

  it('Vorschau: eine Antwort in falscher Form ist ein Fehler, keine leere Liste', async () => {
    fetchMock.mockImplementation(async () => json(200, { occurrences: 'kaputt' }));
    await expect(previewSeries(REQUEST)).rejects.toThrow('keine Vorschau');
    expect(isSeriesPreview({ roomId: 1, rhythm: 'DAILY', occurrences: [] })).toBe(false);
    expect(
      isSeriesPreview({
        roomId: 1,
        rhythm: 'WEEKLY',
        occurrences: [{ number: 1, start: 'x', end: 'y', status: 'VIELLEICHT' }],
      }),
    ).toBe(false);
  });

  it('Vorschau: Regel der Anfrage als 400 am Feld, Studierende 403', async () => {
    const tooLong = await failure(previewSeries({ ...REQUEST, until: '2027-03-02' }));
    expect(fieldError(tooLong, 'until')).toBe(
      'Eine Serie läuft höchstens 16 Wochen ab dem ersten Termin, also bis spätestens Montag, 1. März 2027.',
    );
    signIn('STUDENT');
    const student = await failure(previewSeries(REQUEST));
    expect(student.status).toBe(403);
    expect((student.body as { detail: string }).detail).toBe(
      'Serienbuchungen sind für Studierende nicht möglich.',
    );
  });

  it('Anlegen bucht die freien Termine als normale Buchungen mit seriesId', async () => {
    store.bookings.push(
      fakeBooking({
        id: 900,
        roomId: 11,
        userId: users.ADMIN.id,
        start: viennaTime(2026, 11, 17, 11),
        end: viennaTime(2026, 11, 17, 12),
      }),
    );
    const created = await createSeries(REQUEST);
    expect(lastCall().path).toBe('/api/v1/booking-series');
    expect(created.series.occurrences.map((entry) => entry.bookingId !== null)).toEqual([
      true,
      false,
      true,
      true,
    ]);
    expect(created.skipped.map((entry) => [entry.number, entry.reason])).toEqual([
      [2, 'ROOM_TAKEN'],
    ]);
    expect(created.series.remaining).toBe(3);
    const mine = store.bookings.filter((booking) => booking.seriesId === created.series.id);
    expect(mine).toHaveLength(3);
    // Gleich noch einmal: alles (eigen) belegt, 409 ohne zweite Serie
    const again = await failure(createSeries(REQUEST));
    expect(seriesNothingFree(again)?.map((entry) => entry.status)).toEqual([
      'TAKEN',
      'TAKEN',
      'TAKEN',
      'TAKEN',
    ]);
    expect(store.series).toHaveLength(1);
  });

  it('Lesen und Stornieren ab einem Termin (DELETE mit from), nichts mehr zu tun ist 200', async () => {
    const created = await createSeries(REQUEST);
    const read = await fetchSeries(created.series.id);
    expect(lastCall().path).toBe(`/api/v1/booking-series/${created.series.id}`);
    expect(read.occurrences).toHaveLength(4);

    const from = viennaTime(2026, 11, 24, 11);
    const result = await cancelSeries(created.series.id, from);
    expect(lastCall()).toMatchObject({
      method: 'DELETE',
      path: `/api/v1/booking-series/${created.series.id}?from=2026-11-24T10%3A00%3A00.000Z`,
    });
    expect(result.cancelledBookingIds).toHaveLength(2);
    expect(result.series.status).toBe('ACTIVE');
    expect(result.series.remaining).toBe(2);

    const all = await cancelSeries(created.series.id);
    expect(lastCall().path).toBe(`/api/v1/booking-series/${created.series.id}`);
    expect(all.cancelledBookingIds).toHaveLength(2);
    expect(all.series.status).toBe('CANCELLED');
    expect((await cancelSeries(created.series.id)).cancelledBookingIds).toEqual([]);
  });

  it('Ersatz wie das Backend: Zeitpunkte der Serie ohne Bruchteile, automatisch storniert bleibt', async () => {
    vi.setSystemTime(new Date(NOW.getTime() + 123));
    const created = await createSeries(REQUEST);
    expect(created.series.createdAt).toBe('2026-11-09T08:50:00Z');

    // Wie nach dem Auto-Storno (den es im Ersatz nicht gibt): Stornieren ändert den Status nicht mehr
    const stored = store.series.find((entry) => entry.id === created.series.id)!;
    stored.status = 'AUTO_CANCELLED';
    stored.endedAt = NOW;
    const result = await cancelSeries(created.series.id);
    expect(result.cancelledBookingIds).toHaveLength(4);
    expect(result.series.status).toBe('AUTO_CANCELLED');
    expect(result.series.remaining).toBe(0);
  });

  it('Ersatz wie das Backend: Stornieren setzt endedAt ohne Bruchteile', async () => {
    const created = await createSeries(REQUEST);
    vi.setSystemTime(new Date(NOW.getTime() + 60_456));
    const result = await cancelSeries(created.series.id);
    expect(result.series.status).toBe('CANCELLED');
    expect(result.series.endedAt).toBe('2026-11-09T08:51:00Z');
  });

  it('Ersatz wie das Backend: unlesbarer Body oder Parameter ist 400 mit dem Titel „Bad Request“', async () => {
    const headers = {
      Authorization: `Bearer token-${users.USER.id}`,
      'Content-Type': 'application/json',
    };
    const body = JSON.stringify({ ...REQUEST, rhythm: 'MONTHLY' });
    const responses = await Promise.all([
      fetch('/api/v1/booking-series/preview', { method: 'POST', headers, body: '{"roomId": ' }),
      fetch('/api/v1/booking-series', { method: 'POST', headers, body }),
      fetch('/api/v1/booking-series/abc', { headers }),
      fetch('/api/v1/booking-series/1?from=gestern', { method: 'DELETE', headers }),
    ]);
    const problems = await Promise.all(
      responses.map(async (response) => {
        const problem = (await response.json()) as { title?: string; detail: string };
        return [response.status, problem.title, problem.detail];
      }),
    );
    expect(problems).toEqual([
      [400, 'Bad Request', 'Failed to read request'],
      [400, 'Bad Request', 'Failed to read request'],
      [400, 'Bad Request', "Failed to convert 'id' with value: 'abc'"],
      // Text wie das Backend (Spring, gemessen am 08.11.) und `series.cjs`
      [400, 'Bad Request', "Failed to convert 'from' with value: 'gestern'"],
    ]);
  });

  it('seriesNothingFree erkennt nur die 409 SERIES_NOTHING_FREE mit Terminen', () => {
    const occurrences = [
      { number: 1, start: 'a', end: 'b', status: 'TAKEN', reason: 'ROOM_TAKEN', message: 'm' },
    ];
    expect(
      seriesNothingFree(new ApiError(409, { code: 'SERIES_NOTHING_FREE', occurrences })),
    ).toEqual(occurrences);
    expect(seriesNothingFree(new ApiError(409, { code: 'ROOM_TAKEN' }))).toBeUndefined();
    // Auch mit Terminen: nur der Code SERIES_NOTHING_FREE zählt
    expect(
      seriesNothingFree(new ApiError(409, { code: 'ROOM_TAKEN', occurrences })),
    ).toBeUndefined();
    expect(
      seriesNothingFree(new ApiError(409, { code: 'SERIES_NOTHING_FREE', occurrences: 'x' })),
    ).toBeUndefined();
    expect(seriesNothingFree(new ApiError(400, { code: 'SERIES_NOTHING_FREE' }))).toBeUndefined();
    expect(seriesNothingFree(new Error('weg'))).toBeUndefined();
  });

  it('Schlüssel der Vorschau liegt unter den Buchungen und wird nach Änderungen neu geladen', () => {
    const key = seriesKeys.preview(REQUEST, 'building:1');
    expect(key.slice(0, bookingKeys.all.length)).toEqual([...bookingKeys.all]);
    expect(key).toContain('WEEKLY');
    expect(key).toContain('2026-12-01');
    expect(key).toContain('building:1');
    expect(seriesKeys.preview(REQUEST, 'remote')).not.toEqual(key);
    const client = new QueryClient();
    const spy = vi.spyOn(client, 'invalidateQueries');
    refreshAfterBookingChange(client);
    expect(spy.mock.calls.map(([filters]) => filters?.queryKey)).toContainEqual(bookingKeys.all);
  });
});
