import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { apiFetch } from '@/api/client';
import { AuthProvider } from '@/auth/AuthContext';
import { useAuth } from '@/auth/useAuth';
import { tokenStore } from '@/auth/tokenStore';
import { installFakeApi, json, networkError, users } from '@/test/fakeApi';

function wrapper({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={new QueryClient()}>
      <AuthProvider>{children}</AuthProvider>
    </QueryClientProvider>
  );
}

describe('useAuth', () => {
  beforeEach(() => {
    tokenStore.clear();
    installFakeApi();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('ist ohne Token sofort abgemeldet', () => {
    const { result } = renderHook(() => useAuth(), { wrapper });

    expect(result.current.status).toBe('anonymous');
    expect(result.current.user).toBeNull();
  });

  it('meldet mit richtigen Daten an und merkt sich das Token', async () => {
    const { result } = renderHook(() => useAuth(), { wrapper });

    await act(() => result.current.login('lena@demo.mci.local', 'demo1234'));

    expect(result.current.status).toBe('authenticated');
    expect(result.current.user).toEqual(users.USER);
    expect(result.current.hasRole('USER')).toBe(true);
    expect(result.current.hasRole('ADMIN')).toBe(false);
    expect(window.sessionStorage.getItem('mrb.token')).toBe('token-2');
  });

  it('lehnt ein falsches Passwort ab und bleibt abgemeldet', async () => {
    const { result } = renderHook(() => useAuth(), { wrapper });

    // Die Ablehnung im act abfangen: nur dann sind Zustandsänderungen danach auch gerendert
    await act(async () => {
      await expect(result.current.login('lena@demo.mci.local', 'falsch')).rejects.toMatchObject({
        status: 401,
      });
    });
    expect(result.current.status).toBe('anonymous');
    // Ein 401 ohne Token ist keine abgelaufene Sitzung
    expect(result.current.sessionEnd).toBeNull();
    expect(tokenStore.get()).toBeNull();
  });

  it('stellt die Anmeldung nach einem Reload über /me wieder her', async () => {
    tokenStore.set('token-1');

    const { result } = renderHook(() => useAuth(), { wrapper });

    expect(result.current.status).toBe('loading');
    await waitFor(() => expect(result.current.status).toBe('authenticated'));
    expect(result.current.user).toEqual(users.ADMIN);
  });

  it('verwirft ein ungültiges Token beim Start', async () => {
    tokenStore.set('abgelaufen');

    const { result } = renderHook(() => useAuth(), { wrapper });

    await waitFor(() => expect(result.current.status).toBe('anonymous'));
    expect(tokenStore.get()).toBeNull();
  });

  it('meldet ab und löscht das Token', async () => {
    const { result } = renderHook(() => useAuth(), { wrapper });
    await act(() => result.current.login('sara@demo.mci.local', 'demo1234'));

    act(() => result.current.logout());

    expect(result.current.status).toBe('anonymous');
    expect(window.sessionStorage.getItem('mrb.token')).toBeNull();
  });

  it('übernimmt nach dem Passwortwechsel das neue Token und den Namen', async () => {
    const { result } = renderHook(() => useAuth(), { wrapper });
    await act(() => result.current.login('sara@demo.mci.local', 'demo1234'));

    act(() =>
      result.current.updateSession({
        user: { ...users.STUDENT, name: 'Sara Neu' },
        accessToken: 'token-neu',
      }),
    );

    expect(tokenStore.get()).toBe('token-neu');
    expect(result.current.user?.name).toBe('Sara Neu');
  });

  it('speichert kein Token, wenn die Antwort auf den Passwortwechsel erst nach dem Abmelden kommt', async () => {
    const { result } = renderHook(() => useAuth(), { wrapper });
    await act(() => result.current.login('sara@demo.mci.local', 'demo1234'));
    act(() => result.current.logout());

    act(() => result.current.updateSession({ user: users.STUDENT, accessToken: 'token-spaet' }));

    expect(tokenStore.get()).toBeNull();
    expect(result.current.status).toBe('anonymous');
  });

  it('merkt sich, dass selbst abgemeldet wurde', async () => {
    const { result } = renderHook(() => useAuth(), { wrapper });
    expect(result.current.sessionEnd).toBeNull();
    await act(() => result.current.login('sara@demo.mci.local', 'demo1234'));
    expect(result.current.sessionEnd).toBeNull();

    act(() => result.current.logout());

    expect(result.current.sessionEnd).toBe('logout');
  });

  it('leert beim Abmelden den Abfrage-Cache', async () => {
    const queryClient = new QueryClient();
    const { result } = renderHook(() => useAuth(), {
      wrapper: ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={queryClient}>
          <AuthProvider>{children}</AuthProvider>
        </QueryClientProvider>
      ),
    });
    await act(() => result.current.login('sara@demo.mci.local', 'demo1234'));
    queryClient.setQueryData(['rooms'], [{ id: 1 }]);

    act(() => result.current.logout());

    expect(queryClient.getQueryData(['rooms'])).toBeUndefined();
  });

  it('meldet beim Start nach einem 401 ab und merkt sich, dass die Sitzung abgelaufen ist', async () => {
    tokenStore.set('abgelaufen');

    const { result } = renderHook(() => useAuth(), { wrapper });

    await waitFor(() => expect(result.current.status).toBe('anonymous'));
    expect(result.current.sessionEnd).toBe('expired');
    expect(window.sessionStorage.getItem('mrb.token')).toBeNull();
  });

  it('behält das Token, wenn /me beim Start mit 500 antwortet, und prüft mit retry erneut', async () => {
    tokenStore.set('token-1');
    let serverDown = true;
    installFakeApi({ me: () => (serverDown ? json(500, {}) : undefined) });

    const { result } = renderHook(() => useAuth(), { wrapper });

    await waitFor(() => expect(result.current.status).toBe('error'));
    expect(result.current.user).toBeNull();
    expect(result.current.sessionEnd).toBeNull();
    expect(window.sessionStorage.getItem('mrb.token')).toBe('token-1');

    serverDown = false;
    act(() => result.current.retry());

    expect(result.current.status).toBe('loading');
    await waitFor(() => expect(result.current.status).toBe('authenticated'));
    expect(result.current.user).toEqual(users.ADMIN);
  });

  it('behält das Token, wenn beim Start keine Verbindung besteht', async () => {
    tokenStore.set('token-1');
    installFakeApi({ me: networkError });

    const { result } = renderHook(() => useAuth(), { wrapper });

    await waitFor(() => expect(result.current.status).toBe('error'));
    expect(window.sessionStorage.getItem('mrb.token')).toBe('token-1');
  });

  it('wertet eine 2xx-Antwort von /me ohne Nutzer als Fehler und behält das Token', async () => {
    tokenStore.set('token-1');
    installFakeApi({ me: () => json(200, {}) });

    const { result } = renderHook(() => useAuth(), { wrapper });

    await waitFor(() => expect(result.current.status).toBe('error'));
    expect(result.current.user).toBeNull();
    expect(window.sessionStorage.getItem('mrb.token')).toBe('token-1');
  });

  it('gibt die Prüfung beim Start nach 10 s ohne Antwort auf und behält das Token', async () => {
    tokenStore.set('token-1');
    // Das Zeitlimit selbst gehört dem Browser; hier löst der Test es aus
    const timeLimit = new AbortController();
    const timeout = vi.spyOn(AbortSignal, 'timeout').mockReturnValue(timeLimit.signal);
    installFakeApi({
      me: ({ init }) =>
        new Promise<Response>((_, reject) => {
          init?.signal?.addEventListener('abort', () => reject(init?.signal?.reason));
        }),
    });

    const { result } = renderHook(() => useAuth(), { wrapper });
    expect(result.current.status).toBe('loading');
    expect(timeout).toHaveBeenCalledWith(10_000);

    act(() => timeLimit.abort(new DOMException('The operation timed out.', 'TimeoutError')));

    await waitFor(() => expect(result.current.status).toBe('error'));
    expect(result.current.sessionEnd).toBeNull();
    expect(window.sessionStorage.getItem('mrb.token')).toBe('token-1');
  });

  it('wiederholt die Prüfung nur im Status error', async () => {
    const fetchMock = installFakeApi();
    const { result } = renderHook(() => useAuth(), { wrapper });
    await act(() => result.current.login('lena@demo.mci.local', 'demo1234'));
    fetchMock.mockClear();

    act(() => result.current.retry());

    expect(result.current.status).toBe('authenticated');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('meldet bei einem 401 während der Sitzung ab und merkt sich, dass sie abgelaufen ist', async () => {
    const { result } = renderHook(() => useAuth(), { wrapper });
    await act(() => result.current.login('lena@demo.mci.local', 'demo1234'));
    installFakeApi({ other: () => json(401, {}) });

    await act(async () => {
      await expect(apiFetch('/rooms')).rejects.toMatchObject({ status: 401 });
    });

    expect(result.current.status).toBe('anonymous');
    expect(result.current.sessionEnd).toBe('expired');
    expect(tokenStore.get()).toBeNull();
  });

  it('bleibt bei einem 403 angemeldet: fehlende Rechte sind keine abgelaufene Sitzung', async () => {
    const { result } = renderHook(() => useAuth(), { wrapper });
    await act(() => result.current.login('sara@demo.mci.local', 'demo1234'));
    installFakeApi({ other: () => json(403, {}) });

    await act(async () => {
      await expect(apiFetch('/admin/rooms')).rejects.toMatchObject({ status: 403 });
    });

    expect(result.current.status).toBe('authenticated');
    expect(result.current.sessionEnd).toBeNull();
    expect(tokenStore.get()).toBe('token-4');
  });

  it.each([
    ['ohne Token', () => new Response('<html>Portal</html>', { status: 200 })],
    ['mit Token, aber ohne Nutzer', () => json(200, { accessToken: 'token-2' })],
  ])('lehnt eine 2xx-Antwort %s ab und bleibt abgemeldet', async (_, answer) => {
    installFakeApi({ login: answer });
    const { result } = renderHook(() => useAuth(), { wrapper });

    await expect(
      act(() => result.current.login('lena@demo.mci.local', 'demo1234')),
    ).rejects.toMatchObject({ name: 'ApiError', status: 502 });
    expect(result.current.status).toBe('anonymous');
    expect(result.current.sessionEnd).toBeNull();
    expect(window.sessionStorage.getItem('mrb.token')).toBeNull();
  });

  it('wertet ein falsches Passwort nicht als abgelaufene Sitzung, solange ein Token gespeichert ist', async () => {
    tokenStore.set('token-1');
    const fetchMock = installFakeApi({ me: () => json(500, {}) });
    const { result } = renderHook(() => useAuth(), { wrapper });
    await waitFor(() => expect(result.current.status).toBe('error'));

    await expect(
      act(() => result.current.login('lena@demo.mci.local', 'falsch')),
    ).rejects.toMatchObject({ status: 401 });

    const loginCall = fetchMock.mock.calls.find(([url]) => String(url).endsWith('/auth/login'));
    expect(new Headers(loginCall?.[1]?.headers).has('Authorization')).toBe(false);
    expect(result.current.status).toBe('error');
    expect(tokenStore.get()).toBe('token-1');
  });

  it.each([
    ['einen anderen Nutzer liefert', () => json(200, users.ADMIN)],
    ['mit 401 antwortet', () => json(401, {})],
    ['mit 500 antwortet', () => json(500, {})],
  ])('lässt eine neue Anmeldung stehen, wenn /me für das alte Token spät %s', async (_, late) => {
    tokenStore.set('token-1');
    let answerMe: (response: Response) => void = () => {};
    installFakeApi({ me: () => new Promise<Response>((resolve) => (answerMe = resolve)) });
    const { result } = renderHook(() => useAuth(), { wrapper });
    expect(result.current.status).toBe('loading');

    await act(() => result.current.login('sara@demo.mci.local', 'demo1234'));
    await act(async () => {
      answerMe(late());
      await new Promise((resolve) => setTimeout(resolve, 20));
    });

    expect(result.current.status).toBe('authenticated');
    expect(result.current.user).toEqual(users.STUDENT);
    expect(tokenStore.get()).toBe('token-4');
  });
});
