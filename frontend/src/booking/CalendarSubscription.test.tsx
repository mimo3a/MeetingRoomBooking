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

/**
 * Jede Änderung einer Live-Region mit dem, was ein Screenreader in diesem Moment davon hätte: ob
 * noch ein Dialog offen ist und ob die Region unter einem `aria-hidden` liegt (Radix blendet den
 * Rest der Seite aus, solange der Dialog da ist). Leere Zwischenstände zählen nicht.
 */
function recordChanges(region: HTMLElement) {
  const seen: { text: string; dialogOpen: boolean; hidden: boolean }[] = [];
  const observer = new MutationObserver(() => {
    const text = region.textContent ?? '';
    if (!text) return;
    seen.push({
      text,
      dialogOpen: document.querySelector('[role="alertdialog"]') !== null,
      hidden: region.closest('[aria-hidden="true"]') !== null,
    });
  });
  observer.observe(region, { childList: true, characterData: true, subtree: true });
  return { seen, stop: () => observer.disconnect() };
}

/** Die sr-only-Region des Abschnitts; solange es keinen Link gibt, die einzige darin. */
async function sectionStatus() {
  await within(section()).findByRole('button', { name: 'Link erstellen' });
  return within(section()).getByRole('status');
}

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
      await within(section()).findByText(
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

  it('zeigt gleich nach dem Erstellen zuerst den Link und die Anleitung, die Verwaltung darunter', async () => {
    renderSection();

    await user().click(await screen.findByRole('button', { name: 'Link erstellen' }));

    const field = await screen.findByRole('textbox', { name: 'Dein Kalender-Link' });
    const copy = screen.getByRole('button', { name: 'Link kopieren' });
    const guide = screen.getByRole('heading', { level: 3, name: 'So trägst du den Link ein' });
    const active = within(section()).getByText('Kalender-Abo aktiv.');
    const renew = screen.getByRole('button', { name: 'Neuen Link erstellen' });
    const order = [field, copy, guide, active, renew];
    for (let i = 1; i < order.length; i += 1) {
      expect(
        order[i - 1]!.compareDocumentPosition(order[i]!) & Node.DOCUMENT_POSITION_FOLLOWING,
        `${order[i - 1]!.textContent} vor ${order[i]!.textContent}`,
      ).toBeTruthy();
    }
  });

  it('sagt ehrlich, was das Abo zeigt: 30 Tage zurück, Storniertes je nach Kalender, sonst doppelt', async () => {
    renderSection();

    await screen.findByRole('button', { name: 'Link erstellen' });

    expect(section()).toHaveTextContent('alle kommenden und die der letzten 30 Tage');
    expect(section()).toHaveTextContent('stornierte verschwinden oder stehen dort als „Storniert“');
    expect(section()).toHaveTextContent(
      '„Zum Kalender hinzufügen“ brauchst du dann nicht mehr, sonst steht ein Termin doppelt da.',
    );
  });

  it('hebt die Menüwörter der Kalender-Apps halbfett hervor wie die Namen der Apps', async () => {
    renderSection();
    await user().click(await screen.findByRole('button', { name: 'Link erstellen' }));
    await screen.findByRole('textbox', { name: 'Dein Kalender-Link' });

    for (const word of ['Weitere Kalender', 'Per URL', 'Aus dem Internet abonnieren', 'Ablage']) {
      expect(within(section()).getByText(word), word).toHaveClass('font-semibold');
    }
    expect(within(section()).getByText('Google Kalender')).toHaveClass('font-semibold');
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

  it('sagt auch ein zweites Kopieren wieder an', async () => {
    const events = user();
    renderSection();
    await events.click(await screen.findByRole('button', { name: 'Link erstellen' }));
    await screen.findByRole('textbox', { name: 'Dein Kalender-Link' });
    const copy = screen.getByRole('button', { name: 'Link kopieren' });
    await events.click(copy);
    const region = await screen.findByText('Link kopiert. Füge ihn jetzt in deinem Kalender ein.');
    const changes = recordChanges(region);

    await events.click(copy);

    // Derselbe Satz noch einmal: die Region wird erst geleert und dann neu gefüllt
    await waitFor(() => expect(changes.seen).toHaveLength(1));
    expect(region).toHaveTextContent('Link kopiert. Füge ihn jetzt in deinem Kalender ein.');
    changes.stop();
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
      expect(within(dialog).getByRole('button', { name: 'Alten Link behalten' })).toHaveFocus(),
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

  /**
   * Radix setzt `aria-hidden` auf den Rest der Seite, solange der Dialog da ist (auch während er
   * ausblendet). Eine Meldung in dieser Zeit hört niemand; sie kommt erst, wenn er weg ist.
   */
  it('sagt nach „Neuen Link erstellen“ im Dialog an, sobald der Dialog weg ist', async () => {
    renderSection();
    const events = user();
    const region = await sectionStatus();
    const changes = recordChanges(region);
    await events.click(screen.getByRole('button', { name: 'Link erstellen' }));
    await screen.findByRole('textbox', { name: 'Dein Kalender-Link' });
    await waitFor(() => expect(changes.seen).toHaveLength(1));

    await events.click(screen.getByRole('button', { name: 'Neuen Link erstellen' }));
    await events.click(
      within(await screen.findByRole('alertdialog')).getByRole('button', {
        name: 'Neuen Link erstellen',
      }),
    );

    await waitFor(() => expect(changes.seen).toHaveLength(2));
    expect(changes.seen[1]).toEqual({
      text: 'Neuer Kalender-Link erstellt. Er steht im Feld „Dein Kalender-Link“.',
      dialogOpen: false,
      hidden: false,
    });
    changes.stop();
  });

  it('Abo beenden mit Rückfrage: danach wieder „Link erstellen“ mit Fokus, und der Link gilt nicht mehr', async () => {
    const { api, fetchMock } = renderSection();
    const events = user();
    const region = await sectionStatus();
    await events.click(screen.getByRole('button', { name: 'Link erstellen' }));
    await screen.findByRole('textbox', { name: 'Dein Kalender-Link' });
    await within(region).findByText(/^Neuer Kalender-Link erstellt/);
    const changes = recordChanges(region);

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
    // Angesagt erst ohne Dialog und ohne aria-hidden über der Region
    await waitFor(() =>
      expect(changes.seen.map(({ text }) => text)).toContain(
        'Kalender-Abo beendet. Der Link gilt nicht mehr.',
      ),
    );
    for (const change of changes.seen) {
      expect(change, change.text).toMatchObject({ dialogOpen: false, hidden: false });
    }
    expect(region).toHaveTextContent('Kalender-Abo beendet. Der Link gilt nicht mehr.');
    changes.stop();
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
