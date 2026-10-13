import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { AuthProvider } from '@/auth/AuthContext';
import { useAuth } from '@/auth/useAuth';
import { tokenStore } from '@/auth/tokenStore';
import { installFakeApi, users } from '@/test/fakeApi';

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

    await expect(
      act(() => result.current.login('lena@demo.mci.local', 'falsch')),
    ).rejects.toMatchObject({ status: 401 });
    expect(result.current.status).toBe('anonymous');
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
});
