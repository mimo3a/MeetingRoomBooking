import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { toast } from 'sonner';
import { AuthProvider } from '@/auth/AuthContext';
import { tokenStore } from '@/auth/tokenStore';
import { Toaster } from '@/components/ui/Toaster';
import { viennaTime } from '@/lib/zone';
import { AdminPage } from '@/pages/AdminPage';
import { createFakeAdminApi } from '@/test/fakeAdminApi';
import {
  createFakeBookingApi,
  fakeBooking,
  installFakeApi,
  users,
  type FakeBookingApi,
} from '@/test/fakeApi';

/** Mittwoch, 14. Oktober 2026, 10:42 in Wien. */
const NOW = viennaTime(2026, 10, 14, 10, 42);
const at = (hour: number, minute = 0, day = 14) => viennaTime(2026, 10, day, hour, minute);

function LocationProbe() {
  const { pathname, search } = useLocation();
  return <p data-testid="location">{pathname + search}</p>;
}

/**
 * „Alle Buchungen“ in der Verwaltung als Admin, mit Räumen der Verwaltung und Buchungen im Speicher.
 * Mit `AuthProvider` wie in der App: Die Seite erkennt so die eigenen Buchungen des Admins.
 */
function renderPage({
  path = '/verwaltung/buchungen',
  store = createFakeBookingApi(),
}: { path?: string; store?: FakeBookingApi } = {}) {
  const admin = createFakeAdminApi();
  const fetchMock = installFakeApi({ other: admin.handle, bookings: store.handle });
  tokenStore.set(`token-${users.ADMIN.id}`);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <AuthProvider>
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route path="verwaltung/*" element={<AdminPage />} />
          </Routes>
          <LocationProbe />
        </MemoryRouter>
        <Toaster />
      </AuthProvider>
    </QueryClientProvider>,
  );
  return { store, fetchMock };
}

/** Abfrage-Parameter der letzten Anfrage an die Admin-Liste. */
function lastListQuery(fetchMock: ReturnType<typeof installFakeApi>): Record<string, string> {
  const call = fetchMock.mock.calls
    .map(([url]) => new URL(String(url), 'http://x'))
    .filter((url) => url.pathname === '/api/v1/admin/bookings')
    .at(-1);
  return Object.fromEntries(call?.searchParams ?? []);
}

function user() {
  return userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
}

function list() {
  return screen.getByRole('region', { name: 'Buchungen' });
}

async function rows() {
  await within(list()).findAllByRole('listitem');
  return within(list()).getAllByRole('listitem');
}

describe('AdminBookingsPage', () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true, now: NOW });
    // jsdom scrollt nicht
    Element.prototype.scrollIntoView = vi.fn();
  });

  afterEach(() => {
    toast.dismiss();
    cleanup();
    vi.runOnlyPendingTimers();
    vi.useRealTimers();
    vi.unstubAllGlobals();
    tokenStore.clear();
  });

  it('steht als „Alle Buchungen“ in der Unternavigation der Verwaltung', async () => {
    renderPage();
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Alle Buchungen' }),
    ).toBeInTheDocument();
    const nav = screen.getByRole('navigation', { name: 'Bereiche der Verwaltung' });
    expect(within(nav).getByRole('link', { name: 'Alle Buchungen' })).toHaveAttribute(
      'aria-current',
      'page',
    );
  });

  it('listet ab heute alle Buchungen mit Person, Status und Stornieren', async () => {
    const { fetchMock } = renderPage();

    expect(await within(list()).findByText('4 Buchungen')).toBeInTheDocument();
    // Ohne Filter ab heute 00:00 in Wien (13.10. 22:00 UTC), erste Seite mit 20 Einträgen
    expect(lastListQuery(fetchMock)).toEqual({
      from: '2026-10-13T22:00:00.000Z',
      page: '0',
      size: '20',
    });
    const [running, meeting, salon, sara] = await rows();
    expect(running).toHaveTextContent('Heute 10:27 bis 11:27');
    expect(running).toHaveTextContent('I-2.01 Konferenz');
    expect(running).toHaveTextContent('MCI I · Eingecheckt um 10:28 in der App');
    expect(running).toHaveTextContent('Lena Lehrendelena@demo.mci.local');
    expect(running).toHaveTextContent('Eingecheckt');
    expect(meeting).toHaveTextContent('Reserviert');
    expect(salon).toHaveTextContent('Morgen 08:00 bis 09:30');
    expect(
      within(sara!).getByRole('button', {
        name: 'Buchung von Sara Studentin in I-2.01 Konferenz morgen von 16:00 bis 17:00 stornieren',
      }),
    ).toBeInTheDocument();
  });

  it('filtert nach Raum, auch deaktivierte stehen zur Wahl, und schreibt den Filter in die Adresse', async () => {
    const ui = user();
    const { fetchMock } = renderPage();
    await rows();

    const select = screen.getByRole('combobox', { name: 'Raum' });
    expect(
      await within(select).findByRole('option', { name: 'I-0.15 Projektraum (deaktiviert)' }),
    ).toBeInTheDocument();
    const groups = within(select).getAllByRole('group');
    expect(groups.map((group) => group.getAttribute('label'))).toEqual(['MCI I', 'MCI IV']);

    await ui.selectOptions(select, 'I-2.01 Konferenz');
    await waitFor(() => expect(lastListQuery(fetchMock).room).toBe('12'));
    expect(screen.getByTestId('location')).toHaveTextContent('/verwaltung/buchungen?raum=12');
    await waitFor(() => expect(within(list()).getByText('2 Buchungen')).toBeInTheDocument());
  });

  it('filtert nach Zeitraum: Tage in Wien, „Bis“ einschließlich', async () => {
    const { fetchMock } = renderPage();
    await rows();

    fireEvent.change(screen.getByLabelText('Von'), { target: { value: '2026-10-15' } });
    fireEvent.change(screen.getByLabelText('Bis'), { target: { value: '2026-10-15' } });

    await waitFor(() =>
      expect(lastListQuery(fetchMock)).toMatchObject({
        from: '2026-10-14T22:00:00.000Z',
        to: '2026-10-15T22:00:00.000Z',
      }),
    );
    await waitFor(() => expect(within(list()).getByText('2 Buchungen')).toBeInTheDocument());
    expect(screen.getByTestId('location')).toHaveTextContent('von=2026-10-15&bis=2026-10-15');
  });

  it('sagt am Feld, wenn „Bis“ vor „Von“ liegt, und fragt dann nicht an', async () => {
    const { fetchMock } = renderPage();
    await rows();
    const before = fetchMock.mock.calls.length;

    fireEvent.change(screen.getByLabelText('Bis'), { target: { value: '2026-10-12' } });

    expect(await screen.findByLabelText('Bis')).toHaveAccessibleDescription(
      '„Bis“ liegt vor „Von“. Wähle einen Tag ab dem ersten.',
    );
    expect(screen.getByRole('heading', { name: 'Zeitraum passt nicht' })).toBeInTheDocument();
    // Die Zahl der vorigen Abfrage gilt nicht mehr
    expect(within(list()).queryByText('4 Buchungen')).not.toBeInTheDocument();
    const listCalls = fetchMock.mock.calls
      .slice(before)
      .filter(([url]) => String(url).includes('/admin/bookings'));
    expect(listCalls).toHaveLength(0);
  });

  it('zeigt mit leerem „Von“ auch alle früheren Buchungen', async () => {
    const { fetchMock } = renderPage();
    await rows();

    fireEvent.change(screen.getByLabelText('Von'), { target: { value: '' } });

    await waitFor(() => expect(within(list()).getByText('7 Buchungen')).toBeInTheDocument());
    expect(lastListQuery(fetchMock).from).toBeUndefined();
    expect(screen.getByText('Leer: auch alle früheren Buchungen.')).toBeInTheDocument();
  });

  it('filtert über den Namen in einer Zeile nach der Person und hebt den Filter wieder auf', async () => {
    const ui = user();
    const { fetchMock } = renderPage();
    await rows();

    await ui.click(screen.getByRole('button', { name: 'Nur Buchungen von Sara Studentin zeigen' }));

    // Die Schaltfläche ist danach weg: Der Fokus steht auf der Liste, nicht auf `body`
    const heading = screen.getByRole('heading', { level: 2, name: 'Buchungen' });
    expect(heading).toHaveFocus();
    await waitFor(() => expect(lastListQuery(fetchMock).user).toBe(String(users.STUDENT.id)));
    expect(await screen.findByText('Sara Studentin', { selector: 'form bdi' })).toBeInTheDocument();
    await waitFor(() => expect(within(list()).getByText('1 Buchung')).toBeInTheDocument());
    // Gefiltert sind die Namen keine Schaltflächen mehr
    expect(screen.queryByRole('button', { name: /^Nur Buchungen von/ })).not.toBeInTheDocument();

    await ui.click(screen.getByRole('button', { name: 'Alle Personen zeigen' }));
    expect(heading).toHaveFocus();
    await waitFor(() => expect(lastListQuery(fetchMock).user).toBeUndefined());
    await waitFor(() => expect(within(list()).getByText('4 Buchungen')).toBeInTheDocument());
  });

  it('setzt alle Filter auf einmal zurück', async () => {
    const ui = user();
    renderPage({ path: '/verwaltung/buchungen?raum=12&von=&person=2' });
    await rows();

    await ui.click(screen.getByRole('button', { name: 'Filter zurücksetzen' }));
    await waitFor(() =>
      expect(screen.getByTestId('location')).toHaveTextContent(/^\/verwaltung\/buchungen$/),
    );
    expect(screen.queryByRole('button', { name: 'Filter zurücksetzen' })).not.toBeInTheDocument();
  });

  it('blättert seitenweise und setzt den Fokus auf die Überschrift der Liste', async () => {
    const ui = user();
    const many = Array.from({ length: 25 }, (_, index) =>
      fakeBooking({
        id: 700 + index,
        roomId: 11,
        userId: users.USER.id,
        start: at(8 + (index % 12), 0, 15 + Math.floor(index / 12)),
        end: at(9 + (index % 12), 0, 15 + Math.floor(index / 12)),
      }),
    );
    const { fetchMock } = renderPage({ store: createFakeBookingApi({ bookings: many }) });

    expect(await within(list()).findByText('25 Buchungen')).toBeInTheDocument();
    expect(await rows()).toHaveLength(20);
    const pages = screen.getByRole('navigation', { name: 'Seiten' });
    expect(pages).toHaveTextContent('Seite 1 von 2');
    expect(within(pages).getByRole('button', { name: 'Vorherige Seite' })).toBeDisabled();

    await ui.click(within(pages).getByRole('button', { name: 'Nächste Seite' }));
    await waitFor(() => expect(lastListQuery(fetchMock).page).toBe('1'));
    await waitFor(() => expect(within(list()).getAllByRole('listitem')).toHaveLength(5));
    expect(screen.getByRole('heading', { level: 2, name: 'Buchungen' })).toHaveFocus();
    expect(screen.getByTestId('location')).toHaveTextContent('seite=2');
    expect(screen.getByRole('navigation', { name: 'Seiten' })).toHaveTextContent('Seite 2 von 2');

    // Ein neuer Filter beginnt wieder auf der ersten Seite
    await ui.selectOptions(screen.getByRole('combobox', { name: 'Raum' }), 'I-1.04 Meeting');
    await waitFor(() => expect(lastListQuery(fetchMock)).toMatchObject({ room: '11', page: '0' }));
    expect(screen.getByTestId('location')).not.toHaveTextContent('seite=');
  });

  it('storniert eine fremde Buchung nach Rückfrage, die die Person nennt', async () => {
    const ui = user();
    const { store, fetchMock } = renderPage();
    const sara = (await rows())[3]!;

    await ui.click(within(sara).getByRole('button', { name: /stornieren$/ }));
    const dialog = await screen.findByRole('alertdialog', { name: 'Buchung stornieren?' });
    expect(dialog).toHaveAccessibleDescription(
      'I-2.01 Konferenz morgen von 16:00 bis 17:00, gebucht von Sara Studentin. Der Raum ist danach sofort wieder frei, und Sara Studentin sieht die Buchung als storniert. Das lässt sich nicht rückgängig machen.',
    );
    expect(within(dialog).getByRole('button', { name: 'Behalten' })).toHaveFocus();
    await ui.click(within(dialog).getByRole('button', { name: 'Stornieren' }));

    expect(await screen.findByText('Buchung storniert')).toBeInTheDocument();
    expect(
      fetchMock.mock.calls.filter(
        ([url, init]) => init?.method === 'DELETE' && String(url).endsWith('/bookings/507'),
      ),
    ).toHaveLength(1);
    expect(store.bookings.find((booking) => booking.id === 507)?.status).toBe('CANCELLED');
    await waitFor(() =>
      expect(within(list()).getAllByRole('listitem')[3]).toHaveTextContent('Storniert'),
    );
    expect(
      within(within(list()).getAllByRole('listitem')[3]!).queryByRole('button', {
        name: /stornieren$/,
      }),
    ).not.toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getByRole('heading', { level: 2, name: 'Buchungen' })).toHaveFocus(),
    );
  });

  it('sagt in der Rückfrage, wenn die Person gerade eingecheckt ist', async () => {
    const ui = user();
    renderPage();
    const [running] = await rows();

    await ui.click(within(running!).getByRole('button', { name: /stornieren$/ }));
    expect(
      await screen.findByRole('alertdialog', { name: 'Buchung stornieren?' }),
    ).toHaveAccessibleDescription(
      'I-2.01 Konferenz heute von 10:27 bis 11:27, gebucht von Lena Lehrende. Lena Lehrende ist gerade eingecheckt. Der Raum ist danach sofort wieder frei, und Lena Lehrende sieht die Buchung als storniert. Das lässt sich nicht rückgängig machen.',
    );
  });

  it('fragt bei der eigenen Buchung des Admins ohne „gebucht von“', async () => {
    const ui = user();
    renderPage({
      store: createFakeBookingApi({
        bookings: [
          fakeBooking({ id: 900, roomId: 11, userId: users.ADMIN.id, start: at(15), end: at(16) }),
        ],
      }),
    });
    // `/me` (AuthProvider) fragt schon beim Start, vor der Liste: Danach kennt die Seite den Admin
    const [own] = await rows();

    await ui.click(within(own!).getByRole('button', { name: /stornieren$/ }));
    expect(
      await screen.findByRole('alertdialog', { name: 'Buchung stornieren?' }),
    ).toHaveAccessibleDescription(
      'I-1.04 Meeting heute von 15:00 bis 16:00. Der Raum ist danach sofort wieder für andere frei. Das lässt sich nicht rückgängig machen.',
    );
  });
});
