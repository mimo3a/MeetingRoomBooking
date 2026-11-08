import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { toast } from 'sonner';
import { tokenStore } from '@/auth/tokenStore';
import { Toaster } from '@/components/ui/Toaster';
import { viennaTime } from '@/lib/zone';
import { MyBookingsPage } from '@/pages/MyBookingsPage';
import {
  createFakeBookingApi,
  fakeBooking,
  installFakeApi,
  json,
  networkError,
  users,
  type FakeApiOverrides,
  type FakeBookingApi,
} from '@/test/fakeApi';
import { createFakeSeriesApi, fakeSeries, type FakeSeries } from '@/test/fakeSeriesApi';

/** Mittwoch, 14. Oktober 2026, 10:42 in Wien. */
const NOW = viennaTime(2026, 10, 14, 10, 42);
const at = (hour: number, minute = 0, day = 14) => viennaTime(2026, 10, day, hour, minute);
const LENA = users.USER.id;

type Handler = NonNullable<FakeApiOverrides['bookings']>;

function LocationProbe() {
  const { pathname, search } = useLocation();
  return <p data-testid="location">{pathname + search}</p>;
}

/**
 * „Meine Buchungen“ als Lena mit einem Buchungs-Backend im Speicher (Standard: die Buchungen aus
 * `seedFakeBookings` rund um heute). `before` darf einzelne Anfragen abfangen.
 */
function renderPage({
  path = '/buchungen',
  store = createFakeBookingApi(),
  before,
}: { path?: string; store?: FakeBookingApi; before?: Handler } = {}) {
  const fetchMock = installFakeApi({
    bookings: async (request) => (await before?.(request)) ?? store.handle(request),
    // Serien (INT-94) auf demselben Stand
    series: async (request) =>
      (await before?.(request)) ?? createFakeSeriesApi({ bookingApi: store }).handle(request),
  });
  tokenStore.set(`token-${LENA}`);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="buchungen" element={<MyBookingsPage />} />
          <Route index element={<p>Raumliste</p>} />
        </Routes>
        <LocationProbe />
      </MemoryRouter>
      <Toaster />
    </QueryClientProvider>,
  );
  return { store, fetchMock, client };
}

/** Welche Abfragen nach einer Änderung neu geladen werden (erster Teil des Schlüssels). */
function invalidatedKeys(client: QueryClient) {
  const spy = vi.spyOn(client, 'invalidateQueries');
  return () => spy.mock.calls.map(([filters]) => JSON.stringify(filters?.queryKey));
}

function requests(fetchMock: ReturnType<typeof installFakeApi>, method: string, path: string) {
  return fetchMock.mock.calls.filter(
    ([url, init]) =>
      (init?.method ?? 'GET') === method && new URL(String(url), 'http://x').pathname === path,
  );
}

function user() {
  return userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
}

/** Zeile bzw. Karte einer Buchung im offenen Reiter, gefunden am Raumcode. */
async function itemOf(code: string) {
  const panel = await screen.findByRole('tabpanel');
  const text = await within(panel).findByText(code);
  return text.closest('li')!;
}

/** Alle Zeilen im offenen Reiter mit diesem Raumcode (ein Raum kann mehrmals vorkommen). */
async function itemsOf(code: string) {
  const panel = await screen.findByRole('tabpanel');
  return (await within(panel).findAllByText(code)).map((text) => text.closest('li')!);
}

/** Nur Lenas Buchungen aus `patch`, ohne den Standard-Seed. */
function storeWith(...bookings: Parameters<typeof fakeBooking>[0][]) {
  return createFakeBookingApi({ bookings: bookings.map((entry) => fakeBooking(entry)) });
}

describe('MyBookingsPage', () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true, now: NOW });
  });

  afterEach(() => {
    toast.dismiss();
    cleanup();
    vi.runOnlyPendingTimers();
    vi.useRealTimers();
    vi.unstubAllGlobals();
    tokenStore.clear();
  });

  describe('Reiter', () => {
    it('öffnet „Aktuell“ mit der laufenden Buchung und zählt alle Reiter', async () => {
      renderPage();

      const tabs = screen.getByRole('tablist', { name: 'Buchungen' });
      await waitFor(() =>
        expect(within(tabs).getByRole('tab', { name: 'Aktuell 1' })).toHaveAttribute(
          'aria-selected',
          'true',
        ),
      );
      expect(within(tabs).getByRole('tab', { name: 'Kommend 2' })).toHaveAttribute(
        'aria-selected',
        'false',
      );
      expect(within(tabs).getByRole('tab', { name: 'Vergangen 3' })).toBeInTheDocument();

      // Eingecheckt seit 10:28, Beginn 10:27 (15 Minuten vor jetzt) bis 11:27
      const card = await itemOf('I-2.01');
      expect(within(card).getByRole('heading', { level: 3 })).toHaveTextContent('I-2.01 Konferenz');
      expect(card).toHaveTextContent('10:27 bis 11:27');
      expect(card).toHaveTextContent('Heute · endet in 45 Min');
      expect(card).toHaveTextContent('MCI I · 2. Obergeschoss · 6 Min Gehzeit');
      expect(card).toHaveTextContent('Eingecheckt seit 10:28');
      expect(card).toHaveTextContent('Zutritt per PIN an der Tür.');
      expect(card).toHaveTextContent('noch kein PIN vergeben');
      // Bis zu zwei Buchungen laufen gleichzeitig: der Name sagt, welche
      expect(
        within(card).getByRole('button', { name: 'Aus I-2.01 Konferenz auschecken' }),
      ).toHaveTextContent('Auschecken');
      expect(within(card).getByRole('link', { name: 'Zum Raum' })).toHaveAttribute(
        'href',
        '/raeume/12',
      );
      // Eingecheckt: Auschecken statt Stornieren
      expect(within(card).queryByRole('button', { name: /stornieren/ })).not.toBeInTheDocument();
    });

    it('öffnet ohne laufende Buchung „Kommend“', async () => {
      renderPage({
        store: storeWith({ id: 1, roomId: 11, userId: LENA, start: at(13), end: at(14) }),
      });
      await waitFor(() =>
        expect(screen.getByRole('tab', { name: 'Kommend 1' })).toHaveAttribute(
          'aria-selected',
          'true',
        ),
      );
      expect(await itemOf('I-1.04')).toHaveTextContent('Heute 13:00 bis 14:00');
    });

    it('wechselt mit den Pfeiltasten, Pos1 und Ende und merkt sich den Reiter in der Adresse', async () => {
      const ui = user();
      renderPage();
      const aktuell = await screen.findByRole('tab', { name: 'Aktuell 1' });
      // Ein Tab-Stopp: nur der gewählte Reiter ist erreichbar
      expect(aktuell).toHaveAttribute('tabindex', '0');
      expect(screen.getByRole('tab', { name: 'Kommend 2' })).toHaveAttribute('tabindex', '-1');
      // `aria-controls` nur auf den Bereich, der im Dokument steht (der des gewählten Reiters)
      expect(aktuell).toHaveAttribute(
        'aria-controls',
        screen.getByRole('tabpanel', { name: 'Aktuell 1' }).id,
      );
      expect(screen.getByRole('tab', { name: 'Kommend 2' })).not.toHaveAttribute('aria-controls');

      aktuell.focus();
      await ui.keyboard('{ArrowRight}');
      const kommend = screen.getByRole('tab', { name: 'Kommend 2' });
      expect(kommend).toHaveFocus();
      expect(kommend).toHaveAttribute('aria-selected', 'true');
      expect(screen.getByRole('tabpanel', { name: 'Kommend 2' })).toBeInTheDocument();
      await waitFor(() =>
        expect(screen.getByTestId('location')).toHaveTextContent('/buchungen?ansicht=kommend'),
      );

      await ui.keyboard('{End}');
      expect(screen.getByRole('tab', { name: 'Vergangen 3' })).toHaveFocus();
      await ui.keyboard('{ArrowRight}');
      expect(screen.getByRole('tab', { name: 'Aktuell 1' })).toHaveFocus();
      await ui.keyboard('{ArrowLeft}');
      expect(screen.getByRole('tab', { name: 'Vergangen 3' })).toHaveFocus();
      await ui.keyboard('{Home}');
      expect(screen.getByRole('tab', { name: 'Aktuell 1' })).toHaveAttribute(
        'aria-selected',
        'true',
      );
    });

    it('zeigt kommende Buchungen als Zeilen mit Zutritt je Zugangsart', async () => {
      renderPage({ path: '/buchungen?ansicht=kommend' });

      const meeting = await itemOf('I-1.04');
      expect(meeting).toHaveTextContent('Heute 13:00 bis 14:00');
      expect(meeting).toHaveTextContent('Tür mit PIN, noch kein PIN vergeben');
      expect(meeting).toHaveTextContent('Reserviert Check-in 13:00 bis 13:05');
      expect(within(meeting).getByRole('link', { name: 'I-1.04 Meeting' })).toHaveAttribute(
        'href',
        '/raeume/11',
      );

      const salon = await itemOf('IV-0.01');
      expect(salon).toHaveTextContent('Morgen 08:00 bis 09:30');
      expect(salon).toHaveTextContent(
        'Code der Schlüsselbox 4711 · Schlüsselbox neben der Tür, Code steht in der Buchung',
      );
      expect(
        within(salon).getByRole('button', {
          name: 'Buchung IV-0.01 Altbau Salon morgen von 08:00 bis 09:30 stornieren',
        }),
      ).toBeInTheDocument();
    });

    it('zeigt vergangene Buchungen, die letzte zuerst, ohne Zutritt und ohne Stornieren', async () => {
      renderPage({ path: '/buchungen?ansicht=vergangen' });

      const panel = await screen.findByRole('tabpanel', { name: 'Vergangen 3' });
      await within(panel).findByText('Abgeschlossen');
      const rows = within(panel).getAllByRole('listitem');
      expect(rows.map((row) => row.querySelector('[data-status]')?.textContent)).toEqual([
        'Abgeschlossen',
        'Storniert',
        'Freigegeben, kein Check-in',
      ]);
      expect(within(panel).queryByRole('button')).not.toBeInTheDocument();
      expect(panel).not.toHaveTextContent('Code der Schlüsselbox');
    });

    it('zeigt eine Reservierung nach Ablauf der Frist als freigegeben, auch wenn der Server noch RESERVED liefert', async () => {
      renderPage({
        path: '/buchungen?ansicht=vergangen',
        // Beginn 10:30, Frist 10:35: um 10:42 ist der Raum wieder frei
        store: storeWith({ id: 1, roomId: 11, userId: LENA, start: at(10, 30), end: at(11, 30) }),
      });
      const row = await itemOf('I-1.04');
      expect(row).toHaveTextContent('Freigegeben, kein Check-in');
      expect(within(row).queryByRole('button')).not.toBeInTheDocument();
    });

    it('lädt die eigenen Buchungen ab Mitternacht vor 30 Tagen (Wiener Zeit)', async () => {
      const { fetchMock } = renderPage();
      await screen.findByRole('tab', { name: 'Aktuell 1' });
      const [url] = requests(fetchMock, 'GET', '/api/v1/bookings/me')[0]!;
      // 14.09.2026 00:00 in Wien ist 13.09. 22:00 UTC (Sommerzeit)
      expect(new URL(String(url), 'http://x').searchParams.get('from')).toBe(
        '2026-09-13T22:00:00.000Z',
      );
    });
  });

  describe('Leere Reiter und Fehler', () => {
    it('zeigt in jedem leeren Reiter einen Link zur Raumsuche', async () => {
      const ui = user();
      renderPage({ store: storeWith() });

      expect(
        await screen.findByRole('heading', { level: 3, name: 'Gerade läuft keine Buchung' }),
      ).toBeInTheDocument();
      expect(screen.getByRole('link', { name: 'Raum suchen' })).toHaveAttribute('href', '/');

      await ui.click(screen.getByRole('tab', { name: 'Kommend 0' }));
      expect(
        screen.getByRole('heading', { level: 3, name: 'Keine kommenden Buchungen' }),
      ).toBeInTheDocument();
      await ui.click(screen.getByRole('tab', { name: 'Vergangen 0' }));
      expect(
        screen.getByRole('heading', { level: 3, name: 'Keine vergangenen Buchungen' }),
      ).toBeInTheDocument();
      await ui.click(screen.getByRole('link', { name: 'Raum suchen' }));
      expect(screen.getByText('Raumliste')).toBeInTheDocument();
    });

    it('nennt in „Aktuell“ die nächste Buchung, wenn gerade keine läuft', async () => {
      renderPage({
        path: '/buchungen?ansicht=aktuell',
        store: storeWith(
          { id: 1, roomId: 41, userId: LENA, start: at(8, 0, 15), end: at(9, 0, 15) },
          { id: 2, roomId: 11, userId: LENA, start: at(13), end: at(14) },
        ),
      });
      expect(
        await screen.findByText('Deine nächste beginnt heute um 13:00 in I-1.04 Meeting.'),
      ).toBeInTheDocument();
    });

    it('meldet einen Ladefehler mit „Erneut laden“', async () => {
      const ui = user();
      let fail = true;
      renderPage({
        before: ({ url }) =>
          fail && url.pathname.endsWith('/bookings/me') ? json(500, {}) : undefined,
      });
      expect(
        await screen.findByRole('heading', { name: 'Buchungen konnten nicht geladen werden' }),
      ).toBeInTheDocument();
      expect(screen.getByText(/Der Server hat einen Fehler gemeldet/)).toBeInTheDocument();

      fail = false;
      await ui.click(screen.getByRole('button', { name: 'Erneut laden' }));
      expect(await screen.findByRole('tab', { name: 'Aktuell 1' })).toBeInTheDocument();
    });
  });

  describe('Stornieren', () => {
    const cancelMeeting = 'Buchung I-1.04 Meeting heute von 13:00 bis 14:00 stornieren';

    it('fragt nach (Fokus auf „Behalten“), storniert, meldet es und legt die Buchung unter „Vergangen“', async () => {
      const ui = user();
      const { store, fetchMock, client } = renderPage({ path: '/buchungen?ansicht=kommend' });
      const invalidated = invalidatedKeys(client);

      await ui.click(await screen.findByRole('button', { name: cancelMeeting }));
      const dialog = await screen.findByRole('alertdialog', { name: 'Buchung stornieren?' });
      expect(dialog).toHaveAccessibleDescription(
        'I-1.04 Meeting heute von 13:00 bis 14:00. Der Raum ist danach sofort wieder für andere frei. Das lässt sich nicht rückgängig machen.',
      );
      expect(within(dialog).getByRole('button', { name: 'Behalten' })).toHaveFocus();

      await ui.click(within(dialog).getByRole('button', { name: 'Stornieren' }));
      expect(await screen.findByText('Buchung storniert')).toBeInTheDocument();
      expect(requests(fetchMock, 'DELETE', '/api/v1/bookings/501')).toHaveLength(1);
      expect(store.bookings.find((booking) => booking.id === 501)?.status).toBe('CANCELLED');
      // Alles, was Buchungen zeigt, lädt neu: Raumsuche, Raumseiten, Timelines, Türanzeigen, Listen
      expect(invalidated()).toEqual(
        expect.arrayContaining([
          '["rooms"]',
          '["room"]',
          '["timeline"]',
          '["display"]',
          '["bookings"]',
          '["admin","bookings"]',
        ]),
      );

      // Die Buchung wechselt den Reiter; der Fokus landet auf dem offenen Reiter
      await waitFor(() => expect(screen.getByRole('tab', { name: 'Kommend 1' })).toHaveFocus());
      expect(screen.queryByRole('button', { name: cancelMeeting })).not.toBeInTheDocument();
      await ui.click(screen.getByRole('tab', { name: 'Vergangen 4' }));
      const today = (await itemsOf('I-1.04')).find((row) => row.textContent?.includes('Heute'));
      expect(today).toHaveTextContent('Heute 13:00 bis 14:00');
      expect(today).toHaveTextContent('Storniert');
    });

    it('schließt mit Escape ohne zu stornieren, der Fokus kehrt zur Schaltfläche zurück', async () => {
      const ui = user();
      const { fetchMock } = renderPage({ path: '/buchungen?ansicht=kommend' });

      const trigger = await screen.findByRole('button', { name: cancelMeeting });
      await ui.click(trigger);
      await screen.findByRole('alertdialog', { name: 'Buchung stornieren?' });
      await ui.keyboard('{Escape}');

      await waitFor(() => expect(trigger).toHaveFocus());
      expect(requests(fetchMock, 'DELETE', '/api/v1/bookings/501')).toHaveLength(0);
    });

    it('erklärt ein 409 (inzwischen anderswo storniert) und lädt die Liste neu', async () => {
      const ui = user();
      const { store } = renderPage({ path: '/buchungen?ansicht=kommend' });

      await ui.click(await screen.findByRole('button', { name: cancelMeeting }));
      const dialog = await screen.findByRole('alertdialog');
      // In einem anderen Fenster storniert
      store.bookings.find((booking) => booking.id === 501)!.status = 'CANCELLED';
      await ui.click(within(dialog).getByRole('button', { name: 'Stornieren' }));

      expect(await screen.findByText('Stornieren geht nicht mehr')).toBeInTheDocument();
      expect(
        screen.getByText(/inzwischen storniert, beendet oder freigegeben/),
      ).toBeInTheDocument();
      await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
      expect(await screen.findByRole('tab', { name: 'Kommend 1' })).toBeInTheDocument();
    });

    it('lässt die Rückfrage bei fehlender Verbindung offen und sagt das', async () => {
      const ui = user();
      renderPage({
        path: '/buchungen?ansicht=kommend',
        before: ({ init }) => (init?.method === 'DELETE' ? networkError() : undefined),
      });

      await ui.click(await screen.findByRole('button', { name: cancelMeeting }));
      const dialog = await screen.findByRole('alertdialog');
      await ui.click(within(dialog).getByRole('button', { name: 'Stornieren' }));

      expect(await within(dialog).findByRole('alert')).toHaveTextContent(
        'Stornieren hat nicht geklappt. Keine Verbindung zum Server.',
      );
      expect(screen.getByRole('alertdialog')).toBeInTheDocument();
    });
  });

  describe('Einchecken und Auschecken', () => {
    it('bietet bei einer Buchung, die vor dem Beginn eingecheckt ist, Stornieren statt Auschecken', async () => {
      // Kommt seit INT-31 nicht mehr vor (Check-in erst ab Beginn); stünde so etwas in den Daten,
      // gäbe Auschecken 409 „noch nicht begonnen“, das Backend lässt aber Stornieren zu
      renderPage({
        store: storeWith({
          id: 1,
          roomId: 11,
          userId: LENA,
          start: at(10, 45),
          end: at(11, 45),
          status: 'CHECKED_IN',
          checkedInAt: at(10, 40),
          checkinSource: 'APP',
        }),
      });

      const card = await itemOf('I-1.04');
      expect(card).toHaveTextContent('Eingecheckt seit 10:40');
      expect(within(card).queryByRole('button', { name: /auschecken/i })).not.toBeInTheDocument();
      expect(
        within(card).getByRole('button', {
          name: 'Buchung I-1.04 Meeting heute von 10:45 bis 11:45 stornieren',
        }),
      ).toBeInTheDocument();
    });

    it('checkt im offenen Fenster ohne Rückfrage ein; danach steht „Auschecken“ mit Fokus da', async () => {
      const ui = user();
      const { store, fetchMock } = renderPage({
        store: storeWith({ id: 1, roomId: 41, userId: LENA, start: at(10, 40), end: at(11, 40) }),
      });

      const card = await itemOf('IV-0.01');
      expect(card).toHaveTextContent('Reserviert Check-in bis 10:45');
      // 10:42 bis 10:45: drei Minuten, noch nicht dringlich
      expect(card).toHaveTextContent('3:00bis zur Freigabe');
      expect(card).toHaveTextContent('Ohne Check-in ist der Raum ab 10:45 wieder frei.');
      expect(within(card).getByRole('status')).toHaveTextContent(
        'Noch 3 Minuten bis zur Freigabe.',
      );
      // Zutritt groß: Code Ziffer für Ziffer
      expect(card).toHaveTextContent('Code der Schlüsselbox4711');
      // Kein Türsystem bei KEYBOX: kein Hinweis auf den PIN
      expect(card).not.toHaveTextContent('PIN an der Tür ein');

      await ui.click(
        within(card).getByRole('button', { name: 'In IV-0.01 Altbau Salon einchecken' }),
      );

      expect(requests(fetchMock, 'POST', '/api/v1/bookings/1/checkin')).toHaveLength(1);
      expect(
        await screen.findByText(
          'IV-0.01 Altbau Salon gehört dir bis 11:40. Den Schlüssel holst du aus der Box.',
        ),
      ).toBeInTheDocument();
      const checkout = await within(card).findByRole('button', {
        name: 'Aus IV-0.01 Altbau Salon auschecken',
      });
      await waitFor(() => expect(checkout).toHaveFocus());
      expect(card).toHaveTextContent('Eingecheckt seit 10:42');
      expect(within(card).queryByRole('button', { name: /einchecken/i })).not.toBeInTheDocument();
      expect(store.bookings[0]).toMatchObject({ status: 'CHECKED_IN', checkinSource: 'APP' });
    });

    it('zählt sekundengenau herunter, wird unter zwei Minuten dringlich und nennt bei DIGITAL den PIN', async () => {
      renderPage({
        store: storeWith({ id: 1, roomId: 11, userId: LENA, start: at(10, 39), end: at(11, 0) }),
      });

      const card = await itemOf('I-1.04');
      expect(card).toHaveTextContent('2:00bis zur Freigabe');
      await vi.advanceTimersByTimeAsync(1000);
      expect(card).toHaveTextContent('1:59Gleich wird der Raum freigegeben');
      expect(within(card).getByRole('status')).toHaveTextContent(
        'Noch 2 Minuten bis zur Freigabe.',
      );
      expect(
        within(card).getByRole('button', { name: 'In I-1.04 Meeting einchecken' }),
      ).toHaveAccessibleDescription('Oder gib den PIN an der Tür ein, das checkt genauso ein.');
    });

    it('meldet eine abgelaufene Frist (410) mit dem Weg zum Neubuchen', async () => {
      const ui = user();
      renderPage({
        store: storeWith({ id: 1, roomId: 41, userId: LENA, start: at(10, 40), end: at(11, 40) }),
        before: ({ url, init }) =>
          init?.method === 'POST' && url.pathname.endsWith('/checkin')
            ? json(410, { title: 'Check-in-Frist abgelaufen', code: 'CHECKIN_EXPIRED' })
            : undefined,
      });

      const card = await itemOf('IV-0.01');
      await ui.click(within(card).getByRole('button', { name: /einchecken/i }));

      expect(await screen.findByText('Check-in-Frist abgelaufen')).toBeInTheDocument();
      expect(
        screen.getByText(
          'IV-0.01 Altbau Salon wurde freigegeben. Ist er noch frei, kannst du ihn neu buchen.',
        ),
      ).toBeInTheDocument();
      // Klick im Toast ohne Zeiger-Ereignisse: Sonner ruft beim Drücken `setPointerCapture`, das
      // jsdom nicht kennt
      fireEvent.click(screen.getByRole('button', { name: 'Neu buchen' }));
      expect(screen.getByTestId('location')).toHaveTextContent('/raeume/41');
    });

    it('sagt an, wenn die Frist auf der Seite abläuft, und bietet Neubuchen an', async () => {
      const ui = user();
      renderPage({
        store: storeWith({ id: 1, roomId: 41, userId: LENA, start: at(10, 38), end: at(11, 40) }),
      });

      await itemOf('IV-0.01');
      // Frist 10:43: die Minutenuhr springt, die Buchung wechselt nach „Vergangen“
      await vi.advanceTimersByTimeAsync(60_000);

      const notice = (await screen.findByText(/Buchung freigegeben\./)).closest('p');
      expect(notice).toHaveTextContent(
        'Buchung freigegeben. Für IV-0.01 Altbau Salon kam kein Check-in, der Raum ist wieder frei.',
      );
      expect(screen.getByRole('link', { name: 'Neu buchen' })).toHaveAttribute(
        'href',
        '/raeume/41',
      );
      await ui.click(
        screen.getByRole('button', { name: 'Hinweis zu IV-0.01 Altbau Salon schließen' }),
      );
      expect(screen.queryByText(/Buchung freigegeben\./)).not.toBeInTheDocument();
    });

    it('checkt nach Rückfrage aus: Raum frei, Buchung abgeschlossen unter „Vergangen“', async () => {
      const ui = user();
      const { store, fetchMock } = renderPage();

      const card = await itemOf('I-2.01');
      await ui.click(within(card).getByRole('button', { name: 'Aus I-2.01 Konferenz auschecken' }));
      const dialog = await screen.findByRole('alertdialog', { name: 'Jetzt auschecken?' });
      expect(dialog).toHaveAccessibleDescription(
        'I-2.01 Konferenz heute von 10:27 bis 11:27. Deine Buchung endet jetzt, und der Raum ist sofort wieder frei.',
      );
      expect(within(dialog).getByRole('button', { name: 'Weiter nutzen' })).toHaveFocus();
      await ui.click(within(dialog).getByRole('button', { name: 'Auschecken' }));

      expect(await screen.findByText('Ausgecheckt')).toBeInTheDocument();
      expect(screen.getByText('I-2.01 Konferenz ist wieder frei.')).toBeInTheDocument();
      expect(requests(fetchMock, 'POST', '/api/v1/bookings/503/checkout')).toHaveLength(1);
      expect(store.bookings.find((booking) => booking.id === 503)?.status).toBe('COMPLETED');

      await waitFor(() => expect(screen.getByRole('tab', { name: 'Aktuell 0' })).toHaveFocus());
      expect(
        screen.getByText('Deine nächste beginnt heute um 13:00 in I-1.04 Meeting.'),
      ).toBeInTheDocument();
      await ui.click(screen.getByRole('tab', { name: 'Vergangen 4' }));
      const row = (await itemsOf('I-2.01')).find((item) => item.textContent?.includes('Heute'));
      expect(row).toHaveTextContent('Abgeschlossen');
      // Das Ende ist jetzt der Zeitpunkt des Auscheckens
      expect(row).toHaveTextContent(/10:27 bis 10:4\d/);
    });
  });

  describe('Serien (INT-94)', () => {
    /**
     * Lenas Serie 7 in I-1.04 Meeting jede Woche ab heute 10:30 bis 11:30, bis 4. November (vier
     * Termine): heute eingecheckt, die drei folgenden reserviert.
     */
    function seriesStore(status: FakeSeries['status'] = 'ACTIVE') {
      const store = storeWith(
        {
          id: 1,
          roomId: 11,
          userId: LENA,
          start: at(10, 30),
          end: at(11, 30),
          status: 'CHECKED_IN',
          checkedInAt: at(10, 31),
          checkinSource: 'APP',
          seriesId: 7,
        },
        {
          id: 2,
          roomId: 11,
          userId: LENA,
          start: at(10, 30, 21),
          end: at(11, 30, 21),
          seriesId: 7,
        },
        {
          id: 3,
          roomId: 11,
          userId: LENA,
          start: at(10, 30, 28),
          end: at(11, 30, 28),
          seriesId: 7,
        },
        {
          id: 4,
          roomId: 11,
          userId: LENA,
          start: viennaTime(2026, 11, 4, 10, 30),
          end: viennaTime(2026, 11, 4, 11, 30),
          seriesId: 7,
        },
      );
      store.series.push(
        fakeSeries({
          id: 7,
          roomId: 11,
          userId: LENA,
          firstStart: at(10, 30),
          untilDate: '2026-11-04',
          status,
        }),
      );
      return store;
    }

    it('kennzeichnet Termine mit Schild „Serie“ und Stelle im Plan und nennt unter „Kommend“ die Regel', async () => {
      renderPage({ path: '/buchungen?ansicht=kommend', store: seriesStore() });

      const rows = await itemsOf('I-1.04');
      expect(rows).toHaveLength(3);
      expect(rows.map((row) => within(row).getByText(/^jede Woche/).textContent)).toEqual([
        'jede Woche, Termin 2 von 4',
        'jede Woche, Termin 3 von 4',
        'jede Woche, Termin 4 von 4',
      ]);
      expect(within(rows[0]!).getByText('Serie')).toBeInTheDocument();
      // Mit weichem Trennstrich an der Fuge von „hinter|einander“: Bei 320 px und 200 % Schrift
      // brach das Wort sonst mitten drin um („hintereinande|r“)
      expect(
        screen.getByText(
          'Bei Serien gilt: Checkst du an zwei Terminen hinter\u00ADeinander nicht ein, storniert die App die übrigen Termine, damit der Raum für andere frei wird.',
        ),
      ).toBeInTheDocument();

      // Der laufende Termin steht unter „Aktuell“, ebenfalls mit Schild
      await user().click(screen.getByRole('tab', { name: 'Aktuell 1' }));
      const card = await itemOf('I-1.04');
      expect(card).toHaveTextContent('Serie jede Woche, Termin 1 von 4');
      expect(screen.queryByText(/^Bei Serien gilt/)).not.toBeInTheDocument();
    });

    it('nennt den Hinweis nicht, solange keine kommende Buchung zu einer Serie gehört', async () => {
      renderPage({ path: '/buchungen?ansicht=kommend' });
      await itemsOf('IV-0.01');
      expect(screen.queryByText(/^Bei Serien gilt/)).not.toBeInTheDocument();
      expect(screen.queryByText('Serie')).not.toBeInTheDocument();
    });

    it('sagt bei jedem Termin einer automatisch stornierten Serie, warum, in einem eigenen Absatz', async () => {
      const store = seriesStore('AUTO_CANCELLED');
      for (const booking of store.bookings.slice(1)) booking.status = 'CANCELLED';
      renderPage({ path: '/buchungen?ansicht=vergangen', store });

      const rows = await itemsOf('I-1.04');
      expect(rows).toHaveLength(3);
      for (const row of rows) {
        expect(row).toHaveTextContent('Storniert');
        expect(row).toHaveTextContent('Serie storniert: zweimal kein Check-in');
        // Eigener Absatz: Vorgelesen wird nicht „Termin 4 von 4 Serie storniert“ in einem Zug
        expect(within(row).getByText('Serie storniert: zweimal kein Check-in').tagName).toBe('P');
        expect(
          within(row)
            .getByText(/^jede Woche, Termin/)
            .closest('p'),
        ).not.toHaveTextContent('Serie storniert');
      }

      // Auch der Termin, der beim Auto-Storno schon lief und nicht storniert ist: Der Satz
      // beschreibt die Serie, die API sagt nicht, welchen Termin das Auto-Storno storniert hat
      await user().click(screen.getByRole('tab', { name: 'Aktuell 1' }));
      expect(await itemOf('I-1.04')).toHaveTextContent('Serie storniert: zweimal kein Check-in');
    });

    it('fragt bei einem Serientermin, was storniert wird; „Nur diesen Termin“ storniert einen', async () => {
      const ui = user();
      const store = seriesStore();
      const { fetchMock } = renderPage({ path: '/buchungen?ansicht=kommend', store });

      await ui.click(
        await screen.findByRole('button', {
          name: 'Buchung I-1.04 Meeting am Mi., 21. Okt. von 10:30 bis 11:30 stornieren',
        }),
      );
      const dialog = await screen.findByRole('alertdialog', { name: 'Termin stornieren?' });
      expect(dialog).toHaveAccessibleDescription(
        'I-1.04 Meeting am Mi., 21. Okt. von 10:30 bis 11:30. Der Termin gehört zu einer Serie. Das lässt sich nicht rückgängig machen.',
      );
      const choice = within(dialog).getByRole('group', { name: 'Was stornierst du?' });
      const one = within(choice).getByRole('radio', { name: 'Nur diesen Termin' });
      const following = within(choice).getByRole('radio', { name: 'Diesen und alle folgenden' });
      expect(one).toBeChecked();
      expect(one).toHaveAccessibleDescription('Die anderen Termine der Serie bleiben.');
      expect(following).toHaveAccessibleDescription('3 Termine, der letzte am Mi., 4. Nov.');
      // Der Fokus steht auf der gewählten Wahl, dem ersten Bedienelement
      await waitFor(() => expect(one).toHaveFocus());

      await ui.click(within(dialog).getByRole('button', { name: 'Stornieren' }));
      expect(await screen.findByText('Termin storniert')).toBeInTheDocument();
      expect(requests(fetchMock, 'DELETE', '/api/v1/bookings/2')).toHaveLength(1);
      expect(requests(fetchMock, 'DELETE', '/api/v1/booking-series/7')).toHaveLength(0);
      expect(store.bookings.map((booking) => booking.status)).toEqual([
        'CHECKED_IN',
        'CANCELLED',
        'RESERVED',
        'RESERVED',
      ]);
      expect(store.series[0]?.status).toBe('ACTIVE');
    });

    it('„Diesen und alle folgenden“ storniert über die Serie ab dem Beginn dieses Termins', async () => {
      const ui = user();
      const store = seriesStore();
      const { fetchMock } = renderPage({ path: '/buchungen?ansicht=kommend', store });

      await ui.click(
        await screen.findByRole('button', {
          name: 'Buchung I-1.04 Meeting am Mi., 21. Okt. von 10:30 bis 11:30 stornieren',
        }),
      );
      const dialog = await screen.findByRole('alertdialog', { name: 'Termin stornieren?' });
      await ui.click(within(dialog).getByRole('radio', { name: 'Diesen und alle folgenden' }));
      await ui.click(within(dialog).getByRole('button', { name: 'Stornieren' }));

      expect(await screen.findByText('3 Termine storniert')).toBeInTheDocument();
      expect(screen.getByText('I-1.04 Meeting ab Mi., 21. Okt.')).toBeInTheDocument();
      const [call] = requests(fetchMock, 'DELETE', '/api/v1/booking-series/7');
      expect(new URL(String(call?.[0]), 'http://x').searchParams.get('from')).toBe(
        at(10, 30, 21).toISOString(),
      );
      expect(requests(fetchMock, 'DELETE', '/api/v1/bookings/2')).toHaveLength(0);
      expect(store.bookings.map((booking) => booking.status)).toEqual([
        'CHECKED_IN',
        'CANCELLED',
        'CANCELLED',
        'CANCELLED',
      ]);
      // Die drei Zeilen verlassen „Kommend“, der Fokus geht auf den offenen Reiter
      await waitFor(() => expect(screen.getByRole('tab', { name: 'Kommend 0' })).toHaveFocus());
    });

    it('sagt es ruhig, wenn nichts mehr zu stornieren war', async () => {
      const ui = user();
      const store = seriesStore();
      renderPage({
        path: '/buchungen?ansicht=kommend',
        store,
        before: ({ url, init }) =>
          init?.method === 'DELETE' && url.pathname.includes('/booking-series/')
            ? json(200, { cancelledBookingIds: [], series: {} })
            : undefined,
      });

      await ui.click(
        await screen.findByRole('button', {
          name: 'Buchung I-1.04 Meeting am Mi., 21. Okt. von 10:30 bis 11:30 stornieren',
        }),
      );
      const dialog = await screen.findByRole('alertdialog', { name: 'Termin stornieren?' });
      await ui.click(within(dialog).getByRole('radio', { name: 'Diesen und alle folgenden' }));
      await ui.click(within(dialog).getByRole('button', { name: 'Stornieren' }));

      expect(await screen.findByText('Nichts mehr zu stornieren')).toBeInTheDocument();
      expect(
        screen.getByText('Die Termine sind schon storniert, beendet oder freigegeben.'),
      ).toBeInTheDocument();
    });

    it('bietet beim letzten aktiven Termin keine Wahl, sondern die normale Rückfrage', async () => {
      const ui = user();
      renderPage({ path: '/buchungen?ansicht=kommend', store: seriesStore() });

      await ui.click(
        await screen.findByRole('button', {
          name: 'Buchung I-1.04 Meeting am Mi., 4. Nov. von 10:30 bis 11:30 stornieren',
        }),
      );
      const dialog = await screen.findByRole('alertdialog', { name: 'Buchung stornieren?' });
      expect(within(dialog).queryByRole('radio')).not.toBeInTheDocument();
      expect(within(dialog).getByRole('button', { name: 'Behalten' })).toHaveFocus();
    });
  });
});
