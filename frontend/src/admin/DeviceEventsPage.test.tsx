import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import type { DeviceEvent } from '@/api/devices';
import { tokenStore } from '@/auth/tokenStore';
import { viennaTime } from '@/lib/zone';
import { headerTitleFor, pageTitleFor } from '@/navigation';
import { AdminPage } from '@/pages/AdminPage';
import { createFakeAdminApi } from '@/test/fakeAdminApi';
import { createFakeBookingApi, installFakeApi, networkError, users } from '@/test/fakeApi';
import { createFakeDeviceApi, type FakeDeviceApi } from '@/test/fakeDeviceApi';
import { wholeText } from '@/test/text';

/** Montag, 2. November 2026, 10:30 in Wien. */
const NOW = viennaTime(2026, 11, 2, 10, 30);
const PATH = '/verwaltung/ereignislog';

function LocationProbe() {
  const { pathname, search } = useLocation();
  return <p data-testid="location">{pathname + search}</p>;
}

/**
 * Im Log stehen 25 Einträge von I-1.04 (DIGITAL, je eine Minute auseinander, der neueste um 10:25,
 * der älteste am Freitag davor) und 3 von I-2.01, darunter die Lüftung, die Lena von Hand
 * ausgeschaltet hat.
 */
function seedLog(devices: FakeDeviceApi) {
  const push = (patch: Omit<DeviceEvent, 'id' | 'roomName'>) =>
    devices.events.push({
      id: devices.events.length + 1,
      roomName: patch.roomId === 11 ? 'I-1.04 Meeting' : 'I-2.01 Konferenz',
      ...patch,
    });
  for (let index = 0; index < 24; index += 1) {
    push({
      roomId: 11,
      device: index % 2 ? 'LIGHT' : 'DOOR',
      action: index % 2 ? 'ON' : 'UNLOCK',
      actor: 'SYSTEM',
      at: viennaTime(2026, 11, 2, 10, 1 + index).toISOString(),
    });
  }
  push({
    roomId: 11,
    device: 'DOOR',
    action: 'PIN_PROVISIONED',
    actor: 'SYSTEM',
    at: viennaTime(2026, 10, 30, 17, 4, 9).toISOString(),
  });
  push({ roomId: 12, device: 'DOOR', action: 'PIN_ACCEPTED', actor: 'USER', at: at(10, 0, 5) });
  push({ roomId: 12, device: 'LIGHT', action: 'REPORTED_OFF', actor: 'SYSTEM', at: at(10, 3) });
  push({ roomId: 12, device: 'VENTILATION', action: 'OFF', actor: 'USER', at: at(10, 28, 41) });
}

function at(hour: number, minute: number, second = 0) {
  return viennaTime(2026, 11, 2, hour, minute, second).toISOString();
}

function renderPage({ path = PATH, failLog = false }: { path?: string; failLog?: boolean } = {}) {
  const store = createFakeBookingApi({ bookings: [] });
  const devices = createFakeDeviceApi(store);
  seedLog(devices);
  const admin = createFakeAdminApi();
  const fetchMock = installFakeApi({
    other: async (request) => {
      if (failLog && request.url.pathname.endsWith('/admin/devices/events')) return networkError();
      return (await devices.handle(request)) ?? admin.handle(request);
    },
  });
  tokenStore.set(`token-${users.ADMIN.id}`);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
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
  return { devices, fetchMock };
}

function user() {
  return userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
}

/** Zellen jeder Zeile der Tabelle als Text (ohne Kopfzeile). */
function rows(name: RegExp | string): string[][] {
  return within(screen.getByRole('table', { name }))
    .getAllByRole('row')
    .slice(1)
    .map((row) =>
      within(row)
        .getAllByRole('cell')
        .map((cell) => cell.textContent ?? ''),
    );
}

function headers(name: RegExp | string): string[] {
  return within(screen.getByRole('table', { name }))
    .getAllByRole('columnheader')
    .map((header) => header.textContent ?? '');
}

const ALL = 'Ereignislog aller Räume, neueste zuerst';

describe('DeviceEventsPage', () => {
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

  it('steht als Unterseite der Verwaltung mit eigenem Titel da, nur für Admins', async () => {
    renderPage();

    expect(screen.getByRole('heading', { level: 1, name: 'Ereignislog' })).toBeInTheDocument();
    const nav = screen.getByRole('navigation', { name: 'Bereiche der Verwaltung' });
    expect(within(nav).getByRole('link', { name: 'Ereignislog' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(pageTitleFor(PATH, 'ADMIN')).toBe('Ereignislog');
    expect(headerTitleFor(PATH, 'ADMIN')).toBe('Ereignislog');
    expect(pageTitleFor(PATH, 'USER')).toBe('Kein Zugriff');
    await screen.findByRole('table', { name: ALL });
  });

  it('zeigt ohne Wahl alle Räume mit Zeit, Raum, Gerät, Aktion und Auslöser, neueste zuerst', async () => {
    renderPage();
    await screen.findByRole('table', { name: ALL });

    expect(headers(ALL)).toEqual(['Zeit', 'Raum', 'Gerät', 'Aktion', 'Auslöser']);
    expect(screen.getByRole('combobox', { name: 'Raum' })).toHaveValue('');
    expect(screen.getByText('28 Einträge, neueste zuerst')).toBeInTheDocument();
    const shown = rows(ALL);
    expect(shown).toHaveLength(20);
    expect(shown[0]).toEqual(['10:28:41', 'I-2.01 Konferenz', 'Lüftung', 'aus', 'Person']);
    expect(shown[1]).toEqual(['10:24:00', 'I-1.04 Meeting', 'Licht', 'an', 'System']);
    expect(screen.getByText('20 von 28 geladen')).toBeInTheDocument();
  });

  it('lädt mit „Mehr laden“ die nächste Seite und setzt den Fokus auf den ersten neuen Eintrag', async () => {
    const ui = user();
    const { fetchMock } = renderPage();
    await screen.findByRole('table', { name: ALL });

    await ui.click(screen.getByRole('button', { name: 'Mehr laden' }));

    await waitFor(() => expect(rows(ALL)).toHaveLength(28));
    const shown = rows(ALL);
    // Der älteste vom Freitag mit Tag über der Uhrzeit, die Rückmeldung mit „Gerät“
    expect(shown.at(-1)?.[0]).toMatch(/^Fr\.? 30\.10\.17:04:09$/);
    expect(shown.at(-1)?.slice(2)).toEqual(['Tür', 'PIN an Tür-System übergeben', 'System']);
    expect(shown.find((cells) => cells[3] === 'meldet aus')?.[4]).toBe('Gerät');
    expect(document.activeElement).toBe(
      within(screen.getByRole('table', { name: ALL })).getAllByRole('row')[21]!.firstElementChild,
    );
    // Alles geladen: keine Schaltfläche mehr
    expect(screen.queryByRole('button', { name: 'Mehr laden' })).not.toBeInTheDocument();
    const pages = fetchMock.mock.calls
      .map(([url]) => new URL(String(url), 'http://x'))
      .filter((url) => url.pathname.endsWith('/admin/devices/events'))
      .map((url) => url.searchParams.get('page'));
    expect(pages).toContain('1');
  });

  it('filtert nach Raum, merkt ihn in der Adresse und lässt dann die Spalte Raum weg', async () => {
    const ui = user();
    renderPage();
    await screen.findByRole('table', { name: ALL });

    await ui.selectOptions(screen.getByRole('combobox', { name: 'Raum' }), 'I-2.01 Konferenz');

    expect(screen.getByTestId('location')).toHaveTextContent(`${PATH}?raum=12`);
    const name = 'Ereignislog von I-2.01 Konferenz, neueste zuerst';
    await screen.findByRole('table', { name });
    expect(headers(name)).toEqual(['Zeit', 'Gerät', 'Aktion', 'Auslöser']);
    expect(rows(name)).toEqual([
      ['10:28:41', 'Lüftung', 'aus', 'Person'],
      ['10:03:00', 'Licht', 'meldet aus', 'Gerät'],
      ['10:00:05', 'Tür', 'PIN eingegeben, angenommen', 'Person'],
    ]);
    expect(screen.getByText(/^3 Einträge in/)).toHaveTextContent(
      '3 Einträge in I-2.01 Konferenz, neueste zuerst',
    );
    expect(screen.queryByRole('button', { name: 'Mehr laden' })).not.toBeInTheDocument();

    // Zurück zu allen Räumen
    await ui.selectOptions(screen.getByRole('combobox', { name: 'Raum' }), 'Alle Räume');
    expect(screen.getByTestId('location')).toHaveTextContent(new RegExp(`^${PATH}$`));
  });

  it('bietet nur Räume mit Zugangsart „Digital“ an und nimmt den Raum aus der Adresse', async () => {
    renderPage({ path: `${PATH}?raum=11` });
    const select = screen.getByRole('combobox', { name: 'Raum' });
    await waitFor(() => expect(select).toHaveValue('11'));

    expect(
      within(select)
        .getAllByRole('option')
        .map((option) => option.textContent),
    ).toEqual([
      'Alle Räume',
      'I-0.15 Projektraum (deaktiviert)',
      'I-1.04 Meeting',
      'I-2.01 Konferenz',
    ]);
    expect(select).toHaveAccessibleDescription(
      'Geräte und Türsystem haben nur Räume mit Zugangsart „Digital“.',
    );
    await screen.findByRole('table', { name: 'Ereignislog von I-1.04 Meeting, neueste zuerst' });
  });

  it('zeigt einen Raum aus einem Link, den es im Filter nicht gibt, und ohne Einträge den leeren Zustand', async () => {
    // IV-0.01 ist eine Schlüsselbox: kein Gerät, also auch kein Eintrag
    renderPage({ path: `${PATH}?raum=41` });

    expect(await screen.findByText('Noch keine Ereignisse')).toBeInTheDocument();
    const select = screen.getByRole('combobox', { name: 'Raum' });
    await waitFor(() => expect(select).toHaveValue('41'));
    expect(
      within(select).getByRole('option', { name: 'IV-0.01 Altbau Salon' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(wholeText('0 Einträge in IV-0.01 Altbau Salon, neueste zuerst')),
    ).toBeInTheDocument();
    cleanup();

    // Einen Raum, den es gar nicht gibt, nennt die Seite ehrlich
    renderPage({ path: `${PATH}?raum=999` });
    expect(await screen.findByText('Noch keine Ereignisse')).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getByRole('option', { name: 'Raum aus dem Link' })).toBeInTheDocument(),
    );
  });

  it('lädt alle 10 s neu', async () => {
    const { devices } = renderPage({ path: `${PATH}?raum=12` });
    const name = 'Ereignislog von I-2.01 Konferenz, neueste zuerst';
    await screen.findByRole('table', { name });

    devices.record(12, 'VENTILATION', 'ON', 'USER');
    await act(() => vi.advanceTimersByTimeAsync(10_000));

    await waitFor(() => expect(rows(name)).toHaveLength(4));
    expect(rows(name)[0]?.slice(1)).toEqual(['Lüftung', 'an', 'Person']);
  });

  it('sagt, wenn das Log nicht lädt, und bietet „Erneut laden“', async () => {
    renderPage({ failLog: true });

    expect(await screen.findByText('Ereignislog konnte nicht geladen werden')).toBeInTheDocument();
    expect(screen.getByText(/Keine Verbindung zum Server/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Erneut laden' })).toBeInTheDocument();
  });
});
