import { afterEach, describe, expect, it, vi } from 'vitest';
import { API_TIMEOUT_MS, apiFetch } from '@/api/client';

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

  it('behält ein eigenes Signal der aufrufenden Stelle (Türanzeige, Anmeldung)', async () => {
    const timeoutSpy = vi.spyOn(AbortSignal, 'timeout');
    const fetchMock = hangingFetch();
    vi.stubGlobal('fetch', fetchMock);
    const own = new AbortController();

    const request = apiFetch('/me', { signal: own.signal });
    expect(timeoutSpy).not.toHaveBeenCalled();
    expect(fetchMock.mock.calls[0]?.[1]?.signal).toBe(own.signal);
    own.abort(new DOMException('abgebrochen', 'AbortError'));

    await expect(request).rejects.toMatchObject({ name: 'AbortError' });
  });
});
