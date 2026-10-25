import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { tokenStore } from '@/auth/tokenStore';
import { clearNetworkChoice, saveNetworkChoice } from '@/booking/network';
import { BookingSheet, type BookingDraft } from '@/booking/BookingSheet';
import { viennaTime } from '@/lib/zone';
import {
  createFakeBookingApi,
  fakeBooking,
  installFakeApi,
  json,
  networkError,
  seedFakeBookings,
  users,
  type FakeBookingApi,
} from '@/test/fakeApi';
import { wholeText } from '@/test/text';

/** Mittwoch, 14. Oktober 2026 in Wien. */
const at = (hours: number, minutes = 0) => viennaTime(2026, 10, 14, hours, minutes);
const NOW = at(10, 42);

/**
 * I-1.04 Meeting (MCI I, 4 Min Gehzeit, Tür mit PIN) heute: vorbei 08:00–09:30, eigene Buchung
 * 13:00–14:00, reserviert 15:00–17:00 (`timelineBookings` im Ersatz).
 */
const meeting: BookingDraft = {
  roomId: 11,
  roomName: 'I-1.04 Meeting',
  buildingName: 'MCI I',
  start: at(11),
  end: at(12),
};

let store: FakeBookingApi;
let fetchMock: ReturnType<typeof installFakeApi>;

function renderSheet(draft: BookingDraft | null = meeting) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const onClose = vi.fn();
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <BookingSheet draft={draft} onClose={onClose} />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return { client, onClose };
}

function user() {
  return userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
}

/** Der Dialog, sobald der Raum geladen ist (die Auswahl des MCI-Netzes steht dann da). */
async function openDialog(name = 'Raum buchen') {
  const dialog = within(await screen.findByRole('dialog', { name }));
  await dialog.findByLabelText('MCI-Netz (Simulation)');
  await dialog.findAllByText(/Frei bis|Belegt|Zu dieser Zeit|frühestens/);
  return dialog;
}

/** Was die Live-Regionen des Dialogs gerade sagen. */
function announced(): string {
  return screen
    .getAllByRole('status')
    .map((region) => region.textContent ?? '')
    .join(' ')
    .trim();
}

function bookingPosts() {
  return fetchMock.mock.calls.filter(
    ([input, init]) =>
      String(input).endsWith('/bookings') && (init?.method ?? 'GET').toUpperCase() === 'POST',
  );
}

describe('BookingSheet', () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true, now: NOW });
    store = createFakeBookingApi({ bookings: seedFakeBookings(NOW) });
    fetchMock = installFakeApi({ bookings: store.handle });
    tokenStore.set(`token-${users.USER.id}`);
    // Die meisten Abläufe spielen vor Ort: ausdrücklich simuliert „Im Netz von MCI I“ (dort liegt
    // I-1.04), damit die Gehzeit als Vorlauf gilt. Ohne Wahl gilt „nicht im MCI-Netz“ (Entscheidung
    // 21.10.2026, eigener Block unten)
    saveNetworkChoice(1);
  });

  afterEach(() => {
    // Erst abräumen, dann ausstehende Frames laufen lassen (siehe RoomDetailPage.test.tsx)
    cleanup();
    vi.runOnlyPendingTimers();
    vi.useRealTimers();
    vi.unstubAllGlobals();
    tokenStore.clear();
    clearNetworkChoice();
  });

  it('füllt Raum, Tag, Beginn, Dauer und Ende vor und zeigt die Vorschau', async () => {
    renderSheet();
    const dialog = await openDialog();

    expect(dialog.getByText('I-1.04 Meeting')).toBeInTheDocument();
    expect(dialog.getByText(wholeText(', MCI I'))).toBeInTheDocument();
    expect(dialog.getByLabelText('Datum')).toHaveValue('2026-10-14');
    expect(dialog.getByLabelText('Datum')).toHaveAccessibleDescription('Mittwoch, 14. Oktober');
    expect(dialog.getByLabelText('Beginn')).toHaveValue('11:00');
    expect(dialog.getByLabelText('Beginn')).toHaveAttribute('step', '900');
    expect(dialog.getByLabelText('Beginn')).toHaveAccessibleDescription(
      'Frei bis 13:00, danach deine Buchung.',
    );
    expect(dialog.getByLabelText('Ende')).toHaveValue('12:00');
    const durations = within(dialog.getByRole('group', { name: 'Dauer' }));
    expect(durations.getByRole('button', { name: '60 Min' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(durations.getByRole('button', { name: '120 Min' })).not.toHaveAttribute('aria-disabled');
    // Simuliertes MCI-Netz (oben gewählt): Gehzeit als Vorlauf, mit dem frühesten Beginn
    const network = dialog.getByLabelText('MCI-Netz (Simulation)');
    expect(network).toHaveValue('1');
    expect(network).toHaveAccessibleDescription(
      'Im Netz von MCI I reicht die Gehzeit als Vorlauf (4 Min), außerhalb des MCI-Netzes gelten 60 Minuten. Frühester Beginn: 11:00. Im Betrieb erkennt das MCI-Intranet den Standort selbst.',
    );
    expect(dialog.getByText('Deine Auswahl').parentElement).toHaveTextContent(
      'Deine Auswahl 11:00 bis 12:00 Frei',
    );
    expect(announced()).toBe('11:00 bis 12:00 frei.');
    expect(
      dialog.getByText(
        'Checke innerhalb von 5 Minuten nach Beginn ein, sonst wird der Raum wieder frei.',
      ),
    ).toBeInTheDocument();
  });

  it('setzt das Ende über die Schnellwahl, behält die Dauer beim Verschieben und streicht, was nicht passt', async () => {
    const actor = user();
    renderSheet();
    const dialog = await openDialog();
    const durations = within(dialog.getByRole('group', { name: 'Dauer' }));

    await actor.click(durations.getByRole('button', { name: '30 Min' }));
    expect(dialog.getByLabelText('Ende')).toHaveValue('11:30');
    expect(durations.getByRole('button', { name: '30 Min' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    fireEvent.change(dialog.getByLabelText('Beginn'), { target: { value: '12:00' } });
    expect(dialog.getByLabelText('Ende')).toHaveValue('12:30');
    // Ab 12:00 ist bis 13:00 frei (dann die eigene Buchung): 90 und 120 Minuten passen nicht
    expect(durations.getByRole('button', { name: '90 Min' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
    await actor.click(durations.getByRole('button', { name: '90 Min' }));
    expect(dialog.getByLabelText('Ende')).toHaveValue('12:30');

    // Oder das Ende selbst wählen
    fireEvent.change(dialog.getByLabelText('Ende'), { target: { value: '12:45' } });
    expect(announced()).toBe('12:00 bis 12:45 frei.');
  });

  it('erklärt den Vorlauf mit der frühesten Zeit und sendet nicht', async () => {
    const actor = user();
    renderSheet();
    const dialog = await openDialog();
    const start = dialog.getByLabelText('Beginn');

    fireEvent.change(start, { target: { value: '10:45' } });
    expect(start).toHaveAccessibleDescription(
      'Frei bis 13:00, danach deine Buchung. Buchungen sind frühestens ab 11:00 möglich (Gehzeit 4 Min).',
    );
    expect(start).toHaveAttribute('aria-invalid', 'true');
    expect(announced()).toBe('Beginn: Buchungen sind frühestens ab 11:00 möglich (Gehzeit 4 Min).');
    expect(dialog.queryByText('Deine Auswahl')).not.toBeInTheDocument();
    // Keine Warnung (role="alert"), sondern eine höfliche Meldung
    expect(dialog.queryByRole('alert')).not.toBeInTheDocument();

    await actor.click(dialog.getByRole('button', { name: 'Buchen' }));
    await waitFor(() => expect(start).toHaveFocus());
    expect(bookingPosts()).toHaveLength(0);
  });

  it('prüft beim Absenden mit der genauen Uhr, nicht mit der minutengenauen der Vorschau', async () => {
    // 10:41 plus 4 Min Gehzeit: 10:45 geht genau noch
    vi.setSystemTime(at(10, 41));
    const actor = user();
    renderSheet({ ...meeting, start: at(10, 45), end: at(11, 45) });
    const dialog = await openDialog();
    expect(announced()).toBe('10:45 bis 11:45 frei.');

    // Eine halbe Minute später ist 10:45 zu früh; die Vorschau rechnet noch mit 10:41
    vi.setSystemTime(new Date(at(10, 41).getTime() + 30_000));
    await actor.click(dialog.getByRole('button', { name: 'Buchen' }));
    const start = dialog.getByLabelText('Beginn');
    await waitFor(() => expect(start).toHaveFocus());
    expect(start).toHaveAccessibleDescription(
      'Frei bis 13:00, danach deine Buchung. Buchungen sind frühestens ab 11:00 möglich (Gehzeit 4 Min).',
    );
    expect(bookingPosts()).toHaveLength(0);
  });

  it('rechnet nach Wahl „Nicht im MCI-Netz“ mit 60 Minuten Vorlauf und merkt sich die Wahl', async () => {
    const actor = user();
    renderSheet();
    const dialog = await openDialog();
    const network = dialog.getByLabelText('MCI-Netz (Simulation)');

    await actor.selectOptions(network, 'Nicht im MCI-Netz');
    expect(sessionStorage.getItem('mrb.network')).toBe('none');
    expect(dialog.getByLabelText('Beginn')).toHaveAccessibleDescription(
      'Frei bis 13:00, danach deine Buchung. Außerhalb des MCI-Netzes sind Buchungen frühestens ab 11:45 möglich (60 Minuten Vorlauf).',
    );
    expect(network).toHaveAccessibleDescription(
      'Außerhalb des MCI-Netzes gilt ein Vorlauf von 60 Minuten. Frühester Beginn: 11:45. Im Betrieb erkennt das MCI-Intranet den Standort selbst.',
    );

    // Das Netz eines anderen Gebäudes zählt wie außerhalb
    await actor.selectOptions(network, 'Im Netz von MCI IV');
    expect(sessionStorage.getItem('mrb.network')).toBe('4');
    expect(dialog.getByLabelText('Beginn')).toHaveAccessibleDescription(
      /Aus einem anderen Gebäude sind Buchungen frühestens ab 11:45 möglich/,
    );
    expect(network).toHaveAccessibleDescription(
      'Aus dem Netz eines anderen Gebäudes gilt ein Vorlauf von 60 Minuten. Frühester Beginn: 11:45. Im Betrieb erkennt das MCI-Intranet den Standort selbst.',
    );
  });

  it('zeigt belegte Zeit mit Alternativen; ein Tipp übernimmt sie in den Dialog', async () => {
    const actor = user();
    renderSheet();
    const dialog = await openDialog();

    fireEvent.change(dialog.getByLabelText('Beginn'), { target: { value: '13:00' } });
    expect(dialog.getByLabelText('Ende')).toHaveValue('14:00');
    expect(
      dialog.getByText('Zu dieser Zeit hast du den Raum schon gebucht: 13:00 bis 14:00.'),
    ).toBeInTheDocument();
    // Statuswort wie in der Timeline: die eigene Buchung, reserviert, belegt
    expect(dialog.getByText('Meine Buchung')).toBeInTheDocument();
    expect(announced()).toBe(
      'Zu dieser Zeit hast du den Raum schon gebucht: 13:00 bis 14:00. Darunter stehen andere Möglichkeiten.',
    );

    const alternatives = within(dialog.getByRole('region', { name: 'Andere Möglichkeiten' }));
    const sameRoom = within(
      alternatives.getByRole('group', { name: 'Andere Zeit, gleicher Raum' }),
    );
    expect(sameRoom.getAllByRole('button').map((button) => button.textContent)).toEqual([
      '11:00 bis 12:00, Übernehmen',
      '12:00 bis 13:00, Übernehmen',
      '14:00 bis 15:00, Übernehmen',
    ]);
    // Andere und größere Räume sucht erst der Server; bis dahin die Raumsuche zur selben Zeit
    expect(alternatives.getByRole('link', { name: 'Freie Räume zu dieser Zeit' })).toHaveAttribute(
      'href',
      '/?datum=2026-10-14&von=13%3A00&bis=14%3A00',
    );
    expect(alternatives.getByRole('link', { name: 'Größere Räume im MCI I' })).toHaveAttribute(
      'href',
      '/?gebaeude=1&datum=2026-10-14&von=13%3A00&bis=14%3A00&plaetze=9',
    );

    fireEvent.change(dialog.getByLabelText('Beginn'), { target: { value: '15:00' } });
    expect(dialog.getByText('Reserviert')).toBeInTheDocument();
    fireEvent.change(dialog.getByLabelText('Beginn'), { target: { value: '13:00' } });

    await actor.click(
      within(dialog.getByRole('group', { name: 'Andere Zeit, gleicher Raum' })).getByRole(
        'button',
        { name: '14:00 bis 15:00, Übernehmen' },
      ),
    );
    expect(dialog.getByLabelText('Beginn')).toHaveValue('14:00');
    expect(dialog.getByLabelText('Ende')).toHaveValue('15:00');
    await waitFor(() => expect(dialog.getByRole('button', { name: 'Buchen' })).toHaveFocus());
    expect(announced()).toBe('Übernommen: 14:00 bis 15:00, frei. Mit „Buchen“ bestätigst du.');
    expect(dialog.queryByRole('region', { name: 'Andere Möglichkeiten' })).not.toBeInTheDocument();
  });

  it('bucht, zeigt die Bestätigung mit Zugang und Check-in-Frist und lädt alles Betroffene neu', async () => {
    const actor = user();
    const { client, onClose } = renderSheet();
    const refresh = vi.spyOn(client, 'invalidateQueries');
    const dialog = await openDialog();

    await actor.click(dialog.getByRole('button', { name: 'Buchen' }));
    const done = within(await screen.findByRole('dialog', { name: 'Buchung bestätigt' }));

    const posts = bookingPosts();
    expect(posts).toHaveLength(1);
    expect(JSON.parse(String(posts[0]?.[1]?.body))).toEqual({
      roomId: 11,
      start: at(11).toISOString(),
      end: at(12).toISOString(),
      networkBuildingId: 1,
    });
    expect(done.getByText('11:00 bis 12:00')).toBeInTheDocument();
    expect(done.getByText('Mittwoch, 14. Oktober')).toBeInTheDocument();
    expect(
      await done.findByText(
        /Den PIN gibt es noch nicht, weil das Türsystem noch nicht angebunden ist/,
      ),
    ).toBeInTheDocument();
    expect(
      done.getByText(
        'Check-in von 11:00 bis 11:05 unter „Meine Buchungen“. Ohne Check-in wird der Raum um 11:05 wieder frei.',
      ),
    ).toBeInTheDocument();
    await waitFor(() => expect(done.getByRole('button', { name: 'Fertig' })).toHaveFocus());
    expect(announced()).toBe(
      'Buchung bestätigt: I-1.04 Meeting, Mittwoch, 14. Oktober, 11:00 bis 12:00.',
    );
    expect(done.getByRole('link', { name: 'Zu meinen Buchungen' })).toHaveAttribute(
      'href',
      '/buchungen',
    );
    // Raumsuche, Raumseiten, Timelines, Türanzeigen und Buchungslisten
    const keys = refresh.mock.calls.map(([filters]) => JSON.stringify(filters?.queryKey));
    for (const key of ['["rooms"]', '["room"]', '["timeline"]', '["display"]', '["bookings"]']) {
      expect(keys).toContain(key);
    }
    expect(store.bookings.at(-1)).toMatchObject({ roomId: 11, userId: users.USER.id });

    await actor.click(done.getByRole('button', { name: 'Fertig' }));
    expect(onClose).toHaveBeenCalled();
  });

  it('zeigt nach dem Buchen einer Schlüsselbox den Code und den Abholhinweis', async () => {
    const actor = user();
    renderSheet({ roomId: 41, roomName: 'IV-0.01 Altbau Salon', start: at(12), end: at(13) });
    const dialog = await openDialog();
    expect(
      dialog.getByText(
        'Den Code der Schlüsselbox siehst du nach dem Buchen. Checke innerhalb von 5 Minuten nach Beginn ein, sonst wird der Raum wieder frei.',
      ),
    ).toBeInTheDocument();

    await actor.click(dialog.getByRole('button', { name: 'Buchen' }));
    const done = within(await screen.findByRole('dialog', { name: 'Buchung bestätigt' }));
    const caption = await done.findByText('Code der Schlüsselbox, gilt während deiner Buchung');
    expect(caption.previousElementSibling).toHaveTextContent('4711');
    expect(
      done.getByText('Schlüsselbox neben der Tür, Code steht in der Buchung'),
    ).toBeInTheDocument();
  });

  it('zeigt bei 409 den Konflikt und Alternativen ohne die abgelehnte Zeit', async () => {
    const actor = user();
    // Jemand anderes hat die Zeit gebucht, die Belegung der Seite weiß es noch nicht
    store.bookings.push(
      fakeBooking({ id: 900, roomId: 11, userId: users.ADMIN.id, start: at(11), end: at(12) }),
    );
    renderSheet();
    const dialog = await openDialog();
    expect(announced()).toBe('11:00 bis 12:00 frei.');

    await actor.click(dialog.getByRole('button', { name: 'Buchen' }));
    const heading = await dialog.findByRole('heading', { name: 'Andere Möglichkeiten' });
    await waitFor(() => expect(heading).toHaveFocus());
    expect(dialog.getByText('Zu dieser Zeit ist der Raum inzwischen gebucht.')).toBeInTheDocument();
    expect(dialog.getByText('Belegt')).toBeInTheDocument();
    expect(announced()).toBe(
      'Buchen hat nicht geklappt: Zu dieser Zeit ist der Raum inzwischen gebucht. Unter „Andere Möglichkeiten“ stehen freie Zeiten.',
    );
    const sameRoom = within(dialog.getByRole('group', { name: 'Andere Zeit, gleicher Raum' }));
    expect(sameRoom.getAllByRole('button').map((button) => button.textContent)).toEqual([
      '12:00 bis 13:00, Übernehmen',
      '14:00 bis 15:00, Übernehmen',
      '17:00 bis 18:00, Übernehmen',
    ]);
    expect(screen.queryByRole('dialog', { name: 'Buchung bestätigt' })).not.toBeInTheDocument();
  });

  it('kennt das Limit gleichzeitiger Buchungen schon vor dem Absenden', async () => {
    const actor = user();
    // Lena ist bis 11:27 eingecheckt (503) und hat dazu 11:00 bis 12:00 im I-2.01
    store.bookings.push(
      fakeBooking({ id: 901, roomId: 12, userId: users.USER.id, start: at(11), end: at(12) }),
    );
    renderSheet();
    const dialog = await openDialog();

    const limit = 'Zu dieser Zeit hast du schon 2 Buchungen. Mehr als 2 gleichzeitig gehen nicht.';
    const link = await dialog.findByRole('link', { name: 'Meine Buchungen ansehen' });
    expect(link).toHaveAttribute('href', '/buchungen');
    expect(link.closest('p')).toHaveTextContent(`${limit} Meine Buchungen ansehen`);
    expect(announced()).toBe(limit);
    await actor.click(dialog.getByRole('button', { name: 'Buchen' }));
    expect(bookingPosts()).toHaveLength(0);
  });

  it('zeigt Regelfehler des Servers am Feld und setzt den Fokus dorthin', async () => {
    const actor = user();
    fetchMock = installFakeApi({
      bookings: (request) =>
        request.init?.method === 'POST'
          ? json(400, {
              title: 'Ungültige Eingabe',
              detail: 'Die Eingaben sind ungültig.',
              errors: { start: 'Beginn frühestens in 4 Minuten (Gehzeit zum Raum).' },
            })
          : store.handle(request),
    });
    renderSheet();
    const dialog = await openDialog();

    await actor.click(dialog.getByRole('button', { name: 'Buchen' }));
    const start = dialog.getByLabelText('Beginn');
    await waitFor(() => expect(start).toHaveFocus());
    expect(start).toHaveAccessibleDescription(
      'Frei bis 13:00, danach deine Buchung. Beginn frühestens in 4 Minuten (Gehzeit zum Raum).',
    );
    expect(announced()).toBe(
      'Buchen hat nicht geklappt. Beginn: Beginn frühestens in 4 Minuten (Gehzeit zum Raum).',
    );
  });

  it('meldet einen Verbindungsfehler ruhig und lässt den Dialog offen', async () => {
    const actor = user();
    fetchMock = installFakeApi({
      bookings: (request) =>
        request.init?.method === 'POST' ? networkError() : store.handle(request),
    });
    renderSheet();
    const dialog = await openDialog();

    await actor.click(dialog.getByRole('button', { name: 'Buchen' }));
    const text =
      'Buchen hat nicht geklappt. Keine Verbindung zum Server. Prüfe deine Verbindung und versuch es noch einmal.';
    // Sichtbar als Hinweis im Formular, vorgelesen über die Live-Region
    expect(await dialog.findByText(text, { selector: 'span' })).toBeInTheDocument();
    expect(announced()).toBe(text);
    expect(dialog.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('findet nach verlorener Antwort die angelegte Buchung und zeigt die Bestätigung', async () => {
    const actor = user();
    // Der Server legt an, die Antwort geht unterwegs verloren
    fetchMock = installFakeApi({
      bookings: async (request) => {
        if (request.init?.method !== 'POST') return store.handle(request);
        await store.handle(request);
        return networkError();
      },
    });
    renderSheet();
    const dialog = await openDialog();

    await actor.click(dialog.getByRole('button', { name: 'Buchen' }));
    const done = within(await screen.findByRole('dialog', { name: 'Buchung bestätigt' }));
    expect(done.getByText('11:00 bis 12:00')).toBeInTheDocument();
    expect(bookingPosts()).toHaveLength(1);
    expect(store.bookings.at(-1)).toMatchObject({ roomId: 11, userId: users.USER.id });
  });

  it('nimmt beim zweiten Versuch die eigene Buchung statt eines Konflikts', async () => {
    const actor = user();
    // Die erste Antwort ging verloren, die Buchung steht schon (genau diese Zeit, eigene); die
    // Belegung der Seite weiß es noch nicht. Ab 11:30 läuft Lenas Buchung 503 nicht mehr (Limit)
    store.bookings.push(
      fakeBooking({
        id: 902,
        roomId: 11,
        userId: users.USER.id,
        start: at(11, 30),
        end: at(12, 30),
      }),
    );
    renderSheet({ ...meeting, start: at(11, 30), end: at(12, 30) });
    const dialog = await openDialog();
    expect(announced()).toBe('11:30 bis 12:30 frei.');

    await actor.click(dialog.getByRole('button', { name: 'Buchen' }));
    const done = within(await screen.findByRole('dialog', { name: 'Buchung bestätigt' }));
    expect(done.getByText('11:30 bis 12:30')).toBeInTheDocument();
    expect(announced()).toBe(
      'Buchung bestätigt: I-1.04 Meeting, Mittwoch, 14. Oktober, 11:30 bis 12:30.',
    );
    // Keine zweite Buchung
    expect(
      store.bookings.filter(
        (booking) => booking.roomId === 11 && booking.start.getTime() === at(11, 30).getTime(),
      ),
    ).toEqual([expect.objectContaining({ id: 902, status: 'RESERVED' })]);
  });

  it('sagt ehrlich, dass offen ist, ob die Buchung gilt, wenn auch das Nachsehen scheitert', async () => {
    const actor = user();
    let offline = false;
    fetchMock = installFakeApi({
      bookings: (request) => {
        if (request.init?.method === 'POST') offline = true;
        return offline ? networkError() : store.handle(request);
      },
    });
    const { client } = renderSheet();
    const refresh = vi.spyOn(client, 'invalidateQueries');
    const dialog = await openDialog();

    await actor.click(dialog.getByRole('button', { name: 'Buchen' }));
    const text =
      'Die Verbindung zum Server ist abgebrochen. Ob die Buchung angekommen ist, ist offen: Zeigt die Vorschau gleich „Meine Buchung“, gilt sie. Sonst versuch es noch einmal.';
    expect(await dialog.findByText(text, { selector: 'span' })).toBeInTheDocument();
    expect(announced()).toBe(text);
    expect(dialog.queryByText(/Buchen hat nicht geklappt/)).not.toBeInTheDocument();
    // Neu laden, damit die Vorschau die Buchung zeigt, falls es sie gibt
    const keys = refresh.mock.calls.map(([filters]) => JSON.stringify(filters?.queryKey));
    expect(keys).toContain('["timeline"]');
    expect(screen.queryByRole('dialog', { name: 'Buchung bestätigt' })).not.toBeInTheDocument();
  });

  it('schickt bei Doppelklick auf „Buchen“ nur eine Buchung', async () => {
    fetchMock = installFakeApi({
      bookings: (request) =>
        request.init?.method === 'POST'
          ? new Promise((resolve) => setTimeout(() => resolve(store.handle(request)), 500))
          : store.handle(request),
    });
    renderSheet();
    const dialog = await openDialog();

    const book = dialog.getByRole('button', { name: 'Buchen' });
    fireEvent.click(book);
    fireEvent.click(book);
    expect(await screen.findByRole('dialog', { name: 'Buchung bestätigt' })).toBeInTheDocument();
    expect(bookingPosts()).toHaveLength(1);
  });

  it('nennt den frühesten Beginn nur am Tag, an dem er gilt', async () => {
    renderSheet();
    const dialog = await openDialog();
    const network = dialog.getByLabelText('MCI-Netz (Simulation)');
    expect(network).toHaveAccessibleDescription(
      'Im Netz von MCI I reicht die Gehzeit als Vorlauf (4 Min), außerhalb des MCI-Netzes gelten 60 Minuten. Frühester Beginn: 11:00. Im Betrieb erkennt das MCI-Intranet den Standort selbst.',
    );

    fireEvent.change(dialog.getByLabelText('Datum'), { target: { value: '2026-10-15' } });
    expect(network).toHaveAccessibleDescription(
      'Im Netz von MCI I reicht die Gehzeit als Vorlauf (4 Min), außerhalb des MCI-Netzes gelten 60 Minuten. Im Betrieb erkennt das MCI-Intranet den Standort selbst.',
    );
  });

  it('schließt nicht, solange die Buchung gesendet wird', async () => {
    const actor = user();
    fetchMock = installFakeApi({
      bookings: (request) =>
        request.init?.method === 'POST' ? new Promise(() => {}) : store.handle(request),
    });
    const { onClose } = renderSheet();
    const dialog = await openDialog();

    await actor.click(dialog.getByRole('button', { name: 'Buchen' }));
    await waitFor(() =>
      expect(dialog.getByRole('button', { name: /Buchen|Wird gebucht/ })).toHaveAttribute(
        'aria-busy',
        'true',
      ),
    );
    await actor.keyboard('{Escape}');
    expect(onClose).not.toHaveBeenCalled();
    expect(dialog.getByRole('button', { name: 'Abbrechen' })).toBeDisabled();
  });

  it('schließt mit Escape und sagt bei „Jetzt buchen“, dass so früh wie möglich gebucht wird', async () => {
    const actor = user();
    const { onClose } = renderSheet({ ...meeting, spontaneous: true });
    await openDialog();
    expect(screen.getByRole('dialog', { name: 'Raum buchen' })).toHaveAccessibleDescription(
      'Spontan, so früh wie möglich. Prüf die Zeit und bestätige mit „Buchen“.',
    );

    await actor.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalled();
  });

  it('sagt „so früh wie möglich“ nur, solange die vorgeschlagene Zeit steht', async () => {
    renderSheet({ ...meeting, spontaneous: true });
    const dialog = await openDialog();

    fireEvent.change(dialog.getByLabelText('Datum'), { target: { value: '2026-10-15' } });
    expect(screen.getByRole('dialog', { name: 'Raum buchen' })).not.toHaveAccessibleDescription();
    expect(dialog.queryByText(/so früh wie möglich/)).not.toBeInTheDocument();
  });

  it('sagt „so früh wie möglich“ nicht mehr, nachdem jemand das MCI-Netz geändert hat', async () => {
    const actor = user();
    renderSheet({ ...meeting, spontaneous: true });
    const dialog = await openDialog();

    // Mit dem längeren Vorlauf ist der Vorschlag nicht mehr der früheste mögliche Beginn
    await actor.selectOptions(dialog.getByLabelText('MCI-Netz (Simulation)'), 'Nicht im MCI-Netz');
    expect(screen.getByRole('dialog', { name: 'Raum buchen' })).not.toHaveAccessibleDescription();
  });

  it('ist ohne Entwurf geschlossen', () => {
    renderSheet(null);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  // Entscheidung 21.10.2026 (Julian): Den Standort erkennt das MCI-Intranet; ohne Wahl nimmt die
  // App nicht an, dass jemand vor Ort ist, und rechnet mit dem längeren Vorlauf
  describe('ohne Wahl des MCI-Netzes (Standard)', () => {
    beforeEach(() => {
      clearNetworkChoice();
    });

    it('gilt als „nicht im MCI-Netz“: frühester Beginn jetzt plus 60 Minuten, auf die Viertelstunde', async () => {
      const actor = user();
      renderSheet();
      const dialog = await openDialog();
      const network = dialog.getByLabelText('MCI-Netz (Simulation)');

      // „Nicht im MCI-Netz“ steht zuerst und ist gewählt, ohne dass etwas gespeichert ist
      expect(network).toHaveValue('none');
      expect(
        within(network)
          .getAllByRole('option')
          .map((option) => option.textContent),
      ).toEqual(['Nicht im MCI-Netz', 'Im Netz von MCI I', 'Im Netz von MCI IV']);
      expect(sessionStorage.getItem('mrb.network')).toBeNull();
      // 10:42 plus 60 Minuten ist 11:42, aufgerundet 11:45
      expect(network).toHaveAccessibleDescription(
        'Außerhalb des MCI-Netzes gilt ein Vorlauf von 60 Minuten. Frühester Beginn: 11:45. Im Betrieb erkennt das MCI-Intranet den Standort selbst.',
      );
      const start = dialog.getByLabelText('Beginn');
      expect(start).toHaveAccessibleDescription(
        'Frei bis 13:00, danach deine Buchung. Außerhalb des MCI-Netzes sind Buchungen frühestens ab 11:45 möglich (60 Minuten Vorlauf).',
      );
      expect(start).toHaveAttribute('aria-invalid', 'true');
      expect(dialog.queryByText('Deine Auswahl')).not.toBeInTheDocument();
      await actor.click(dialog.getByRole('button', { name: 'Buchen' }));
      await waitFor(() => expect(start).toHaveFocus());
      expect(bookingPosts()).toHaveLength(0);

      // Erst die ausdrückliche Simulation „Im Netz von MCI I“ lässt die Gehzeit gelten
      await actor.selectOptions(network, 'Im Netz von MCI I');
      expect(sessionStorage.getItem('mrb.network')).toBe('1');
      expect(network).toHaveAccessibleDescription(/^Im Netz von MCI I reicht die Gehzeit/);
      expect(start).not.toHaveAttribute('aria-invalid');
      expect(announced()).toBe('11:00 bis 12:00 frei.');
    });

    it('bucht ohne Gebäude: `networkBuildingId` bleibt leer', async () => {
      const actor = user();
      renderSheet({ ...meeting, start: at(12), end: at(13) });
      const dialog = await openDialog();
      expect(announced()).toBe('12:00 bis 13:00 frei.');

      await actor.click(dialog.getByRole('button', { name: 'Buchen' }));
      await screen.findByRole('dialog', { name: 'Buchung bestätigt' });
      const posts = bookingPosts();
      expect(posts).toHaveLength(1);
      expect(JSON.parse(String(posts[0]?.[1]?.body))).toEqual({
        roomId: 11,
        start: at(12).toISOString(),
        end: at(13).toISOString(),
        networkBuildingId: null,
      });
    });

    it('sagt am Abend, dass der früheste Beginn erst nach dem Schluss läge', async () => {
      // 21:00 plus 60 Minuten ist 22:00, genau der Schluss: heute geht ohne Simulation nichts mehr
      vi.setSystemTime(at(21, 0));
      const actor = user();
      renderSheet({ ...meeting, start: at(21, 15), end: at(21, 45) });
      const dialog = await openDialog();
      const network = dialog.getByLabelText('MCI-Netz (Simulation)');

      expect(network).toHaveAccessibleDescription(
        'Außerhalb des MCI-Netzes gilt ein Vorlauf von 60 Minuten. Frühester Beginn wäre 22:00, der Raum ist heute aber nur bis 22:00 offen. Im Betrieb erkennt das MCI-Intranet den Standort selbst.',
      );
      expect(dialog.getByLabelText('Beginn')).toHaveAttribute('aria-invalid', 'true');

      // Im simulierten Netz des Gebäudes reicht die Gehzeit: 21:15 geht
      await actor.selectOptions(network, 'Im Netz von MCI I');
      expect(network).toHaveAccessibleDescription(
        'Im Netz von MCI I reicht die Gehzeit als Vorlauf (4 Min), außerhalb des MCI-Netzes gelten 60 Minuten. Frühester Beginn: 21:15. Im Betrieb erkennt das MCI-Intranet den Standort selbst.',
      );
      expect(dialog.getByLabelText('Beginn')).not.toHaveAttribute('aria-invalid');
    });

    it('zählt ein gespeichertes Gebäude, das es nicht mehr gibt, als „nicht im MCI-Netz“', async () => {
      // Gebäude 9 wurde inzwischen deaktiviert und fehlt in `GET /buildings`
      saveNetworkChoice(9);
      renderSheet();
      const dialog = await openDialog();
      const network = dialog.getByLabelText('MCI-Netz (Simulation)');

      await waitFor(() => expect(network).toHaveValue('none'));
      expect(network).toHaveAccessibleDescription(/^Außerhalb des MCI-Netzes gilt ein Vorlauf/);
    });
  });
});
