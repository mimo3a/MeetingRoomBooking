import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { tokenStore } from '@/auth/tokenStore';
import { CalendarSubscription } from '@/booking/CalendarSubscription';
import { viennaTime } from '@/lib/zone';
import {
  createFakeBookingApi,
  installFakeApi,
  networkError,
  rooms,
  users,
  type FakeApiOverrides,
} from '@/test/fakeApi';
import { createFakeCalendarApi, type FakeCalendarApi } from '@/test/fakeCalendarApi';

/** Samstag, 7. November 2026, 10:42 in Wien. */
const NOW = viennaTime(2026, 11, 7, 10, 42);
const LENA = users.USER.id;

type Handler = NonNullable<FakeApiOverrides['calendar']>;

/** Das Kalender-Abo als Lena; `before` darf einzelne Anfragen abfangen. */
function renderSection({
  calendar,
  before,
}: { calendar?: FakeCalendarApi; before?: Handler } = {}) {
  const store = createFakeBookingApi();
  const api =
    calendar ??
    createFakeCalendarApi({
      bookings: () => store.bookings,
      rooms: () => rooms,
      users: () => Object.values(users),
    });
  const fetchMock = installFakeApi({
    calendar: async (request) => (await before?.(request)) ?? api.handle(request),
    bookings: store.handle,
  });
  tokenStore.set(`token-${LENA}`);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <CalendarSubscription now={NOW} />
    </QueryClientProvider>,
  );
  return { api, fetchMock };
}

function calls(fetchMock: ReturnType<typeof installFakeApi>, method: string) {
  return fetchMock.mock.calls.filter(
    ([url, init]) =>
      (init?.method ?? 'GET') === method &&
      new URL(String(url), 'http://x').pathname === '/api/v1/me/calendar-feed',
  );
}

function user() {
  return userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
}

const section = () => screen.getByRole('region', { name: 'Kalender-Abo' });

describe('CalendarSubscription', () => {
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

  it('erstellt den Link: Feld mit Fokus und markiertem Link, Hinweise für die Kalender-Apps', async () => {
    const { api, fetchMock } = renderSection();

    await user().click(await screen.findByRole('button', { name: 'Link erstellen' }));

    const field = await screen.findByRole('textbox', { name: 'Dein Kalender-Link' });
    const token = api.feeds.get(LENA)!.token;
    expect(field).toHaveValue(
      `https://raumbuchung.example.org/api/v1/bookings/me.ics?token=${token}`,
    );
    expect(field).toHaveAttribute('readonly');
    await waitFor(() => expect(field).toHaveFocus());
    expect((field as HTMLInputElement).selectionStart).toBe(0);
    expect((field as HTMLInputElement).selectionEnd).toBe((field as HTMLInputElement).value.length);
    expect(field).toHaveAccessibleDescription(/Nur jetzt sichtbar/);
    expect(
      within(section()).getByText(
        'Neuer Kalender-Link erstellt. Er steht im Feld „Dein Kalender-Link“.',
      ),
    ).toHaveAttribute('role', 'status');

    // Mit Token gesendet, und die App sagt, wo der Link hingehört
    const [, init] = calls(fetchMock, 'POST')[0]!;
    expect(new Headers(init?.headers).get('Authorization')).toBe(`Bearer token-${LENA}`);
    expect(
      screen.getByRole('heading', { level: 3, name: 'So trägst du den Link ein' }),
    ).toBeVisible();
    expect(section()).toHaveTextContent('Google Kalender');
    expect(section()).toHaveTextContent('Outlook');
    expect(section()).toHaveTextContent('Apple Kalender');
    expect(screen.getByRole('link', { name: 'In Kalender-App öffnen' })).toHaveAttribute(
      'href',
      `webcal://raumbuchung.example.org/api/v1/bookings/me.ics?token=${token}`,
    );
    expect(section()).toHaveTextContent('Gib ihn nicht weiter.');
    // Darunter der Stand mit den beiden Handlungen
    expect(section()).toHaveTextContent('Kalender-Abo aktiv.');
    expect(section()).toHaveTextContent('Link erstellt heute um 10:42.');
    expect(screen.getByRole('button', { name: 'Neuen Link erstellen' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Abo beenden' })).toBeVisible();
  });

  it('kopiert den Link in die Zwischenablage', async () => {
    // user-event legt eine Zwischenablage im Speicher an
    const events = user();
    const { api } = renderSection();
    await events.click(await screen.findByRole('button', { name: 'Link erstellen' }));
    await screen.findByRole('textbox', { name: 'Dein Kalender-Link' });

    await events.click(screen.getByRole('button', { name: 'Link kopieren' }));

    expect(
      await screen.findByText('Link kopiert. Füge ihn jetzt in deinem Kalender ein.'),
    ).toHaveAttribute('role', 'status');
    expect(await navigator.clipboard.readText()).toBe(
      `https://raumbuchung.example.org/api/v1/bookings/me.ics?token=${api.feeds.get(LENA)!.token}`,
    );
  });

  it('ohne Zwischenablage ist der Link markiert, und die App sagt das', async () => {
    const events = user();
    vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(new Error('verweigert'));
    renderSection();
    await events.click(await screen.findByRole('button', { name: 'Link erstellen' }));
    const field = await screen.findByRole('textbox', { name: 'Dein Kalender-Link' });

    await events.click(screen.getByRole('button', { name: 'Link kopieren' }));

    expect(
      await screen.findByText(
        'Kopieren ging nicht. Der Link im Feld ist markiert, kopiere ihn selbst.',
      ),
    ).toBeVisible();
    expect(field).toHaveFocus();
    vi.restoreAllMocks();
  });

  it('nach dem Neuladen gibt es den Link nicht mehr, nur den Stand', async () => {
    const store = createFakeBookingApi();
    const api = createFakeCalendarApi({
      bookings: () => store.bookings,
      rooms: () => rooms,
      users: () => Object.values(users),
    });
    api.feeds.set(LENA, {
      token: 'x'.repeat(43),
      createdAt: viennaTime(2026, 11, 5, 8, 15),
      lastUsedAt: viennaTime(2026, 11, 7, 9, 30),
    });
    renderSection({ calendar: api });

    expect(await within(section()).findByText(/Kalender-Abo aktiv\./)).toBeVisible();
    expect(section()).toHaveTextContent(
      'Link erstellt am Do., 5. Nov. um 08:15. Zuletzt von einer Kalender-App abgerufen heute um 09:30.',
    );
    expect(section()).toHaveTextContent('Den Link zeigt die App nur beim Erstellen.');
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Link erstellen' })).not.toBeInTheDocument();
    expect(section()).not.toHaveTextContent('x'.repeat(43));
  });

  it('noch nicht abgerufen steht als eigener Satz da', async () => {
    const api = createFakeCalendarApi({
      bookings: () => [],
      rooms: () => rooms,
      users: () => Object.values(users),
    });
    api.feeds.set(LENA, { token: 'y'.repeat(43), createdAt: NOW, lastUsedAt: null });
    renderSection({ calendar: api });

    expect(
      await within(section()).findByText(/Noch von keiner Kalender-App abgerufen\./),
    ).toBeVisible();
  });

  it('neuer Link nur nach Rückfrage; Abbrechen gibt den Fokus zurück, danach gilt nur der neue', async () => {
    const { api } = renderSection();
    const events = user();
    await events.click(await screen.findByRole('button', { name: 'Link erstellen' }));
    await screen.findByRole('textbox', { name: 'Dein Kalender-Link' });
    const first = api.feeds.get(LENA)!.token;
    const renew = screen.getByRole('button', { name: 'Neuen Link erstellen' });

    await events.click(renew);
    const dialog = await screen.findByRole('alertdialog', { name: 'Neuen Link erstellen?' });
    expect(dialog).toHaveAccessibleDescription(/Der bisherige Link gilt dann sofort nicht mehr/);
    await waitFor(() =>
      expect(within(dialog).getByRole('button', { name: 'Abbrechen' })).toHaveFocus(),
    );
    await events.keyboard('{Escape}');
    await waitFor(() => expect(renew).toHaveFocus());
    expect(api.feeds.get(LENA)!.token).toBe(first);

    await events.click(renew);
    await events.click(
      within(await screen.findByRole('alertdialog')).getByRole('button', {
        name: 'Neuen Link erstellen',
      }),
    );

    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
    const second = api.feeds.get(LENA)!.token;
    expect(second).not.toBe(first);
    const field = screen.getByRole('textbox', { name: 'Dein Kalender-Link' });
    expect(field).toHaveValue(
      `https://raumbuchung.example.org/api/v1/bookings/me.ics?token=${second}`,
    );
    await waitFor(() => expect(field).toHaveFocus());
  });

  it('Abo beenden mit Rückfrage: danach wieder „Link erstellen“ mit Fokus, und der Link gilt nicht mehr', async () => {
    const { api, fetchMock } = renderSection();
    const events = user();
    await events.click(await screen.findByRole('button', { name: 'Link erstellen' }));
    await screen.findByRole('textbox', { name: 'Dein Kalender-Link' });

    await events.click(screen.getByRole('button', { name: 'Abo beenden' }));
    const dialog = await screen.findByRole('alertdialog', { name: 'Kalender-Abo beenden?' });
    await waitFor(() =>
      expect(within(dialog).getByRole('button', { name: 'Behalten' })).toHaveFocus(),
    );
    await events.click(within(dialog).getByRole('button', { name: 'Abo beenden' }));

    const create = await screen.findByRole('button', { name: 'Link erstellen' });
    await waitFor(() => expect(create).toHaveFocus());
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(api.feeds.has(LENA)).toBe(false);
    expect(calls(fetchMock, 'DELETE')).toHaveLength(1);
    expect(
      within(section()).getByText('Kalender-Abo beendet. Der Link gilt nicht mehr.'),
    ).toHaveAttribute('role', 'status');
  });

  it('scheitert das Beenden, bleibt der Dialog mit dem Grund offen', async () => {
    const { api } = renderSection({
      before: ({ init }) => ((init?.method ?? 'GET') === 'DELETE' ? networkError() : undefined),
    });
    const events = user();
    await events.click(await screen.findByRole('button', { name: 'Link erstellen' }));
    await screen.findByRole('textbox', { name: 'Dein Kalender-Link' });

    await events.click(screen.getByRole('button', { name: 'Abo beenden' }));
    const dialog = await screen.findByRole('alertdialog', { name: 'Kalender-Abo beenden?' });
    await events.click(within(dialog).getByRole('button', { name: 'Abo beenden' }));

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'Das Abo konnte nicht beendet werden. Keine Verbindung zum Server.',
    );
    expect(api.feeds.has(LENA)).toBe(true);
  });

  it('scheitert das Erstellen, sagt ein Hinweis warum', async () => {
    renderSection({
      before: ({ init }) =>
        (init?.method ?? 'GET') === 'POST'
          ? new Response(JSON.stringify({ status: 500 }), { status: 500 })
          : undefined,
    });

    await user().click(await screen.findByRole('button', { name: 'Link erstellen' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Der Link konnte nicht erstellt werden. Der Server hat einen Fehler gemeldet.',
    );
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  });

  it('kann der Stand nicht geladen werden, gibt es „Erneut laden“', async () => {
    let fail = true;
    renderSection({
      before: ({ init }) =>
        fail && (init?.method ?? 'GET') === 'GET' ? networkError() : undefined,
    });

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Ob es ein Kalender-Abo gibt, konnte nicht geladen werden.',
    );
    fail = false;
    await user().click(screen.getByRole('button', { name: 'Erneut laden' }));

    expect(await screen.findByRole('button', { name: 'Link erstellen' })).toBeVisible();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});
