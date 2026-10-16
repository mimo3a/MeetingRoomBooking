import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import type { Mock } from 'vitest';
import { App } from '@/App';
import { AuthProvider } from '@/auth/AuthContext';
import { tokenStore } from '@/auth/tokenStore';
import { documentTitleFor, pageTitleFor } from '@/navigation';
import { DisplayPage } from '@/pages/DisplayPage';
import {
  displayRoom,
  installFakeApi,
  json,
  networkError,
  rooms,
  users,
  type FakeApiOverrides,
} from '@/test/fakeApi';
import { viennaTime } from '@/lib/zone';
import { wholeText } from '@/test/text';

type FetchMock = Mock<(input: RequestInfo | URL, init?: RequestInit) => Promise<Response>>;

/** Abrufe der Türanzeige (ohne `/me` und Ähnliches). */
function displayCalls(fetchMock: FetchMock) {
  return fetchMock.mock.calls.filter(([input]) => String(input).includes('/display/rooms/'));
}

function LocationProbe() {
  return <p data-testid="location">{useLocation().pathname}</p>;
}

/** Nur die Türanzeige, wie in App.tsx unter `display/*`. */
function renderDisplay(path: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="display/*" element={<DisplayPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

/** Die ganze App mit Anmeldung, wie im Browser. */
function renderApp(path: string) {
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <AuthProvider>
        <MemoryRouter initialEntries={[path]}>
          <App />
          <LocationProbe />
        </MemoryRouter>
      </AuthProvider>
    </QueryClientProvider>,
  );
}

/** Der Statusblock (Live-Region) der Anzeige, sobald sie geladen ist. */
function statusBlock(): Promise<HTMLElement> {
  return waitFor(() => {
    const block = screen
      .queryAllByRole('status')
      .find((element) =>
        /^(Frei|Reserviert|Belegt|Geschlossen|Unbekannt)/.test(element.textContent ?? ''),
      );
    if (!block) throw new Error('Die Anzeige zeigt noch keinen Status.');
    return block;
  });
}

/** Ab dem zweiten Abruf antwortet der Server mit `answer`. */
function afterFirst(answer: () => Response | Promise<Response>): FakeApiOverrides {
  let calls = 0;
  return {
    other: ({ url }) => {
      if (!url.pathname.includes('/display/rooms/')) return undefined;
      calls += 1;
      return calls === 1 ? undefined : answer();
    },
  };
}

describe('DisplayPage', () => {
  let fetchMock: FetchMock;

  beforeEach(() => {
    // Mittwoch, 14. Oktober 2026, 10:42
    vi.useFakeTimers({ shouldAdvanceTime: true, now: viennaTime(2026, 10, 14, 10, 42) });
    fetchMock = installFakeApi() as FetchMock;
    tokenStore.clear();
    vi.stubGlobal('scrollTo', vi.fn());
    document.title = 'MCI Raumbuchung';
  });

  afterEach(() => {
    cleanup();
    vi.runOnlyPendingTimers();
    vi.useRealTimers();
    vi.unstubAllGlobals();
    tokenStore.clear();
  });

  it('nennt bei einem Stockwerk ohne Namen nur das Gebäude, ohne hängendes Komma', async () => {
    renderDisplay('/display/41');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'IV-0.01 Altbau Salon' }),
    ).toBeInTheDocument();
    expect(screen.getByText('MCI IV', { exact: true })).toBeInTheDocument();
  });

  it('nennt nach Schluss in der Legende kein „Jetzt“, die Linie liegt nicht mehr auf der Leiste', async () => {
    // Mittwoch 23:30: Die Leiste zeigt den Tag bis 22 Uhr, die Jetzt-Linie fehlt
    vi.setSystemTime(viennaTime(2026, 10, 14, 23, 30));
    renderDisplay('/display/11');

    expect(await statusBlock()).toHaveTextContent('Geschlossen');
    expect(screen.getByRole('group', { name: 'Belegung heute' })).toBeInTheDocument();
    expect(screen.getByRole('list', { name: 'Legende' })).not.toHaveTextContent('Jetzt');
  });

  it('zeigt einen freien Raum groß mit Zeit, nächster Buchung und dem Tag', async () => {
    renderDisplay('/display/11');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'I-1.04 Meeting' }),
    ).toBeInTheDocument();
    expect(screen.getByText(wholeText('MCI I, 1. Obergeschoss'))).toBeInTheDocument();
    const status = await statusBlock();
    expect(status).toHaveTextContent('Frei');
    expect(status).toHaveTextContent('bis 13:00');
    // Ampel als Fläche über die ganze Breite
    expect(status.closest('section')).toHaveAttribute('data-tone', 'free');
    expect(screen.getByText(/^Nächste Buchung/)).toHaveTextContent(
      'Nächste Buchung 13:00 bis 14:00',
    );

    // Der Tag als Leiste: Blöcke mit Namen, die eigene Buchung aus der Timeline ist hier fremd
    const day = screen.getByRole('group', { name: 'Belegung heute' });
    expect(day).toContainElement(screen.getByRole('img', { name: 'Vorbei 08:00 bis 09:30' }));
    expect(screen.getByRole('img', { name: 'Reserviert 13:00 bis 14:00' })).toBeInTheDocument();
    expect(screen.queryByText(/Deine Buchung/)).not.toBeInTheDocument();
    expect(screen.getByRole('list', { name: 'Legende' })).toHaveTextContent(
      'ReserviertVorbeiJetzt',
    );

    // Den Titel setzt der Rahmen der App (RouteAnnouncer), geprüft unten mit der ganzen App
    // Keine Bedienelemente: die Anzeige hängt an der Tür
    expect(screen.queryAllByRole('button')).toHaveLength(0);
    expect(screen.queryAllByRole('link')).toHaveLength(0);
  });

  it('fragt ohne Token, auch wenn auf dem Gerät jemand angemeldet ist', async () => {
    tokenStore.set(`token-${users.ADMIN.id}`);
    renderDisplay('/display/11');
    await statusBlock();

    const [call] = displayCalls(fetchMock);
    expect(String(call?.[0])).toMatch(/\/api\/v1\/display\/rooms\/11$/);
    expect(new Headers(call?.[1]?.headers).has('Authorization')).toBe(false);
  });

  it('zeigt einen belegten Raum mit dem Ende der Buchung', async () => {
    renderDisplay('/display/12');

    const status = await statusBlock();
    expect(status).toHaveTextContent('Belegt');
    expect(status).toHaveTextContent('bis 12:00');
    expect(status.closest('section')).toHaveAttribute('data-tone', 'occupied');
    expect(screen.getByText(/^Nächste Buchung/)).toHaveTextContent(
      'Nächste Buchung 13:00 bis 15:00',
    );
  });

  it('zeigt eine laufende Reservierung mit der Frist für den Check-in', async () => {
    vi.setSystemTime(viennaTime(2026, 10, 14, 10, 32));
    renderDisplay('/display/41');

    const status = await statusBlock();
    expect(status).toHaveTextContent('Reserviert');
    expect(status).toHaveTextContent('bis 11:30');
    expect(status).toHaveTextContent('Check-in bis 10:35, sonst wird der Raum frei.');
    expect(status.closest('section')).toHaveAttribute('data-tone', 'reserved');
  });

  it('sagt nach Schluss „Geschlossen“ und wann der Raum wieder öffnet', async () => {
    vi.setSystemTime(viennaTime(2026, 10, 14, 22, 30));
    renderDisplay('/display/11');

    const status = await statusBlock();
    expect(status).toHaveTextContent('Geschlossen');
    expect(status).toHaveTextContent('öffnet morgen um 07:00');
    expect(status.closest('section')).toHaveAttribute('data-tone', 'closed');
  });

  it('sagt an einem geschlossenen Tag, dass heute zu ist', async () => {
    // Sonntag, 18. Oktober: keine Öffnungszeit, Montag wieder offen
    vi.setSystemTime(viennaTime(2026, 10, 18, 12, 0));
    renderDisplay('/display/11');

    const status = await statusBlock();
    expect(status).toHaveTextContent('Geschlossenöffnet morgen um 07:00');
    expect(screen.getByText('Heute geschlossen.')).toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'Belegung heute' })).not.toBeInTheDocument();
  });

  it('sagt an einem geschlossenen Tag ohne Buchung nicht noch „Keine weiteren Buchungen“', async () => {
    vi.setSystemTime(viennaTime(2026, 10, 18, 12, 0));
    const sunday = { ...displayRoom(rooms[0]!), nextStart: null, nextEnd: null };
    fetchMock = installFakeApi({
      other: ({ url }) =>
        url.pathname.includes('/display/rooms/') ? json(200, sunday) : undefined,
    }) as FetchMock;
    renderDisplay('/display/11');

    await statusBlock();
    expect(screen.getByText('Heute geschlossen.')).toBeInTheDocument();
    // Dasselbe zweimal gesagt: darunter steht schon „Heute geschlossen.“
    expect(screen.queryByText('Keine weiteren Buchungen')).not.toBeInTheDocument();
  });

  it('zeigt für einen unbekannten Raum eine klare Meldung und fragt nicht zweimal', async () => {
    renderDisplay('/display/999');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Diesen Raum gibt es nicht' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('Prüfe die Nummer am Ende der Adresse.');
    expect(displayCalls(fetchMock)).toHaveLength(1);
  });

  it.each(['/display/abc', '/display/0', '/display/11/x', '/display'])(
    'erkennt eine falsche Adresse (%s) ohne Anfrage',
    async (path) => {
      renderDisplay(path);

      expect(
        await screen.findByRole('heading', { name: 'Diesen Raum gibt es nicht' }),
      ).toBeInTheDocument();
      expect(displayCalls(fetchMock)).toHaveLength(0);
    },
  );

  it.each([
    ['ohne Verbindung', networkError, 'Keine Verbindung zum Server'],
    ['bei einem Serverfehler', () => json(500, {}), 'Der Server antwortet gerade nicht'],
  ])('sagt %s beim ersten Laden, dass es gleich wieder versucht', async (_, answer, title) => {
    installFakeApi({
      other: ({ url }) => (url.pathname.includes('/display/rooms/') ? answer() : undefined),
    });
    renderDisplay('/display/11');
    // Erst nach der einen Wiederholung (eine Sekunde später) gilt das Laden als gescheitert
    await act(() => vi.advanceTimersByTimeAsync(1_500));

    expect(await screen.findByRole('heading', { name: title })).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('alle 15 Sekunden erneut');
  });

  it('fragt alle 15 Sekunden nach und zeigt einen neuen Status', async () => {
    const room = rooms.find((candidate) => candidate.id === 11)!;
    fetchMock = installFakeApi(
      afterFirst(() =>
        json(200, {
          ...displayRoom(room),
          status: 'OCCUPIED',
          currentStart: viennaTime(2026, 10, 14, 10, 40).toISOString(),
          currentEnd: viennaTime(2026, 10, 14, 12, 0).toISOString(),
        }),
      ),
    ) as FetchMock;
    renderDisplay('/display/11');
    expect(await statusBlock()).toHaveTextContent('Frei');
    expect(displayCalls(fetchMock)).toHaveLength(1);

    await act(() => vi.advanceTimersByTimeAsync(14_000));
    expect(displayCalls(fetchMock)).toHaveLength(1);
    await act(() => vi.advanceTimersByTimeAsync(1_500));
    expect(displayCalls(fetchMock)).toHaveLength(2);

    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Belegtbis 12:00'));
  });

  it('behält bei gescheiterter Aktualisierung den letzten Stand und sagt, von wann er ist', async () => {
    let online = true;
    fetchMock = installFakeApi(
      afterFirst(() => (online ? json(200, displayRoom(rooms[0]!)) : networkError())),
    ) as FetchMock;
    online = false;
    renderDisplay('/display/11');
    expect(await statusBlock()).toHaveTextContent('Frei');

    // Abruf nach 15 Sekunden scheitert, die eine Wiederholung nach einer Sekunde auch
    await act(() => vi.advanceTimersByTimeAsync(15_000));
    await act(() => vi.advanceTimersByTimeAsync(1_500));

    const status = await statusBlock();
    expect(status).toHaveTextContent('Frei');
    expect(status).toHaveTextContent('bis 13:00');
    expect(status).toHaveTextContent('Stand 10:42, keine Verbindung');

    // Ist die Verbindung wieder da, verschwindet der Hinweis beim nächsten Abruf
    online = true;
    await act(() => vi.advanceTimersByTimeAsync(15_000));
    await waitFor(() => expect(status).not.toHaveTextContent('keine Verbindung'));
  });

  it('sagt nach fünf Minuten ohne Verbindung „Unbekannt“ statt eines alten Status', async () => {
    let online = false;
    fetchMock = installFakeApi(
      afterFirst(() => (online ? json(200, displayRoom(rooms[0]!)) : networkError())),
    ) as FetchMock;
    renderDisplay('/display/11');
    expect(await statusBlock()).toHaveTextContent('Frei');

    await act(() => vi.advanceTimersByTimeAsync(5 * 60_000));

    const status = await statusBlock();
    expect(status).toHaveTextContent('Unbekanntseit 10:42');
    expect(status).toHaveTextContent('Ob der Raum frei ist, zeigt die App.');
    expect(status).not.toHaveTextContent('Frei');
    expect(status.closest('section')).toHaveAttribute('data-tone', 'unknown');
    // Auch die nächste Buchung und der Tag sind ohne Verbindung nicht sicher
    expect(screen.queryByText(/^Nächste Buchung/)).not.toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'Belegung heute' })).not.toBeInTheDocument();
    expect(screen.getByText('Die Belegung ist gerade nicht bekannt.')).toBeInTheDocument();

    online = true;
    await act(() => vi.advanceTimersByTimeAsync(15_000));
    await waitFor(() => expect(status.closest('section')).toHaveAttribute('data-tone', 'free'));
  });

  it('fragt mit Zeitlimit, damit eine hängende Verbindung die Abrufe nicht aufhält', async () => {
    renderDisplay('/display/11');
    await statusBlock();

    expect(displayCalls(fetchMock)[0]?.[1]?.signal).toBeInstanceOf(AbortSignal);
  });

  it('fragt im Hintergrund nicht nach und beim Zurückkommen sofort', async () => {
    const visibility = vi.spyOn(document, 'visibilityState', 'get');
    renderDisplay('/display/11');
    await statusBlock();
    expect(displayCalls(fetchMock)).toHaveLength(1);

    visibility.mockReturnValue('hidden');
    act(() => {
      window.dispatchEvent(new Event('visibilitychange'));
    });
    await act(() => vi.advanceTimersByTimeAsync(60_000));
    expect(displayCalls(fetchMock)).toHaveLength(1);

    visibility.mockReturnValue('visible');
    act(() => {
      window.dispatchEvent(new Event('visibilitychange'));
    });
    await waitFor(() => expect(displayCalls(fetchMock)).toHaveLength(2));
    await act(() => vi.advanceTimersByTimeAsync(15_000));
    expect(displayCalls(fetchMock)).toHaveLength(3);
    visibility.mockRestore();
  });

  it('fragt beim Zurückkommen und wenn das Netz wieder da ist sofort nach', async () => {
    renderDisplay('/display/11');
    await statusBlock();
    expect(displayCalls(fetchMock)).toHaveLength(1);

    act(() => {
      window.dispatchEvent(new Event('visibilitychange'));
    });
    await waitFor(() => expect(displayCalls(fetchMock)).toHaveLength(2));

    act(() => {
      window.dispatchEvent(new Event('offline'));
      window.dispatchEvent(new Event('online'));
    });
    await waitFor(() => expect(displayCalls(fetchMock)).toHaveLength(3));
  });

  it('läuft in der App ohne Anmeldung und ohne Weiterleitung zum Login', async () => {
    renderApp('/display/11');

    expect(await statusBlock()).toHaveTextContent('Frei');
    expect(screen.getByTestId('location')).toHaveTextContent('/display/11');
    expect(screen.queryByRole('heading', { name: 'Anmelden' })).not.toBeInTheDocument();
    // Kein Header und keine Navigation der App
    expect(screen.queryByRole('banner')).not.toBeInTheDocument();
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
  });

  it('meldet bei einem 401 der Türanzeige niemanden ab und bleibt auf der Seite', async () => {
    const token = `token-${users.USER.id}`;
    tokenStore.set(token);
    fetchMock = installFakeApi({
      other: ({ url }) => (url.pathname.includes('/display/rooms/') ? json(401, {}) : undefined),
    }) as FetchMock;
    renderApp('/display/11');

    expect(
      await screen.findByRole('heading', { name: 'Der Server antwortet gerade nicht' }),
    ).toBeInTheDocument();
    expect(screen.getByTestId('location')).toHaveTextContent('/display/11');
    expect(tokenStore.get()).toBe(token);
    expect(new Headers(displayCalls(fetchMock)[0]?.[1]?.headers).has('Authorization')).toBe(false);
  });

  it('behält den Raum im Titel, auch wenn die Anmeldung erst nach dem Laden kommt', async () => {
    // Auf dem Gerät ist jemand angemeldet; /me antwortet erst, als die Anzeige schon steht
    tokenStore.set(`token-${users.USER.id}`);
    installFakeApi({
      me: async () => {
        await new Promise((resolve) => setTimeout(resolve, 2_000));
        return undefined;
      },
    });
    renderApp('/display/11');
    await statusBlock();
    expect(document.title).toBe('Türanzeige I-1.04 Meeting – MCI Raumbuchung');

    // Mit der Rolle setzte der Rahmen der App den Titel ohne Raum, bis zum nächsten Abruf
    await act(() => vi.advanceTimersByTimeAsync(2_500));
    expect(document.title).toBe('Türanzeige I-1.04 Meeting – MCI Raumbuchung');
  });

  it('heißt in der Titeltabelle „Türanzeige“, auch wenn der Server beim Start nicht antwortet', () => {
    expect(pageTitleFor('/display/11')).toBe('Türanzeige');
    expect(pageTitleFor('/display/11', 'STUDENT', true)).toBe('Türanzeige');
    expect(documentTitleFor('/display')).toBe('Türanzeige – MCI Raumbuchung');
  });

  it('hält den Bildschirm wach, solange die Anzeige offen ist', async () => {
    const release = vi.fn(async () => undefined);
    const request = vi.fn(async () => ({ released: false, release }));
    Object.defineProperty(navigator, 'wakeLock', { value: { request }, configurable: true });
    try {
      const view = renderDisplay('/display/11');
      await statusBlock();

      expect(request).toHaveBeenCalledWith('screen');
      view.unmount();
      expect(release).toHaveBeenCalled();
    } finally {
      Reflect.deleteProperty(navigator, 'wakeLock');
    }
  });
});
