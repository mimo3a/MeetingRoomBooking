import { focusManager, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import type { MyBooking } from '@/api/bookings';
import { tokenStore } from '@/auth/tokenStore';
import { BookingDevices } from '@/booking/DevicePanel';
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
import { createFakeDeviceApi, type FakeDeviceApi } from '@/test/fakeDeviceApi';

/** Montag, 2. November 2026, 10:12 in Wien. */
const NOW = viennaTime(2026, 11, 2, 10, 12);
const at = (hour: number, minute = 0) => viennaTime(2026, 11, 2, hour, minute);
const LENA = users.USER.id;

type Handler = NonNullable<FakeApiOverrides['other']>;

/**
 * Lena ist seit 10:01 in I-2.01 (DIGITAL) eingecheckt und, damit beide Zugangsarten auf einer
 * Seite stehen, auch in IV-0.01 (Schlüsselbox); beide Buchungen laufen von 10:00 bis 11:00.
 */
function lenaCheckedIn(): FakeBookingApi {
  return createFakeBookingApi({
    bookings: [
      fakeBooking({
        id: 801,
        roomId: 12,
        userId: LENA,
        start: at(10),
        end: at(11),
        status: 'CHECKED_IN',
        checkedInAt: at(10, 1),
        checkinSource: 'APP',
      }),
      fakeBooking({
        id: 802,
        roomId: 41,
        userId: LENA,
        start: at(10),
        end: at(11),
        status: 'CHECKED_IN',
        checkedInAt: at(10, 2),
        checkinSource: 'APP',
      }),
    ],
  });
}

function renderPage({
  store = lenaCheckedIn(),
  devices = createFakeDeviceApi(store),
  before,
}: { store?: FakeBookingApi; devices?: FakeDeviceApi; before?: Handler } = {}) {
  const fetchMock = installFakeApi({
    other: async (request) => (await before?.(request)) ?? devices.handle(request),
    bookings: store.handle,
  });
  tokenStore.set(`token-${LENA}`);
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/buchungen?ansicht=aktuell']}>
        <Routes>
          <Route path="buchungen" element={<MyBookingsPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return { store, devices, fetchMock };
}

function user() {
  return userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
}

function requests(fetchMock: ReturnType<typeof installFakeApi>, method: string, path: string) {
  return fetchMock.mock.calls.filter(
    ([url, init]) =>
      (init?.method ?? 'GET') === method && new URL(String(url), 'http://x').pathname === path,
  );
}

/** Die Gruppe „Geräte im Raum“ in der Karte mit diesem Raumcode. */
async function devicesOf(code: string) {
  const panel = await screen.findByRole('tabpanel');
  const card = (await within(panel).findByText(code)).closest('li')!;
  return within(await within(card).findByRole('group', { name: 'Geräte im Raum' }));
}

/** Zeile eines Geräts: Name und Zustand als Text. */
function row(group: ReturnType<typeof within>, name: string) {
  return group.getByText(name, { selector: 'p' }).closest('li')!;
}

const VENT_PATH = '/api/v1/rooms/12/devices/ventilation';
const LIGHT_PATH = '/api/v1/rooms/12/devices/light';

describe('Gerätepanel auf der Karte „Aktuell“', () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true, now: NOW });
  });

  afterEach(() => {
    cleanup();
    focusManager.setFocused(undefined);
    vi.runOnlyPendingTimers();
    vi.useRealTimers();
    vi.unstubAllGlobals();
    tokenStore.clear();
  });

  it('zeigt bei einer eingecheckten Buchung in einem DIGITAL-Raum Tür, Licht und Lüftung mit Wort', async () => {
    renderPage();
    const group = await devicesOf('I-2.01');

    const toggle = await group.findByRole('switch', { name: 'Lüftung' });
    const light = group.getByRole('switch', { name: 'Licht' });
    expect(row(group, 'Tür')).toHaveTextContent('TürEntriegelt');
    expect(light).toHaveAttribute('aria-checked', 'true');
    expect(light).not.toHaveAttribute('aria-disabled');
    expect(toggle).toHaveAttribute('aria-checked', 'true');
    expect(toggle).not.toHaveAttribute('aria-disabled');
    const hint =
      'Licht und Lüftung schaltest du selbst, solange deine Buchung läuft. Am Ende geht das Licht aus, eine laufende Lüftung noch 10 Minuten später.';
    expect(toggle).toHaveAccessibleDescription(hint);
    expect(light).toHaveAccessibleDescription(hint);
    // Zeichen gibt es zu jedem Gerät, für Screenreader ausgeblendet
    for (const name of ['Tür', 'Licht', 'Lüftung']) {
      expect(row(group, name).querySelector('svg[aria-hidden="true"]')).not.toBeNull();
    }
  });

  it('zeigt bei der Schlüsselbox kein Panel, sondern einen Hinweis zur Zugangsart', async () => {
    const { fetchMock } = renderPage();
    const group = await devicesOf('IV-0.01');

    expect(group.getByText('Keine Gerätesteuerung.').closest('p')).toHaveTextContent(
      'Keine Gerätesteuerung. Der Raum hat eine Schlüsselbox, Licht und Lüftung bedienst du im Raum selbst.',
    );
    expect(group.queryByRole('switch')).not.toBeInTheDocument();
    expect(group.queryByRole('listitem')).not.toBeInTheDocument();
    // Für die Schlüsselbox fragt die Seite gar nicht erst nach Geräten
    await screen.findByRole('switch', { name: 'Lüftung' });
    expect(requests(fetchMock, 'GET', '/api/v1/rooms/41/devices')).toHaveLength(0);
  });

  it('spiegelt das Umschalten sofort, noch bevor der Server antwortet, und behält dann seinen Stand', async () => {
    const ui = user();
    let answer: () => void = () => {};
    const gate = new Promise<void>((resolve) => (answer = resolve));
    const { devices, fetchMock } = renderPage({
      before: async (request) => {
        if (request.url.pathname === VENT_PATH) await gate;
        return undefined;
      },
    });
    const group = await devicesOf('I-2.01');
    const toggle = await group.findByRole('switch', { name: 'Lüftung' });

    await ui.click(toggle);

    // Der Server hat noch nicht geantwortet
    expect(toggle).toHaveAttribute('aria-checked', 'false');
    expect(toggle).toHaveTextContent('Aus');
    expect(toggle).toHaveAttribute('aria-busy', 'true');
    expect(row(group, 'Lüftung')).toHaveTextContent('Wird ausgeschaltet …');
    expect(JSON.parse(String(requests(fetchMock, 'POST', VENT_PATH)[0]?.[1]?.body))).toEqual({
      on: false,
    });

    answer();
    await waitFor(() => expect(toggle).not.toHaveAttribute('aria-busy'));
    expect(toggle).toHaveAttribute('aria-checked', 'false');
    // Die Antwort sagt „unterwegs“; nach 2 s fragt das Panel nach, dann ist der Befehl bestätigt
    await act(() => vi.advanceTimersByTimeAsync(2_000));
    await waitFor(() => expect(row(group, 'Lüftung')).toHaveTextContent('Von dir geschaltet'));
    expect(toggle).toHaveAttribute('aria-checked', 'false');
    expect(devices.events.at(-1)).toMatchObject({
      roomId: 12,
      device: 'VENTILATION',
      action: 'OFF',
      actor: 'USER',
    });
  });

  it('schaltet das Licht während der Buchung von Hand aus und wieder an (INT-101)', async () => {
    const ui = user();
    const { devices, fetchMock } = renderPage();
    const group = await devicesOf('I-2.01');
    const light = await group.findByRole('switch', { name: 'Licht' });

    await ui.click(light);

    expect(JSON.parse(String(requests(fetchMock, 'POST', LIGHT_PATH)[0]?.[1]?.body))).toEqual({
      on: false,
    });
    await waitFor(() => expect(light).not.toHaveAttribute('aria-busy'));
    expect(light).toHaveAttribute('aria-checked', 'false');
    await act(() => vi.advanceTimersByTimeAsync(2_000));
    await waitFor(() => expect(row(group, 'Licht')).toHaveTextContent('Von dir geschaltet'));
    // Die Lüftung bleibt davon unberührt
    expect(group.getByRole('switch', { name: 'Lüftung' })).toHaveAttribute('aria-checked', 'true');
    expect(requests(fetchMock, 'POST', VENT_PATH)).toHaveLength(0);
    expect(devices.events.at(-1)).toMatchObject({
      roomId: 12,
      device: 'LIGHT',
      action: 'OFF',
      actor: 'USER',
    });

    await ui.click(light);
    await waitFor(() => expect(light).toHaveAttribute('aria-checked', 'true'));
    await waitFor(() =>
      expect(devices.events.at(-1)).toMatchObject({ device: 'LIGHT', action: 'ON', actor: 'USER' }),
    );
  });

  it('sagt beim Licht ohne Verbindung, dass es an bleibt', async () => {
    const ui = user();
    renderPage({
      before: (request) => (request.url.pathname === LIGHT_PATH ? networkError() : undefined),
    });
    const group = await devicesOf('I-2.01');
    const light = await group.findByRole('switch', { name: 'Licht' });

    await ui.click(light);

    await waitFor(() => expect(light).toHaveAttribute('aria-checked', 'true'));
    expect(group.getByRole('status', { name: 'Ergebnis beim Umschalten' })).toHaveTextContent(
      'Das Licht bleibt an. Keine Verbindung zum Server.',
    );
  });

  it('behält die Wahl, wenn eine Abfrage von vor dem Umschalten erst danach zurückkommt', async () => {
    const ui = user();
    let answerPost: () => void = () => {};
    const postGate = new Promise<void>((resolve) => (answerPost = resolve));
    let answerRead: () => void = () => {};
    const readGate = new Promise<void>((resolve) => (answerRead = resolve));
    let holdReads = false;
    const { devices, fetchMock } = renderPage({
      before: async (request) => {
        if (request.url.pathname === VENT_PATH) await postGate;
        if (holdReads && request.url.pathname === '/api/v1/rooms/12/devices') {
          // Der Server liest den Stand jetzt (Lüftung noch an), die Antwort kommt erst später an
          const stale = await devices.handle(request);
          await readGate;
          return stale;
        }
        return undefined;
      },
    });
    const group = await devicesOf('I-2.01');
    const toggle = await group.findByRole('switch', { name: 'Lüftung' });
    const reads = () => requests(fetchMock, 'GET', '/api/v1/rooms/12/devices').length;

    await ui.click(toggle);
    expect(toggle).toHaveAttribute('aria-checked', 'false');
    // Während das Umschalten läuft, kommt jemand zurück ins Fenster: die Seite fragt neu
    holdReads = true;
    const before = reads();
    act(() => focusManager.setFocused(true));
    await waitFor(() => expect(reads()).toBeGreaterThan(before));

    answerPost();
    await waitFor(() => expect(toggle).not.toHaveAttribute('aria-busy'));
    answerRead();
    await act(() => vi.advanceTimersByTimeAsync(0));

    // Die alte Antwort dreht die Wahl nicht zurück
    expect(toggle).toHaveAttribute('aria-checked', 'false');
    expect(row(group, 'Lüftung')).toHaveTextContent('Wird ausgeschaltet …');
  });

  it('nimmt die Wahl bei fehlender Verbindung zurück und sagt ruhig, was bleibt', async () => {
    const ui = user();
    renderPage({
      before: (request) => (request.url.pathname === VENT_PATH ? networkError() : undefined),
    });
    const group = await devicesOf('I-2.01');
    const toggle = await group.findByRole('switch', { name: 'Lüftung' });

    await ui.click(toggle);

    await waitFor(() => expect(toggle).toHaveAttribute('aria-checked', 'true'));
    const result = group.getByRole('status', { name: 'Ergebnis beim Umschalten' });
    expect(result).toHaveTextContent(
      'Die Lüftung bleibt an. Keine Verbindung zum Server. Prüfe deine Verbindung und versuch es noch einmal.',
    );
    expect(toggle).toHaveTextContent('An');

    // Ein zweiter Versuch leert die Meldung bis zur Antwort, sonst bliebe derselbe Satz stumm
    const changes: string[] = [];
    const observer = new MutationObserver(() => changes.push(result.textContent ?? ''));
    observer.observe(result, { childList: true, subtree: true, characterData: true });
    await ui.click(toggle);
    await waitFor(() => expect(changes.at(-1)).toMatch(/^Die Lüftung bleibt an\./));
    observer.disconnect();
    expect(changes[0]).toBe('');
  });

  it('nennt bei einer Ablehnung den Grund des Servers und lädt die Buchungen neu', async () => {
    const ui = user();
    const { fetchMock } = renderPage({
      before: (request) =>
        request.url.pathname === VENT_PATH
          ? json(409, {
              type: 'about:blank',
              status: 409,
              title: 'Conflict',
              detail: 'Die Lüftung lässt sich nur während einer eingecheckten Buchung steuern.',
            })
          : undefined,
    });
    const group = await devicesOf('I-2.01');
    const toggle = await group.findByRole('switch', { name: 'Lüftung' });
    const listLoads = requests(fetchMock, 'GET', '/api/v1/bookings/me').length;

    await ui.click(toggle);

    await waitFor(() =>
      expect(group.getByRole('status', { name: 'Ergebnis beim Umschalten' })).toHaveTextContent(
        'Die Lüftung bleibt an. Die Lüftung lässt sich nur während einer eingecheckten Buchung steuern.',
      ),
    );
    expect(toggle).toHaveAttribute('aria-checked', 'true');
    await waitFor(() =>
      expect(requests(fetchMock, 'GET', '/api/v1/bookings/me').length).toBeGreaterThan(listLoads),
    );
  });

  it('aktualisiert sich per Polling und fragt bei verborgener Seite nicht nach', async () => {
    const { devices, fetchMock } = renderPage();
    const group = await devicesOf('I-2.01');
    await group.findByRole('switch', { name: 'Lüftung' });
    const reads = () => requests(fetchMock, 'GET', '/api/v1/rooms/12/devices').length;

    // Jemand drückt den Taster am Aktor: das Licht meldet aus
    devices.rows[12]!.LIGHT!.reported = false;
    await act(() => vi.advanceTimersByTimeAsync(10_000));
    await waitFor(() => expect(row(group, 'Licht')).toHaveTextContent('Meldet: aus'));

    act(() => focusManager.setFocused(false));
    const hidden = reads();
    await act(() => vi.advanceTimersByTimeAsync(35_000));
    expect(reads()).toBe(hidden);

    // Zurück auf der Seite: sofort neu
    act(() => focusManager.setFocused(true));
    await waitFor(() => expect(reads()).toBeGreaterThan(hidden));
  });

  it('zeigt einen Befehl unterwegs und fragt dann schneller nach, bis er bestätigt ist', async () => {
    const store = lenaCheckedIn();
    const devices = createFakeDeviceApi(store);
    devices.hold = true;
    renderPage({ store, devices });
    const group = await devicesOf('I-2.01');

    await waitFor(() => expect(row(group, 'Tür')).toHaveTextContent('Wird entriegelt …'));
    expect(row(group, 'Licht')).toHaveTextContent('Wird eingeschaltet …');

    devices.release();
    await act(() => vi.advanceTimersByTimeAsync(2_000));
    await waitFor(() => expect(row(group, 'Tür')).toHaveTextContent(/^TürEntriegelt$/));
  });

  it('sperrt die Schalter, wenn Licht und Lüftung gerade nicht übersteuerbar sind, und sagt warum', async () => {
    const ui = user();
    const { fetchMock } = renderPage({
      before: async (request) => {
        if (request.url.pathname !== '/api/v1/rooms/12/devices') return undefined;
        return json(200, {
          roomId: 12,
          controlled: true,
          ventilationOverridable: false,
          lightOverridable: false,
          devices: [
            {
              device: 'DOOR',
              on: true,
              changedBy: 'SYSTEM',
              pending: false,
              reported: null,
              offAt: null,
            },
            {
              device: 'LIGHT',
              on: true,
              changedBy: 'SYSTEM',
              pending: false,
              reported: null,
              offAt: null,
            },
            {
              device: 'VENTILATION',
              on: true,
              changedBy: 'SYSTEM',
              pending: false,
              reported: null,
              offAt: null,
            },
          ],
        });
      },
    });
    const group = await devicesOf('I-2.01');
    const toggle = await group.findByRole('switch', { name: 'Lüftung' });

    const light = group.getByRole('switch', { name: 'Licht' });

    expect(toggle).toHaveAttribute('aria-disabled', 'true');
    expect(light).toHaveAttribute('aria-disabled', 'true');
    expect(toggle).toHaveAccessibleDescription(
      'Licht und Lüftung lassen sich nur während deiner eingecheckten Buchung schalten.',
    );
    await ui.click(toggle);
    await ui.click(light);
    expect(requests(fetchMock, 'POST', VENT_PATH)).toHaveLength(0);
    expect(requests(fetchMock, 'POST', LIGHT_PATH)).toHaveLength(0);
  });

  it('zeigt vor dem Check-in noch kein Panel', async () => {
    const store = createFakeBookingApi({
      bookings: [
        fakeBooking({ id: 803, roomId: 12, userId: LENA, start: at(10, 10), end: at(11) }),
      ],
    });
    const { fetchMock } = renderPage({ store });
    const panel = await screen.findByRole('tabpanel');
    const card = (await within(panel).findByText('I-2.01')).closest('li')!;

    expect(await within(card).findByRole('button', { name: /einchecken/i })).toBeInTheDocument();
    expect(within(card).queryByRole('group', { name: 'Geräte im Raum' })).not.toBeInTheDocument();
    expect(requests(fetchMock, 'GET', '/api/v1/rooms/12/devices')).toHaveLength(0);
  });

  it('sagt, wenn der Gerätezustand nicht lädt, und lädt auf Wunsch neu', async () => {
    const ui = user();
    let failing = true;
    renderPage({
      before: (request) =>
        failing && request.url.pathname === '/api/v1/rooms/12/devices' ? networkError() : undefined,
    });
    const group = await devicesOf('I-2.01');

    expect(await group.findByText('Gerätezustand nicht geladen.')).toBeInTheDocument();
    failing = false;
    await ui.click(group.getByRole('button', { name: 'Erneut laden' }));
    expect(await group.findByRole('switch', { name: 'Lüftung' })).toBeInTheDocument();
  });

  it('sagt bei einem Raum, den der Admin während der Buchung verbirgt, warum es keine Geräte gibt, und fragt nicht weiter', async () => {
    let hidden = false;
    const { fetchMock } = renderPage({
      before: (request) =>
        hidden && request.url.pathname === '/api/v1/rooms/12/devices'
          ? json(404, {
              type: 'about:blank',
              status: 404,
              title: 'Not Found',
              detail: 'Raum 12 existiert nicht.',
            })
          : undefined,
    });
    const group = await devicesOf('I-2.01');
    await group.findByRole('switch', { name: 'Lüftung' });
    const reads = () => requests(fetchMock, 'GET', '/api/v1/rooms/12/devices').length;

    // Der Admin deaktiviert den Raum (oder nimmt Students das Flag): die Buchung läuft weiter
    hidden = true;
    await act(() => vi.advanceTimersByTimeAsync(10_000));
    await waitFor(() =>
      expect(group.getByText('Gerätezustand nicht verfügbar.').closest('p')).toHaveTextContent(
        'Gerätezustand nicht verfügbar. Der Raum ist gerade deaktiviert oder für dich nicht mehr freigegeben.',
      ),
    );
    // Kein veralteter Stand, kein „Lade die Seite neu“, und kein Nachfragen im Takt
    expect(group.queryByRole('switch')).not.toBeInTheDocument();
    expect(group.queryByText(/Lade die Seite neu/)).not.toBeInTheDocument();
    const after = reads();
    await act(() => vi.advanceTimersByTimeAsync(30_000));
    expect(reads()).toBe(after);
    expect(group.getByRole('button', { name: 'Erneut laden' })).toBeInTheDocument();
  });
});

describe('Hinweis statt Gerätepanel', () => {
  it('nennt beim offenen Raum die Zugangsart', () => {
    const booking: MyBooking = {
      id: 1,
      roomId: 21,
      roomName: 'II-0.03 Lernraum',
      floorName: 'Erdgeschoss',
      buildingName: 'MCI II',
      walkMinutes: 1,
      start: NOW.toISOString(),
      end: NOW.toISOString(),
      status: 'CHECKED_IN',
      checkinDeadline: NOW.toISOString(),
      checkedInAt: NOW.toISOString(),
      access: { type: 'OPEN' },
    };
    const client = new QueryClient();
    render(
      <QueryClientProvider client={client}>
        <BookingDevices booking={booking} />
      </QueryClientProvider>,
    );
    const group = screen.getByRole('group', { name: 'Geräte im Raum' });
    expect(group).toHaveTextContent(
      'Keine Gerätesteuerung. Der Raum ist offen, Licht und Lüftung bedienst du im Raum selbst.',
    );
    expect(screen.queryByRole('switch')).not.toBeInTheDocument();
    cleanup();
  });
});
