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
  fakeBooking,
  installFakeApi,
  json,
  networkError,
  rooms,
  seedFakeBookings,
  users,
  type FakeApiOverrides,
} from '@/test/fakeApi';
import { createFakeCalendarApi } from '@/test/fakeCalendarApi';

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

  /**
   * Die Bestätigung nach dem Buchen (`BookingDone`) zeigt die gerade angelegte Buchung: Die
   * Schaltfläche nennt sie wie in der Liste, lädt über den API-Client genau ihre Datei (nicht eine
   * andere Buchung derselben Person) und sagt in ihrer eigenen Live-Region, was passiert; Toasts
   * blendet der offene Buchungsdialog für Screenreader aus.
   */
  it('steht in der Bestätigung nach dem Buchen, nennt die neue Buchung und lädt genau ihre Datei', async () => {
    // Gerade gebucht: I-1.04 heute 11:00 bis 12:00, mit der nächsten ID wie aus `POST /bookings`
    const store = createFakeBookingApi({ bookings: seedFakeBookings(NOW) });
    const created = fakeBooking({
      id: 601,
      roomId: 11,
      userId: LENA,
      start: viennaTime(2026, 10, 14, 11, 0),
      end: viennaTime(2026, 10, 14, 12, 0),
      createdAt: NOW,
    });
    store.bookings.push(created);
    // Die Datei kommt aus diesem Stand, nicht aus den Standard-Buchungen von `installFakeApi`
    const calendar = createFakeCalendarApi({
      bookings: () => store.bookings,
      rooms: () => rooms,
      users: () => Object.values(users),
    });
    let release: () => void = () => {};
    const fetchMock = installFakeApi({
      bookings: store.handle,
      calendar: async (request) => {
        if (request.url.pathname.endsWith('.ics')) {
          await new Promise<void>((resolve) => {
            release = resolve;
          });
        }
        return calendar.handle(request);
      },
    });
    tokenStore.set(`token-${LENA}`);
    const booking: Booking = {
      id: created.id,
      roomId: created.roomId,
      roomName: 'I-1.04 Meeting',
      start: created.start.toISOString(),
      end: created.end.toISOString(),
      status: 'RESERVED',
      checkinDeadline: created.checkinDeadline.toISOString(),
    };
    render(
      <QueryClientProvider
        client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
      >
        <BookingDone booking={booking} room={rooms.find((room) => room.id === 11)} />
      </QueryClientProvider>,
    );

    const name = 'Zum Kalender hinzufügen: I-1.04 Meeting heute von 11:00 bis 12:00';
    const button = screen.getByRole('button', { name });
    expect(button).toHaveTextContent('Zum Kalender hinzufügen');

    await user().click(button);

    // Beim Laden: die Region unter der Schaltfläche, nicht der Spinner darin; der Name bleibt
    await waitFor(() => expect(button).toHaveAttribute('aria-busy', 'true'));
    expect(button).toHaveAccessibleName(name);
    const status = screen.getByText('Kalenderdatei wird geladen …');
    expect(status).toHaveAttribute('role', 'status');
    expect(button).not.toContainElement(status);
    expect(button.parentElement).toContainElement(status);
    release();
    await waitFor(() =>
      expect(status).toHaveTextContent(
        'Kalenderdatei geladen. Öffne sie aus deinen Downloads, um den Termin in deinen Kalender zu übernehmen.',
      ),
    );

    // Genau eine Anfrage, an die Datei der neuen Buchung, mit Token wie jede Anfrage der App
    const requests = fetchMock.mock.calls.filter(([url]) => String(url).includes('.ics'));
    expect(requests).toHaveLength(1);
    const [url, init] = requests[0]!;
    expect(new URL(String(url), 'http://localhost').pathname).toBe('/api/v1/bookings/601.ics');
    const headers = new Headers(init?.headers);
    expect(headers.get('Authorization')).toBe(`Bearer token-${LENA}`);
    expect(headers.get('Accept')).toBe('text/calendar, application/problem+json');
    expect(downloads.files.map((file) => file.name)).toEqual([
      'raumbuchung-2026-10-14-I-1.04-Meeting.ics',
    ]);
    const text = await downloads.files[0]!.blob.text();
    expect(text).toContain('UID:buchung-601@raumbuchung.mci.edu');
    expect(text).toContain('DTSTART;TZID=Europe/Vienna:20261014T110000');
  });
});
