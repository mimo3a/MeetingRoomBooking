import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import type { AppNotification } from '@/api/notifications';
import { tokenStore } from '@/auth/tokenStore';
import { AuthContext, type AuthContextValue } from '@/auth/useAuth';
import { viennaTime } from '@/lib/zone';
import { NotificationBell } from '@/notifications/NotificationBell';
import { PushContext } from '@/notifications/push';
import { createPushController } from '@/notifications/pushController';
import { PushOffer } from '@/notifications/PushSettings';
import { installFakeApi, json, users } from '@/test/fakeApi';
import {
  FAKE_PUBLIC_KEY,
  createFakeNotificationApi,
  createFakePushBrowser,
  fakeNotification,
  fakeSubscription,
} from '@/test/fakeNotificationApi';

/** Mittwoch, 28. Oktober 2026, 10:02 in Wien. */
const NOW = viennaTime(2026, 10, 28, 10, 2);
const LENA = users.USER;

const auth: AuthContextValue = {
  status: 'authenticated',
  user: LENA,
  sessionEnd: null,
  login: async () => LENA,
  logout: () => {},
  retry: () => {},
  updateSession: () => {},
  hasRole: (...roles) => roles.includes(LENA.role),
};

function Where() {
  const location = useLocation();
  return <p data-testid="adresse">{location.pathname + location.search}</p>;
}

interface Setup {
  items?: AppNotification[];
  device?: Parameters<typeof createFakePushBrowser>[0];
  enabled?: boolean;
  /**
   * Hält Antworten auf `GET /notifications` zurück, solange `hold` gesetzt ist: Sie tragen den
   * Stand vom Zeitpunkt der Anfrage, kommen aber erst, wenn das Versprechen erfüllt ist.
   */
  gate?: { hold: Promise<void> | null };
}

function renderBell({ items = [], device: deviceOptions, enabled = true, gate }: Setup = {}) {
  const store = createFakeNotificationApi({
    items,
    publicKey: enabled
      ? { enabled: true, publicKey: FAKE_PUBLIC_KEY }
      : { enabled: false, publicKey: null },
  });
  const fetchMock = installFakeApi({
    notifications: async (request) => {
      const hold = gate?.hold;
      const isList =
        request.url.pathname.endsWith('/notifications') &&
        (request.init?.method ?? 'GET') === 'GET';
      if (!hold || !isList) return store.handle(request);
      const snapshot = store.list();
      await hold;
      return json(200, snapshot);
    },
  });
  tokenStore.set(`token-${LENA.id}`);
  const device = createFakePushBrowser(deviceOptions);
  const controller = createPushController(device.browser, {
    publicKey: async () => store.publicKey,
    save: async (subscription) => {
      store.subscriptions.push(subscription);
    },
    remove: async () => {},
  });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <AuthContext.Provider value={auth}>
        <PushContext.Provider value={controller}>
          <MemoryRouter initialEntries={['/']}>
            <header>
              <NotificationBell />
            </header>
            <main id="main" tabIndex={-1}>
              <Where />
              <Routes>
                <Route path="/" element={<h1>Räume</h1>} />
                <Route path="/buchungen" element={<h1>Meine Buchungen</h1>} />
                <Route path="/raeume/:id" element={<h1>Raum</h1>} />
              </Routes>
              <PushOffer />
            </main>
          </MemoryRouter>
        </PushContext.Provider>
      </AuthContext.Provider>
    </QueryClientProvider>,
  );
  return { store, device, controller, fetchMock };
}

describe('Glocke im Header (INT-34)', () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true, now: NOW });
  });

  afterEach(() => {
    cleanup();
    vi.runOnlyPendingTimers();
    vi.useRealTimers();
    vi.unstubAllGlobals();
    tokenStore.clear();
  });

  it('nennt die Zahl der ungelesenen im Namen und zeigt sie am Icon', async () => {
    renderBell({
      items: [
        fakeNotification({ id: 1 }),
        fakeNotification({ id: 2 }),
        fakeNotification({ id: 3, read: true }),
      ],
    });

    const bell = await screen.findByRole('button', { name: 'Benachrichtigungen, 2 ungelesen' });
    expect(bell).toHaveAttribute('aria-haspopup', 'dialog');
    expect(bell).toHaveTextContent('2');
    // Die Zahl am Icon ist nur fürs Auge, der Name trägt sie
    expect(within(bell).getByText('2')).toHaveAttribute('aria-hidden', 'true');
  });

  it('hat ohne ungelesene keinen Zähler', async () => {
    renderBell({ items: [fakeNotification({ read: true })] });

    const bell = await screen.findByRole('button', { name: 'Benachrichtigungen' });
    expect(bell.textContent).toBe('');
  });

  it('zeigt die Liste, markiert beim Öffnen alles als gelesen und behält „Neu“, solange sie offen ist', async () => {
    const ui = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const { store } = renderBell({
      items: [
        fakeNotification({
          id: 1,
          title: 'Check-in nur noch bis 10:05',
          body: 'I-1.04 Meeting, 10:00–11:00. Ohne Check-in wird der Raum um 10:05 freigegeben.',
          url: '/buchungen?ansicht=aktuell',
          createdAt: viennaTime(2026, 10, 28, 10, 2).toISOString(),
        }),
        fakeNotification({
          id: 2,
          kind: 'ENDED',
          title: 'Schlüssel zurücklegen',
          body: 'Deine Buchung in II-1.07 Seminar ist um 17:00 zu Ende.',
          url: '/buchungen?ansicht=vergangen',
          createdAt: viennaTime(2026, 10, 27, 17, 0).toISOString(),
          read: true,
        }),
      ],
    });

    await ui.click(await screen.findByRole('button', { name: 'Benachrichtigungen, 1 ungelesen' }));

    const dialog = await screen.findByRole('dialog', { name: 'Benachrichtigungen' });
    const list = within(dialog).getByRole('list', { name: 'Benachrichtigungen' });
    const entries = within(list).getAllByRole('link');
    expect(entries.map((entry) => entry.textContent)).toEqual([
      'Check-in nur noch bis 10:05I-1.04 Meeting, 10:00–11:00. Ohne Check-in wird der Raum um 10:05 freigegeben.Neu, heute, 10:02',
      'Schlüssel zurücklegenDeine Buchung in II-1.07 Seminar ist um 17:00 zu Ende.gestern, 17:00',
    ]);
    expect(entries[0]).toHaveAttribute('href', '/buchungen?ansicht=aktuell');

    await waitFor(() => expect(store.readCalls).toBe(1));
    expect(
      await screen.findByRole('button', { name: 'Benachrichtigungen', hidden: true }),
    ).toBeInTheDocument();
    // Gelesen, aber „Neu“ bleibt stehen, bis die Liste zu ist
    expect(entries[0]).toHaveTextContent('Neu, heute, 10:02');
  });

  it('bleibt nach dem Öffnen bei null ungelesenen, auch wenn eine ältere Abfrage später ankommt', async () => {
    const ui = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const gate: { hold: Promise<void> | null } = { hold: null };
    const { store } = renderBell({ items: [fakeNotification({ id: 1 })], gate });
    await screen.findByRole('button', { name: 'Benachrichtigungen, 1 ungelesen' });

    // Das Polling fragt, die Antwort (noch 1 ungelesen) hängt; währenddessen öffnet man die Liste
    let release: () => void = () => {};
    gate.hold = new Promise((resolve) => {
      release = resolve;
    });
    await act(() => vi.advanceTimersByTimeAsync(30_000));
    await ui.click(screen.getByRole('button', { name: 'Benachrichtigungen, 1 ungelesen' }));
    await waitFor(() => expect(store.readCalls).toBe(1));
    gate.hold = null;
    release();
    await act(() => vi.advanceTimersByTimeAsync(100));

    expect(
      screen.getByRole('button', { name: 'Benachrichtigungen', hidden: true }),
    ).toBeInTheDocument();
  });

  it('öffnet mit einem Eintrag die Seite dazu und setzt den Fokus auf den Inhalt', async () => {
    const ui = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    renderBell({
      items: [fakeNotification({ title: 'Buchung freigegeben', url: '/raeume/12' })],
    });

    await ui.click(await screen.findByRole('button', { name: /^Benachrichtigungen/ }));
    await ui.click(await screen.findByRole('link', { name: /Buchung freigegeben/ }));

    expect(screen.getByTestId('adresse')).toHaveTextContent('/raeume/12');
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Benachrichtigungen' })).not.toBeInTheDocument(),
    );
    await waitFor(() => expect(document.activeElement).toBe(document.getElementById('main')));
  });

  it('führt nie aus der App hinaus', async () => {
    const ui = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    renderBell({ items: [fakeNotification({ title: 'Fremd', url: 'https://example.org/' })] });

    await ui.click(await screen.findByRole('button', { name: /^Benachrichtigungen/ }));

    expect(await screen.findByRole('link', { name: /Fremd/ })).toHaveAttribute('href', '/');
  });

  it('sagt, wenn es noch nichts gibt', async () => {
    const ui = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    renderBell();

    await ui.click(await screen.findByRole('button', { name: 'Benachrichtigungen' }));

    const dialog = await screen.findByRole('dialog', { name: 'Benachrichtigungen' });
    expect(
      within(dialog).getByRole('heading', { level: 3, name: 'Keine Benachrichtigungen' }),
    ).toBeInTheDocument();
  });

  it('meldet einen Ladefehler mit „Erneut laden“', async () => {
    const ui = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const store = createFakeNotificationApi({ items: [fakeNotification({ title: 'Später da' })] });
    let failing = true;
    installFakeApi({
      notifications: (request) =>
        request.url.pathname.endsWith('/notifications') && failing
          ? json(500, {})
          : store.handle(request),
    });
    tokenStore.set(`token-${LENA.id}`);
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={client}>
        <AuthContext.Provider value={auth}>
          <MemoryRouter>
            <NotificationBell />
          </MemoryRouter>
        </AuthContext.Provider>
      </QueryClientProvider>,
    );

    await ui.click(await screen.findByRole('button', { name: 'Benachrichtigungen' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Der Server hat einen Fehler gemeldet.',
    );
    failing = false;
    await ui.click(screen.getByRole('button', { name: 'Erneut laden' }));
    expect(await screen.findByRole('link', { name: /Später da/ })).toBeInTheDocument();
  });

  it('lädt im Takt neu und sagt neue Einträge höflich an', async () => {
    const { store } = renderBell({ items: [fakeNotification({ id: 1, read: true })] });
    await screen.findByRole('button', { name: 'Benachrichtigungen' });

    store.items.push(fakeNotification({ id: 2, title: 'Deine Buchung beginnt um 10:10' }));
    await act(() => vi.advanceTimersByTimeAsync(30_000));

    expect(
      await screen.findByRole('button', { name: 'Benachrichtigungen, 1 ungelesen' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Neue Benachrichtigung: Deine Buchung beginnt um 10:10'),
    ).toHaveAttribute('role', 'status');
  });

  it('sagt auch eine zweite Nachricht mit demselben Titel wieder an', async () => {
    const { store } = renderBell({ items: [fakeNotification({ id: 1, read: true })] });
    await screen.findByRole('button', { name: 'Benachrichtigungen' });

    store.items.push(fakeNotification({ id: 2, title: 'Buchung freigegeben' }));
    await act(() => vi.advanceTimersByTimeAsync(30_000));
    const region = await screen.findByText('Neue Benachrichtigung: Buchung freigegeben');
    const first = region.textContent;

    // Die nächste Freigabe (zweite Buchung): gleicher Text. Bliebe der Inhalt der Live-Region
    // gleich, sagte der Screenreader nichts
    store.items = store.items.map((item) => ({ ...item, read: true }));
    store.items.push(fakeNotification({ id: 3, title: 'Buchung freigegeben' }));
    await act(() => vi.advanceTimersByTimeAsync(30_000));

    await waitFor(() => expect(region.textContent).not.toBe(first));
    expect(region).toHaveTextContent('Neue Benachrichtigung: Buchung freigegeben');
  });
});

describe('Erinnerungen aktivieren in der Glocke (INT-34)', () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true, now: NOW });
  });

  afterEach(() => {
    cleanup();
    vi.runOnlyPendingTimers();
    vi.useRealTimers();
    vi.unstubAllGlobals();
    tokenStore.clear();
  });

  async function openPanel(ui: ReturnType<typeof userEvent.setup>) {
    await ui.click(await screen.findByRole('button', { name: /^Benachrichtigungen/ }));
    return screen.findByRole('dialog', { name: 'Benachrichtigungen' });
  }

  it('fragt beim Laden nicht, erklärt erst und fragt den Browser nach dem Klick', async () => {
    const ui = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const { device, store } = renderBell();

    const dialog = await openPanel(ui);
    const section = await within(dialog).findByRole('region', { name: 'Erinnerungen' });
    expect(section).toHaveTextContent('Wir erinnern dich an den Check-in');
    expect(device.requests).toBe(0);

    const button = within(section).getByRole('button', { name: 'Erinnerungen aktivieren' });
    await ui.click(button);

    expect(await within(section).findByRole('status')).toHaveTextContent(
      'Erinnerungen sind auf diesem Gerät an.',
    );
    expect(device.requests).toBe(1);
    expect(store.subscriptions).toHaveLength(1);
    // Dieselbe Schaltfläche heißt jetzt anders; der Fokus bleibt auf ihr
    expect(button).toHaveAccessibleName('Erinnerungen ausschalten');
    expect(button).toHaveFocus();
  });

  it('erklärt eine Sperre im Browser und setzt den Fokus auf die Überschrift', async () => {
    const ui = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    renderBell({ device: { answer: 'denied' } });

    const dialog = await openPanel(ui);
    await ui.click(await within(dialog).findByRole('button', { name: 'Erinnerungen aktivieren' }));

    const section = within(dialog).getByRole('region', { name: 'Erinnerungen' });
    expect(within(section).getByRole('status')).toHaveTextContent(
      'Dein Browser blockiert Mitteilungen dieser Seite.',
    );
    expect(within(section).queryByRole('button')).not.toBeInTheDocument();
    expect(within(section).getByRole('heading', { name: 'Erinnerungen' })).toHaveFocus();
  });

  it('zeigt auf dem iPhone in Safari die Anleitung zum Home-Bildschirm', async () => {
    const ui = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    renderBell({ device: { support: 'ios-install' } });

    const dialog = await openPanel(ui);

    const section = await within(dialog).findByRole('region', { name: 'Erinnerungen' });
    expect(section).toHaveTextContent('Zum Home-Bildschirm');
    expect(within(section).queryByRole('button')).not.toBeInTheDocument();
  });

  it('sagt in Browsern ohne Push, dass die Hinweise trotzdem hier stehen', async () => {
    const ui = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    renderBell({ device: { support: 'unsupported' } });

    const dialog = await openPanel(ui);

    expect(await within(dialog).findByRole('region', { name: 'Erinnerungen' })).toHaveTextContent(
      'Dieser Browser kann keine Erinnerungen anzeigen.',
    );
  });

  it('bietet nichts an, wenn der Server keinen Push verschickt; die Liste bleibt', async () => {
    const ui = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    renderBell({ enabled: false, items: [fakeNotification({ title: 'Buchung freigegeben' })] });

    const dialog = await openPanel(ui);

    expect(await within(dialog).findByRole('link', { name: /Buchung freigegeben/ })).toBeVisible();
    expect(within(dialog).queryByRole('region', { name: 'Erinnerungen' })).not.toBeInTheDocument();
  });

  it('kann wieder ausschalten', async () => {
    const ui = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const subscription = fakeSubscription();
    const { device } = renderBell({
      device: { permission: 'granted', subscription, owner: LENA.id },
    });

    const dialog = await openPanel(ui);
    await ui.click(await within(dialog).findByRole('button', { name: 'Erinnerungen ausschalten' }));

    expect(
      await within(dialog).findByRole('button', { name: 'Erinnerungen aktivieren' }),
    ).toHaveFocus();
    expect(subscription.unsubscribed).toBe(true);
    expect(device.owner).toBeNull();
  });
});

describe('Angebot nach dem Buchen (PushOffer)', () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    tokenStore.clear();
  });

  it('bietet Erinnerungen an und bestätigt sie danach', async () => {
    const ui = userEvent.setup();
    const { device } = renderBell();

    const offer = await screen.findByRole('region', { name: 'Erinnerung' });
    expect(offer).toHaveTextContent('Wir erinnern dich an den Check-in');
    await ui.click(within(offer).getByRole('button', { name: 'Erinnerungen aktivieren' }));

    expect(await within(offer).findByRole('status')).toHaveTextContent(
      'Erinnerungen sind auf diesem Gerät an.',
    );
    expect(within(offer).getByRole('heading', { name: 'Erinnerung' })).toHaveFocus();
    expect(device.requests).toBe(1);
  });

  it('erscheint nicht, wenn Erinnerungen schon an oder nicht möglich sind', async () => {
    renderBell({ device: { permission: 'granted', subscription: fakeSubscription(), owner: 2 } });
    await screen.findByRole('button', { name: 'Benachrichtigungen' });
    await waitFor(() => expect(screen.queryByRole('region', { name: 'Erinnerung' })).toBeNull());

    cleanup();
    renderBell({ device: { support: 'unsupported' } });
    await screen.findByRole('button', { name: 'Benachrichtigungen' });
    expect(screen.queryByRole('region', { name: 'Erinnerung' })).not.toBeInTheDocument();
  });
});
