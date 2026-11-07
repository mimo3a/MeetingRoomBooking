import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { apiFetch } from '@/api/client';
import { AuthProvider } from '@/auth/AuthContext';
import { tokenStore } from '@/auth/tokenStore';
import { useAuth } from '@/auth/useAuth';
import { installFakeApi, json } from '@/test/fakeApi';

// Erinnerungen dieses Geräts (INT-34): Was die Anmeldung beim Abmelden damit tut
const push = vi.hoisted(() => ({
  releaseOnLogout: vi.fn(async (token: string | null) => void token),
  reset: vi.fn(),
  tokenSeen: undefined as string | null | undefined,
}));
vi.mock('@/notifications/push', () => ({ push }));

function wrapper({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={new QueryClient()}>
      <AuthProvider>{children}</AuthProvider>
    </QueryClientProvider>
  );
}

describe('Anmeldung und Erinnerungen (INT-34)', () => {
  beforeEach(() => {
    tokenStore.clear();
    push.releaseOnLogout.mockClear();
    push.reset.mockClear();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('entfernt beim Abmelden die Subscription mit dem Token, das gleich gelöscht wird', async () => {
    installFakeApi();
    // Das Token muss noch da sein, wenn die Abmeldung der Erinnerungen startet
    push.releaseOnLogout.mockImplementationOnce(async () => {
      push.tokenSeen = tokenStore.get();
    });
    const { result } = renderHook(() => useAuth(), { wrapper });
    await act(() => result.current.login('lena@demo.mci.local', 'demo1234'));

    act(() => result.current.logout());

    expect(push.releaseOnLogout).toHaveBeenCalledWith('token-2');
    expect(push.tokenSeen).toBe('token-2');
    expect(push.reset).not.toHaveBeenCalled();
    expect(tokenStore.get()).toBeNull();
  });

  it('lässt die Subscription, wenn nur die Sitzung abläuft', async () => {
    installFakeApi({
      other: ({ url }) => (url.pathname.endsWith('/rooms') ? json(401, {}) : undefined),
    });
    const { result } = renderHook(() => useAuth(), { wrapper });
    await act(() => result.current.login('lena@demo.mci.local', 'demo1234'));

    await act(async () => {
      await apiFetch('/rooms').catch(() => undefined);
    });

    await waitFor(() => expect(result.current.sessionEnd).toBe('expired'));
    expect(push.reset).toHaveBeenCalled();
    expect(push.releaseOnLogout).not.toHaveBeenCalled();
  });
});
