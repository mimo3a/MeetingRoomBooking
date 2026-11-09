import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { ApiError, apiFetch, setUnauthorizedHandler } from '@/api/client';
import { tokenStore } from '@/auth/tokenStore';
import type { LoginResponse, User } from '@/auth/types';
import { AuthContext, type AuthContextValue } from '@/auth/useAuth';
import { clearNetworkChoice } from '@/booking/network';
import { push } from '@/notifications/push';

type SessionEnd = NonNullable<AuthContextValue['sessionEnd']>;

type AuthState =
  | { status: 'loading'; user: null }
  | { status: 'error'; user: null }
  | { status: 'anonymous'; user: null; sessionEnd: SessionEnd | null }
  | { status: 'authenticated'; user: User };

/** So lange darf `/me` beim Start brauchen. Danach gilt der Server als nicht erreichbar (`error`). */
const ME_TIMEOUT_MS = 10_000;

/** Ein 2xx allein reicht nicht: ein fremder Proxy oder ein Captive Portal antwortet auch mit 200. */
function isUser(value: unknown): value is User {
  return typeof value === 'object' && value !== null && typeof (value as User).role === 'string';
}

/**
 * Anmeldung für die ganze App. Beim Start wird ein vorhandenes Token über `/me` geprüft;
 * erst danach ist klar, ob jemand angemeldet ist (`status: 'loading'` bis dahin). Nur ein 401
 * verwirft das Token; antwortet der Server nicht oder nicht rechtzeitig, bleibt es erhalten
 * (`status: 'error'`, `retry()`).
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [state, setState] = useState<AuthState>(() =>
    tokenStore.get()
      ? { status: 'loading', user: null }
      : { status: 'anonymous', user: null, sessionEnd: null },
  );

  const endSession = useCallback(
    (sessionEnd: SessionEnd) => {
      // Erinnerungen dieses Geräts (INT-34): Wer sich abmeldet, bekommt keine mehr; das Token
      // geht mit, weil es gleich gelöscht ist. Läuft nur die Sitzung ab, bleiben sie.
      if (sessionEnd === 'logout') void push.releaseOnLogout(tokenStore.get());
      else push.reset();
      tokenStore.clear();
      queryClient.clear();
      // Der simulierte Standort gehört zur Person, deren Sitzung endet (INT-27, INT-29): auch wenn
      // sie abläuft, sonst übernähme die nächste Person im selben Tab „im Netz von MCI I“, ohne es
      // gewählt zu haben (die App nimmt nie an, dass jemand vor Ort ist). Nach dem Anmelden fragt
      // der Standort-Dialog dann neu, auch dieselbe Person.
      clearNetworkChoice();
      setState({ status: 'anonymous', user: null, sessionEnd });
    },
    [queryClient],
  );

  const logout = useCallback(() => endSession('logout'), [endSession]);

  useEffect(() => {
    setUnauthorizedHandler(() => endSession('expired'));
    return () => setUnauthorizedHandler(null);
  }, [endSession]);

  // Prüfung beim Start und nach retry(): läuft genau dann, wenn der Status auf 'loading' wechselt.
  const checking = state.status === 'loading';
  useEffect(() => {
    if (!checking) return;
    const startedWith = tokenStore.get();
    let cancelled = false;
    // Das Ergebnis gilt nur, solange dasselbe Token gespeichert ist (kein Login dazwischen).
    const stillCurrent = () => !cancelled && tokenStore.get() === startedWith;
    // Eine hängende Verbindung endet wie ein Netzfehler, statt beim Spinner zu bleiben. Browser
    // ohne AbortSignal.timeout warten wie bisher.
    apiFetch<unknown>('/me', { signal: AbortSignal.timeout?.(ME_TIMEOUT_MS) }).then(
      (user) => {
        if (!stillCurrent()) return;
        setState(
          isUser(user) ? { status: 'authenticated', user } : { status: 'error', user: null },
        );
      },
      (error: unknown) => {
        // Bei einem 401 hat der Handler aus client.ts die Sitzung meist schon beendet.
        if (!stillCurrent()) return;
        if (error instanceof ApiError && error.status === 401) endSession('expired');
        else setState({ status: 'error', user: null });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [checking, endSession]);

  const retry = useCallback(() => {
    setState((current) =>
      current.status === 'error' ? { status: 'loading', user: null } : current,
    );
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    // Ohne Token senden: ein 401 heißt hier „falsche Zugangsdaten“, nicht „Sitzung abgelaufen“.
    const response = await apiFetch<Partial<LoginResponse> | undefined>(
      '/auth/login',
      { method: 'POST', body: JSON.stringify({ email, password }) },
      { auth: false },
    );
    const accessToken = response?.accessToken;
    const user = response?.user;
    if (typeof accessToken !== 'string' || !accessToken || !isUser(user)) {
      // Wie ein 502: es kam eine Antwort, aber keine brauchbare.
      throw new ApiError(502, response);
    }
    tokenStore.set(accessToken);
    setState({ status: 'authenticated', user });
    return user;
  }, []);

  const updateSession = useCallback((next: { user: User; accessToken?: string }) => {
    // Inzwischen abgemeldet (etwa 401 auf eine andere Anfrage): kein Token speichern, das
    // niemandem mehr gehört
    if (!tokenStore.get()) return;
    if (next.accessToken) tokenStore.set(next.accessToken);
    setState((current) =>
      current.status === 'authenticated' ? { status: 'authenticated', user: next.user } : current,
    );
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      status: state.status,
      user: state.user,
      sessionEnd: state.status === 'anonymous' ? state.sessionEnd : null,
      login,
      logout,
      retry,
      updateSession,
      hasRole: (...roles) => state.user !== null && roles.includes(state.user.role),
    }),
    [state, login, logout, retry, updateSession],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
