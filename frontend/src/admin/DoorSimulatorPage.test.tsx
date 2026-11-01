import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { tokenStore } from '@/auth/tokenStore';
import { viennaTime } from '@/lib/zone';
import { headerTitleFor, pageTitleFor } from '@/navigation';
import { AdminPage } from '@/pages/AdminPage';
import { createFakeAdminApi, type FakeAdminApi } from '@/test/fakeAdminApi';
import {
  createFakeBookingApi,
  fakeBooking,
  installFakeApi,
  networkError,
  users,
  type FakeBookingApi,
} from '@/test/fakeApi';
import { createFakeDoorApi, type FakeDoorApi } from '@/test/fakeDoorApi';
import { wholeText } from '@/test/text';

/** Montag, 2. November 2026, 10:02 in Wien. */
const NOW = viennaTime(2026, 11, 2, 10, 2);
const at = (hour: number, minute = 0) => viennaTime(2026, 11, 2, hour, minute);
const PATH = '/verwaltung/tuersystem';

function LocationProbe() {
  const { pathname, search } = useLocation();
  return <p data-testid="location">{pathname + search}</p>;
}

/**
 * Lena hat in I-1.04 (DIGITAL) eine Buchung, deren Check-in-Fenster gerade läuft (PIN 111111), und
 * eine am Nachmittag (222222); in I-2.01 ist die Frist einer Reservierung um 10:00 abgelaufen
 * (333333), der Freigabe-Job hat sie aber noch nicht freigegeben. Eine frühere Reservierung dort
 * (09:30 bis 10:45, 444444) hat er schon freigegeben, ihr Zeitraum läuft noch.
 */
function renderPage({
  path = PATH,
  enabled = true,
  prepare,
}: {
  path?: string;
  enabled?: boolean;
  prepare?: (admin: FakeAdminApi) => void;
} = {}): {
  store: FakeBookingApi;
  door: FakeDoorApi;
  fetchMock: ReturnType<typeof installFakeApi>;
} {
  const lena = users.USER.id;
  const store = createFakeBookingApi({
    bookings: [
      fakeBooking({ id: 701, roomId: 11, userId: lena, start: at(10), end: at(11) }),
      fakeBooking({ id: 702, roomId: 11, userId: lena, start: at(13), end: at(14) }),
      fakeBooking({ id: 703, roomId: 12, userId: lena, start: at(9, 55), end: at(10, 30) }),
      fakeBooking({
        id: 704,
        roomId: 12,
        userId: lena,
        start: at(9, 30),
        end: at(10, 45),
        status: 'RELEASED',
      }),
    ],
  });
  const door = createFakeDoorApi(store, {
    pins: { 701: '111111', 702: '222222', 703: '333333', 704: '444444' },
    enabled,
  });
  const admin = createFakeAdminApi();
  prepare?.(admin);
  const fetchMock = installFakeApi({
    other: async (request) => (await door.handle(request)) ?? admin.handle(request),
    bookings: door.bookings,
  });
  tokenStore.set(`token-${users.ADMIN.id}`);
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="verwaltung/*" element={<AdminPage />} />
        </Routes>
        <LocationProbe />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return { store, door, fetchMock };
}

function user() {
  return userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
}

/** Die Fläche „An der Tür“, sobald die Räume geladen sind. */
async function doorPanel() {
  return within(await screen.findByRole('region', { name: 'An der Tür' }));
}

/** Was nach der letzten Eingabe dasteht (die Live-Region der Fläche). */
function outcome(panel: ReturnType<typeof within>) {
  return panel.getByRole('status', { name: 'Ergebnis an der Tür' });
}

async function enterPin(panel: ReturnType<typeof within>, pin: string) {
  const ui = user();
  const field = panel.getByLabelText('PIN');
  await ui.clear(field);
  await ui.type(field, pin);
  await ui.click(panel.getByRole('button', { name: 'An Tür eingeben' }));
}

function doorPosts(fetchMock: ReturnType<typeof installFakeApi>) {
  return fetchMock.mock.calls.filter(([input]) =>
    String(input).endsWith('/admin/simulator/door-entry'),
  );
}

/** Zeilen des Ereignislogs als Text je Zelle (ohne Kopfzeile). */
function logRows(): string[][] {
  const table = screen.getByRole('table', { name: /^Ereignislog von/ });
  return within(table)
    .getAllByRole('row')
    .slice(1)
    .map((row) =>
      within(row)
        .getAllByRole('cell')
        .map((cell) => cell.textContent ?? ''),
    );
}

describe('DoorSimulatorPage', () => {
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

  it('ist deutlich als Simulation gekennzeichnet und steht in der Unternavigation', async () => {
    renderPage();

    expect(
      screen.getByRole('heading', { level: 1, name: 'Türsystem-Simulator' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Simulation ohne echtes Türsystem')).toBeInTheDocument();
    expect(screen.getByText('Simulation.').closest('p')).toHaveTextContent(
      'Simulation. Hier ist kein echtes Türsystem angebunden. „An Tür eingeben“ tut so, als hätte jemand den PIN am Tastenfeld der Tür eingegeben, und löst denselben Check-in aus, den ein echtes Türsystem melden würde.',
    );
    const nav = screen.getByRole('navigation', { name: 'Bereiche der Verwaltung' });
    expect(within(nav).getByRole('link', { name: 'Türsystem-Simulator' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    // Titel im Dokument und Kurzform im Header am Handy
    expect(pageTitleFor(PATH, 'ADMIN')).toBe('Türsystem-Simulator');
    expect(headerTitleFor(PATH, 'ADMIN')).toBe('Simulator');
    expect(pageTitleFor(PATH, 'USER')).toBe('Kein Zugriff');
    await doorPanel();
  });

  it('bietet nur aktive Räume mit Türsystem an und nimmt ohne Wahl den ersten', async () => {
    renderPage();
    const panel = await doorPanel();

    const select = panel.getByRole('combobox', { name: 'Raum' });
    expect(select).toHaveValue('11');
    expect(
      within(select)
        .getAllByRole('option')
        .map((option) => option.textContent),
    ).toEqual(['I-1.04 Meeting', 'I-2.01 Konferenz']);
    expect(select).toHaveAccessibleDescription(
      'Nur Räume mit Zugangsart „Digital“ haben ein Türsystem.',
    );
    const pin = panel.getByLabelText('PIN');
    expect(pin).toHaveAttribute('inputmode', 'numeric');
    expect(pin).toHaveAttribute('autocomplete', 'off');
    expect(pin).toHaveAttribute('maxlength', '6');
    expect(await screen.findByText('Noch keine Ereignisse')).toBeInTheDocument();
    expect(
      screen.getByText(wholeText('Die letzten 20 Einträge von I-1.04 Meeting, neueste zuerst')),
    ).toBeInTheDocument();
  });

  it('prüft den PIN vor dem Senden und setzt den Fokus ins Feld', async () => {
    const ui = user();
    const { fetchMock } = renderPage();
    const panel = await doorPanel();

    await ui.click(panel.getByRole('button', { name: 'An Tür eingeben' }));
    const field = panel.getByLabelText('PIN');
    expect(field).toHaveFocus();
    expect(field).toHaveAccessibleDescription(/Gib den PIN ein\./);

    await ui.type(field, '4711');
    await ui.keyboard('{Enter}');
    expect(field).toHaveAccessibleDescription(/Der PIN hat 6 Ziffern\./);
    expect(doorPosts(fetchMock)).toHaveLength(0);
  });

  it('checkt mit gültigem PIN an der Tür ein, nennt Person und Zeit und zeigt das Log', async () => {
    const { store, fetchMock } = renderPage();
    const panel = await doorPanel();

    await enterPin(panel, '111111');

    await waitFor(() => expect(outcome(panel)).toHaveTextContent('Tür geöffnet, eingecheckt'));
    expect(outcome(panel)).toHaveTextContent(
      'Lena Lehrende ist um 10:02 an der Tür eingecheckt. Buchung heute 10:00 bis 11:00 in I-1.04 Meeting.',
    );
    expect(JSON.parse(String(doorPosts(fetchMock)[0]?.[1]?.body))).toEqual({
      roomId: 11,
      pin: '111111',
    });
    expect(store.bookings.find((booking) => booking.id === 701)).toMatchObject({
      status: 'CHECKED_IN',
      checkinSource: 'DOOR_SYSTEM',
    });

    // Das Log lädt nach der Eingabe neu: neueste zuerst
    await waitFor(() => expect(logRows()).toHaveLength(4));
    // Spalten Zeit, Gerät, Aktion, Auslöser wie unter Verwaltung → „Ereignislog“ (INT-38)
    expect(logRows().map(([, device, action, actor]) => `${device}: ${action} (${actor})`)).toEqual(
      [
        'Lüftung: an (System)',
        'Licht: an (System)',
        'Tür: entriegelt (System)',
        'Tür: PIN eingegeben, angenommen (Person)',
      ],
    );
    expect(
      within(screen.getByRole('table', { name: /^Ereignislog von/ }))
        .getAllByRole('columnheader')
        .map((header) => header.textContent),
    ).toEqual(['Zeit', 'Gerät', 'Aktion', 'Auslöser']);
    // Ältere Einträge stehen im ganzen Ereignislog des Raums
    expect(
      screen.getByRole('link', { name: 'Ganzes Ereignislog von I-1.04 Meeting' }),
    ).toHaveAttribute('href', '/verwaltung/ereignislog?raum=11');
    expect(logRows()[0]?.[0]).toBe('10:02:00');

    // Noch einmal: die Tür öffnet, eingecheckt ist schon
    await enterPin(panel, '111111');
    await waitFor(() => expect(outcome(panel)).toHaveTextContent(/^Tür geöffnet[^,]/));
    expect(outcome(panel)).toHaveTextContent(
      'Die Buchung von Lena Lehrende ist schon seit 10:02 an der Tür eingecheckt.',
    );
  });

  it('sagt bei falschem PIN, zu früh und nach der Frist, warum die Tür zu bleibt', async () => {
    const ui = user();
    renderPage();
    const panel = await doorPanel();

    await enterPin(panel, '999999');
    await waitFor(() => expect(outcome(panel)).toHaveTextContent('Tür bleibt zu'));
    expect(outcome(panel)).toHaveTextContent(
      'PIN ungültig: Er gehört zu keiner laufenden oder kommenden Buchung in diesem Raum.',
    );

    await enterPin(panel, '222222');
    await waitFor(() =>
      expect(outcome(panel)).toHaveTextContent(
        'Zu früh: Der PIN gilt erst ab Beginn der Buchung um 13:00.',
      ),
    );
    await waitFor(() => expect(logRows()).toHaveLength(2));
    expect(logRows().map(([, , action]) => action)).toEqual([
      'PIN eingegeben, abgelehnt',
      'PIN eingegeben, abgelehnt',
    ]);

    // Anderer Raum: das Ergebnis gehörte zur vorigen Tür, der Raum steht in der Adresse
    await ui.selectOptions(panel.getByRole('combobox', { name: 'Raum' }), 'I-2.01 Konferenz');
    expect(screen.getByTestId('location')).toHaveTextContent(`${PATH}?raum=12`);
    expect(outcome(panel)).toBeEmptyDOMElement();
    expect(await screen.findByText('Noch keine Ereignisse')).toBeInTheDocument();

    await enterPin(panel, '333333');
    await waitFor(() =>
      expect(outcome(panel)).toHaveTextContent(
        'Frist abgelaufen: Einchecken ging nur bis 10:00, der Raum wird freigegeben.',
      ),
    );

    // Schon freigegeben, Zeitraum läuft noch: auch das ist „Frist abgelaufen“, nicht „PIN ungültig“
    await enterPin(panel, '444444');
    await waitFor(() =>
      expect(outcome(panel)).toHaveTextContent(
        'Frist abgelaufen: Einchecken ging nur bis 09:35, der Raum wurde freigegeben.',
      ),
    );
  });

  it('sagt auch ein gleiches Ergebnis ein zweites Mal an', async () => {
    renderPage();
    const panel = await doorPanel();
    await enterPin(panel, '999999');
    await waitFor(() => expect(outcome(panel)).toHaveTextContent('PIN ungültig'));

    // Eine Live-Region sagt nur Änderungen an: Bis zur Antwort ist sie leer, dann kommt der Satz neu
    const changes: string[] = [];
    const region = outcome(panel);
    const observer = new MutationObserver(() => changes.push(region.textContent ?? ''));
    observer.observe(region, { childList: true, subtree: true, characterData: true });
    await enterPin(panel, '999999');
    await waitFor(() => expect(changes.at(-1)).toMatch(/^Tür bleibt zuPIN ungültig/));
    observer.disconnect();

    expect(changes[0]).toBe('');
  });

  it('nimmt den Raum aus der Adresse', async () => {
    renderPage({ path: `${PATH}?raum=12` });
    const panel = await doorPanel();
    expect(panel.getByRole('combobox', { name: 'Raum' })).toHaveValue('12');
  });

  it('sagt, wenn der Simulator ausgeschaltet ist', async () => {
    const { store } = renderPage({ enabled: false });
    const panel = await doorPanel();

    await enterPin(panel, '111111');

    await waitFor(() =>
      expect(outcome(panel)).toHaveTextContent('Der Türsystem-Simulator ist ausgeschaltet.'),
    );
    expect(store.bookings.find((booking) => booking.id === 701)?.status).toBe('RESERVED');
  });

  it('meldet eine fehlende Verbindung ruhig und lässt den PIN stehen', async () => {
    renderPage();
    const panel = await doorPanel();
    vi.stubGlobal(
      'fetch',
      vi.fn(() => networkError()),
    );

    await enterPin(panel, '111111');

    await waitFor(() => expect(outcome(panel)).toHaveTextContent('Eingabe nicht angekommen'));
    expect(outcome(panel)).toHaveTextContent('Keine Verbindung zum Server.');
    expect(panel.getByLabelText('PIN')).toHaveValue('111111');
  });

  it('zeigt ohne Raum mit Türsystem den Weg zu Gebäude & Räume', async () => {
    renderPage({
      prepare: (admin) => {
        admin.rooms = admin.rooms.filter((room) => room.accessType !== 'DIGITAL');
      },
    });

    expect(await screen.findByText('Kein Raum mit Türsystem')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Zu Gebäude & Räume' })).toHaveAttribute(
      'href',
      '/verwaltung',
    );
    expect(screen.queryByRole('region', { name: 'An der Tür' })).not.toBeInTheDocument();
  });
});
