import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import type { Booking } from '@/api/bookings';
import { tokenStore } from '@/auth/tokenStore';
import { BookingDone } from '@/booking/BookingDone';
import { viennaTime } from '@/lib/zone';
import { MyBookingsPage } from '@/pages/MyBookingsPage';
import {
  createFakeBookingApi,
  installFakeApi,
  json,
  networkError,
  rooms,
  users,
  type FakeApiOverrides,
} from '@/test/fakeApi';

/** Mittwoch, 14. Oktober 2026, 10:42 in Wien (wie `MyBookingsPage.test.tsx`). */
const NOW = viennaTime(2026, 10, 14, 10, 42);
const LENA = users.USER.id;

type Handler = NonNullable<FakeApiOverrides['calendar']>;

/** Fängt den Download ab (jsdom navigiert nicht): Dateiname und Inhalt jedes Klicks. */
function captureDownloads() {
  const files: { name: string; blob: Blob }[] = [];
  const blobs = new Map<string, Blob>();
  const original = { create: URL.createObjectURL, revoke: URL.revokeObjectURL };
  URL.createObjectURL = (blob: Blob) => {
    const url = `blob:test-${blobs.size}`;
    blobs.set(url, blob);
    return url;
  };
  URL.revokeObjectURL = () => {};
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
    this: HTMLAnchorElement,
  ) {
    files.push({ name: this.download, blob: blobs.get(this.getAttribute('href') ?? '')! });
  });
  return {
    files,
    restore() {
      URL.createObjectURL = original.create;
      URL.revokeObjectURL = original.revoke;
    },
  };
}

function renderPage(before?: Handler) {
  const store = createFakeBookingApi();
  const fetchMock = installFakeApi({ bookings: store.handle, calendar: before });
  tokenStore.set(`token-${LENA}`);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/buchungen?ansicht=kommend']}>
        <Routes>
          <Route path="buchungen" element={<MyBookingsPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return { fetchMock };
}

function user() {
  return userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
}

async function rowOf(code: string) {
  const panel = await screen.findByRole('tabpanel');
  return (await within(panel).findByText(code)).closest('li')!;
}

describe('Zum Kalender hinzufügen', () => {
  let downloads: ReturnType<typeof captureDownloads>;

  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true, now: NOW });
    downloads = captureDownloads();
  });

  afterEach(() => {
    cleanup();
    vi.runOnlyPendingTimers();
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    downloads.restore();
    tokenStore.clear();
  });

  it('steht bei jeder kommenden Buchung mit einem Namen, der die Buchung nennt', async () => {
    renderPage();

    const keybox = await rowOf('IV-0.01');
    expect(
      within(keybox).getByRole('button', {
        name: 'Zum Kalender hinzufügen: IV-0.01 Altbau Salon morgen von 08:00 bis 09:30',
      }),
    ).toHaveTextContent('Zum Kalender hinzufügen');
    expect(
      within(await rowOf('I-1.04')).getByRole('button', { name: /^Zum Kalender hinzufügen: / }),
    ).toBeVisible();
    // Abo für alle Buchungen unter der Liste
    expect(screen.getByRole('region', { name: 'Kalender-Abo' })).toBeVisible();
  });

  it('nicht bei vergangenen und nicht bei der laufenden Buchung', async () => {
    renderPage();
    const events = user();
    await rowOf('IV-0.01');

    await events.click(screen.getByRole('tab', { name: /^Vergangen/ }));
    const past = await screen.findByRole('tabpanel');
    await within(past).findAllByText('I-1.04');
    expect(within(past).queryByRole('button', { name: /Kalender/ })).not.toBeInTheDocument();

    await events.click(screen.getByRole('tab', { name: /^Aktuell/ }));
    const current = await screen.findByRole('tabpanel');
    await within(current).findByText('I-2.01');
    expect(within(current).queryByRole('button', { name: /Kalender/ })).not.toBeInTheDocument();
  });

  it('lädt die Datei mit Token und gibt sie mit sprechendem Namen an den Browser', async () => {
    const { fetchMock } = renderPage();
    const row = await rowOf('IV-0.01');

    await user().click(within(row).getByRole('button', { name: /^Zum Kalender hinzufügen/ }));

    // Ob der Browser die Datei speichert, weiß die Seite nicht: der Text behauptet es nicht
    const status = await within(row).findByText(
      'Kalenderdatei geladen. Öffne sie aus deinen Downloads, um den Termin in deinen Kalender zu übernehmen.',
    );
    expect(status).toHaveAttribute('role', 'status');
    expect(status).not.toHaveTextContent(/gespeichert/);
    const request = fetchMock.mock.calls.find(([url]) => String(url).endsWith('/bookings/502.ics'));
    expect(new Headers(request?.[1]?.headers).get('Authorization')).toBe(`Bearer token-${LENA}`);
    expect(downloads.files).toHaveLength(1);
    expect(downloads.files[0]!.name).toBe('raumbuchung-2026-10-15-IV-0.01-Altbau-Salon.ics');
    expect(downloads.files[0]!.blob.type).toBe('text/calendar;charset=utf-8');
    const text = await downloads.files[0]!.blob.text();
    expect(text).toContain('UID:buchung-502@raumbuchung.mci.edu');
    expect(text).toContain('DTSTART;TZID=Europe/Vienna:20261015T080000');
    expect(text).toContain('SUMMARY:Raumbuchung IV-0.01 Altbau Salon');
  });

  it('sagt, warum es nicht geklappt hat, und speichert nichts', async () => {
    let answer: () => Promise<Response> = networkError;
    renderPage(({ url }) => (url.pathname.endsWith('.ics') ? answer() : undefined));
    const row = await rowOf('IV-0.01');
    const button = within(row).getByRole('button', { name: /^Zum Kalender hinzufügen/ });

    await user().click(button);
    const status = await within(row).findByText(/^Die Kalenderdatei konnte nicht geladen werden\./);
    expect(status).toHaveTextContent('Keine Verbindung zum Server.');
    expect(status).toHaveAttribute('role', 'status');

    answer = async () => json(404, { status: 404, detail: 'Buchung 502 existiert nicht.' });
    await user().click(button);
    expect(
      await within(row).findByText('Diese Buchung gibt es nicht mehr. Lade die Seite neu.'),
    ).toBeVisible();
    expect(downloads.files).toHaveLength(0);
  });

  it('lässt sich während des Ladens nicht zweimal auslösen', async () => {
    let release: () => void = () => {};
    const { fetchMock } = renderPage(({ url }) =>
      url.pathname.endsWith('.ics')
        ? new Promise<undefined>((resolve) => {
            release = () => resolve(undefined);
          })
        : undefined,
    );
    const row = await rowOf('IV-0.01');
    const button = within(row).getByRole('button', { name: /^Zum Kalender hinzufügen/ });
    const events = user();

    await events.click(button);
    await waitFor(() => expect(button).toHaveAttribute('aria-busy', 'true'));
    await events.click(button);
    release();

    await within(row).findByText(/^Kalenderdatei geladen\./);
    expect(fetchMock.mock.calls.filter(([url]) => String(url).endsWith('.ics'))).toHaveLength(1);
    expect(downloads.files).toHaveLength(1);
  });

  /**
   * Der Name der Schaltfläche nennt die Buchung und bleibt beim Laden gleich; der Spinner darin
   * zählt nicht (Kinder einer Schaltfläche sind für Screenreader nur Darstellung). Deshalb sagt die
   * Live-Region darunter, dass geladen wird.
   */
  it('sagt während des Ladens in der Live-Region, dass die Datei kommt', async () => {
    let release: () => void = () => {};
    renderPage(({ url }) =>
      url.pathname.endsWith('.ics')
        ? new Promise<undefined>((resolve) => {
            release = () => resolve(undefined);
          })
        : undefined,
    );
    const row = await rowOf('IV-0.01');
    const name = 'Zum Kalender hinzufügen: IV-0.01 Altbau Salon morgen von 08:00 bis 09:30';
    const button = within(row).getByRole('button', { name });

    await user().click(button);

    await waitFor(() => expect(button).toHaveAttribute('aria-busy', 'true'));
    expect(button).toHaveAccessibleName(name);
    // Die Region unter der Schaltfläche, nicht der Spinner darin (der hat auch role="status")
    const status = within(row).getByText('Kalenderdatei wird geladen …');
    expect(status).toHaveAttribute('role', 'status');
    expect(button).not.toContainElement(status);
    release();
    await waitFor(() => expect(status).toHaveTextContent(/^Kalenderdatei geladen\./));
  });

  it('steht auch in der Bestätigung nach dem Buchen', async () => {
    const store = createFakeBookingApi();
    installFakeApi({ bookings: store.handle });
    tokenStore.set(`token-${LENA}`);
    const booking: Booking = {
      id: 502,
      roomId: 41,
      roomName: 'IV-0.01 Altbau Salon',
      start: viennaTime(2026, 10, 15, 8, 0).toISOString(),
      end: viennaTime(2026, 10, 15, 9, 30).toISOString(),
      status: 'RESERVED',
      checkinDeadline: viennaTime(2026, 10, 15, 8, 5).toISOString(),
    };
    render(
      <QueryClientProvider client={new QueryClient()}>
        <BookingDone booking={booking} room={rooms.find((room) => room.id === 41)} />
      </QueryClientProvider>,
    );

    await user().click(screen.getByRole('button', { name: 'Zum Kalender hinzufügen' }));

    expect(await screen.findByText(/^Kalenderdatei geladen\./)).toBeVisible();
    expect(downloads.files.map((file) => file.name)).toEqual([
      'raumbuchung-2026-10-15-IV-0.01-Altbau-Salon.ics',
    ]);
  });
});
