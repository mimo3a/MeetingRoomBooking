import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError, setUnauthorizedHandler } from '@/api/client';
import { apiFetchFile, filenameFrom } from '@/api/file';
import { tokenStore } from '@/auth/tokenStore';

describe('filenameFrom', () => {
  it.each([
    [
      'attachment; filename="statistik_2026-09-01_2026-11-04.csv"',
      'statistik_2026-09-01_2026-11-04.csv',
    ],
    ['attachment; filename=statistik.csv', 'statistik.csv'],
    ["attachment; filename*=UTF-8''Statistik%20M%C3%A4rz.csv", 'Statistik März.csv'],
    ['attachment; filename="../../etc/passwd"', 'passwd'],
    ['attachment; filename="C:\\temp\\x.csv"', 'x.csv'],
    ['attachment', null],
    ['attachment; filename=""', null],
  ])('liest aus „%s“ den Namen %s', (header, name) => {
    expect(filenameFrom(header)).toBe(name);
  });

  it('nimmt ohne Kopfzeile keinen Namen', () => {
    expect(filenameFrom(null)).toBeNull();
  });
});

describe('apiFetchFile', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    setUnauthorizedHandler(null);
    tokenStore.clear();
  });

  it('schickt den Token mit und liefert Inhalt und Namen der Datei', async () => {
    tokenStore.set('token-1');
    const fetchMock = vi.fn(
      async () =>
        new Response('\ufeffa;b\r\n', {
          headers: { 'Content-Disposition': 'attachment; filename="x.csv"' },
        }),
    );
    vi.stubGlobal('fetch', fetchMock);

    const file = await apiFetchFile('/admin/stats/export.csv?from=2026-11-01', 'text/csv');

    expect(file.filename).toBe('x.csv');
    // BOM (3 Byte) und fünf Zeichen: Der Inhalt kommt unverändert, mit BOM für Excel
    expect(file.blob.size).toBe(8);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('/api/v1/admin/stats/export.csv?from=2026-11-01');
    expect(new Headers(init.headers).get('Authorization')).toBe('Bearer token-1');
    expect(new Headers(init.headers).get('Accept')).toBe('text/csv, application/problem+json');
  });

  it('wirft Fehler als ApiError mit Problem Details und meldet bei 401 ab', async () => {
    tokenStore.set('token-1');
    const onUnauthorized = vi.fn();
    setUnauthorizedHandler(onUnauthorized);
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(JSON.stringify({ detail: 'abgelaufen' }), { status: 401 })),
    );

    const error = await apiFetchFile('/admin/stats/export.csv', 'text/csv').catch((e) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 401, body: { detail: 'abgelaufen' } });
    expect(onUnauthorized).toHaveBeenCalledOnce();
  });

  it('meldet nicht ab, wenn inzwischen ein anderes Token gilt', async () => {
    tokenStore.set('token-alt');
    const onUnauthorized = vi.fn();
    setUnauthorizedHandler(onUnauthorized);
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        tokenStore.set('token-neu');
        return new Response('', { status: 401 });
      }),
    );

    await expect(apiFetchFile('/admin/stats/export.csv', 'text/csv')).rejects.toBeInstanceOf(
      ApiError,
    );
    expect(onUnauthorized).not.toHaveBeenCalled();
  });
});
