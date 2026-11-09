import { afterEach, describe, expect, it, vi } from 'vitest';
import { API_TIMEOUT_MS, apiFetch, retryOnceUnlessTimeout } from '@/api/client';
import { fetchBuildings } from '@/api/rooms';
import { clearNetworkChoice, forgetActiveBuildings, saveNetworkChoice } from '@/booking/network';

/** fetch, das nie antwortet, aber wie der Browser beim Abbruch des Signals scheitert. */
function hangingFetch() {
  return vi.fn((_url: string, init?: RequestInit) => {
    return new Promise<Response>((_resolve, reject) => {
      init?.signal?.addEventListener('abort', () => reject(init.signal!.reason));
    });
  });
}

describe('apiFetch', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('bricht eine hängende Anfrage nach dem Zeitlimit ab, statt ewig zu laden', async () => {
    const timeout = new AbortController();
    const timeoutSpy = vi.spyOn(AbortSignal, 'timeout').mockReturnValue(timeout.signal);
    vi.stubGlobal('fetch', hangingFetch());

    const request = apiFetch('/rooms');
    expect(timeoutSpy).toHaveBeenCalledWith(API_TIMEOUT_MS);
    timeout.abort(new DOMException('Zeitlimit', 'TimeoutError'));

    await expect(request).rejects.toMatchObject({ name: 'TimeoutError' });
  });

  it('wiederholt eine Abfrage nach dem Zeitlimit nicht, sonst einmal (Fehler nach 20 s statt 41 s)', () => {
    const timeout = new DOMException('Zeitlimit', 'TimeoutError');
    expect(retryOnceUnlessTimeout(0, timeout)).toBe(false);
    expect(retryOnceUnlessTimeout(0, new TypeError('Failed to fetch'))).toBe(true);
    expect(retryOnceUnlessTimeout(1, new TypeError('Failed to fetch'))).toBe(false);
  });

  it('behält ein eigenes Signal der aufrufenden Stelle (Türanzeige, Anmeldung, TanStack Query)', async () => {
    vi.stubGlobal('fetch', hangingFetch());
    const own = new AbortController();

    const request = apiFetch('/me', { signal: own.signal });
    own.abort(new DOMException('abgebrochen', 'AbortError'));

    await expect(request).rejects.toMatchObject({ name: 'AbortError' });
  });

  it('bricht auch mit eigenem Signal nach dem Zeitlimit ab (INT-25: Vorschau der Alternativen)', async () => {
    const timeout = new AbortController();
    const timeoutSpy = vi.spyOn(AbortSignal, 'timeout').mockReturnValue(timeout.signal);
    vi.stubGlobal('fetch', hangingFetch());
    // Wie TanStack Query: ein Signal, das nur beim Verwerfen der Abfrage abbricht
    const own = new AbortController();

    const request = apiFetch('/bookings/alternatives', { signal: own.signal });
    expect(timeoutSpy).toHaveBeenCalledWith(API_TIMEOUT_MS);
    timeout.abort(new DOMException('Zeitlimit', 'TimeoutError'));

    await expect(request).rejects.toMatchObject({ name: 'TimeoutError' });
    expect(own.signal.aborted).toBe(false);
  });

  // INT-29: der simulierte Standort geht mit jeder Anfrage als Header an den Server
  describe('Header X-Simulated-Location', () => {
    function answering(body: unknown = {}) {
      return vi.fn<(url: string, init?: RequestInit) => Promise<Response>>(
        async () => new Response(JSON.stringify(body), { status: 200 }),
      );
    }
    const sent = (fetchMock: ReturnType<typeof answering>, call = -1) =>
      new Headers(fetchMock.mock.calls.at(call)?.[1]?.headers).get('X-Simulated-Location');

    afterEach(() => {
      clearNetworkChoice();
      forgetActiveBuildings();
    });

    it('sagt ohne Wahl „remote“ (die App nimmt nie an, dass jemand vor Ort ist)', async () => {
      const fetchMock = answering();
      vi.stubGlobal('fetch', fetchMock);
      await apiFetch('/rooms');
      expect(sent(fetchMock)).toBe('remote');
      saveNetworkChoice('none');
      await apiFetch('/bookings', { method: 'POST', body: '{}' });
      expect(sent(fetchMock)).toBe('remote');
    });

    it('nennt nach der Simulation das Gebäude, an jeder Anfrage', async () => {
      const fetchMock = answering();
      vi.stubGlobal('fetch', fetchMock);
      saveNetworkChoice(4);
      await apiFetch('/me');
      await apiFetch('/bookings', { method: 'POST', body: '{}' });
      expect(sent(fetchMock, 0)).toBe('building:4');
      expect(sent(fetchMock, 1)).toBe('building:4');
    });

    it('sagt „remote“ für ein gewähltes Gebäude, das GET /buildings nicht mehr liefert', async () => {
      saveNetworkChoice(9);
      const fetchMock = answering([{ id: 1, name: 'MCI I' }]);
      vi.stubGlobal('fetch', fetchMock);
      await fetchBuildings();
      await apiFetch('/bookings', { method: 'POST', body: '{}' });
      expect(sent(fetchMock)).toBe('remote');
    });
  });
});
