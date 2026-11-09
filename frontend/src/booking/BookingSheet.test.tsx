import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent, { type UserEvent } from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { API_TIMEOUT_MS } from '@/api/client';
import type { SeriesPreview } from '@/api/series';
import { tokenStore } from '@/auth/tokenStore';
import type { Role } from '@/auth/types';
import { AuthContext, type AuthContextValue } from '@/auth/useAuth';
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
import { createFakeSeriesApi } from '@/test/fakeSeriesApi';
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
  const tree = (next: BookingDraft | null) => (
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <BookingSheet draft={next} onClose={onClose} />
      </MemoryRouter>
    </QueryClientProvider>
  );
  const view = render(tree(draft));
  return { client, onClose, rerender: (next: BookingDraft | null) => view.rerender(tree(next)) };
}

function user() {
  return userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
}

/** Der Dialog, sobald der Raum geladen ist (die Zeile zum Standort steht dann da). */
async function openDialog(name = 'Raum buchen') {
  const dialog = within(await screen.findByRole('dialog', { name }));
  await dialog.findByRole('button', { name: 'Standort ändern' });
  await dialog.findAllByText(/Frei bis|Belegt|Zu dieser Zeit|frühestens/);
  return dialog;
}

type Dialog = Awaited<ReturnType<typeof openDialog>>;

/** „Ändern“ neben dem Standort; die Beschreibung nennt Standort, Vorlauf und frühesten Beginn. */
function changeLocation(dialog: Dialog) {
  return dialog.getByRole('button', { name: 'Standort ändern' });
}

/** Standort über „Ändern“ im Standort-Dialog wählen und übernehmen (INT-29). */
async function chooseLocation(actor: UserEvent, dialog: Dialog, label: string) {
  await actor.click(changeLocation(dialog));
  const location = within(await screen.findByRole('dialog', { name: 'Standort' }));
  await actor.click(await location.findByRole('radio', { name: label }));
  await actor.click(location.getByRole('button', { name: 'Übernehmen' }));
  // Der Fokus kommt auf „Ändern“ zurück, sobald der Standort-Dialog zu ist
  await waitFor(() => expect(changeLocation(dialog)).toHaveFocus());
}

/** Header mit dem simulierten Standort einer gesendeten Anfrage. */
function locationOf(call: (typeof fetchMock.mock.calls)[number] | undefined) {
  return new Headers(call?.[1]?.headers).get('X-Simulated-Location');
}

/** Was die Live-Regionen des Dialogs gerade sagen. */
function announced(): string {
  return screen
    .getAllByRole('status')
    .map((region) => region.textContent ?? '')
    .join(' ')
    .trim();
}

/** Anfragen an `GET /bookings/alternatives` (INT-25). */
function alternativeCalls() {
  return fetchMock.mock.calls.filter(([input]) => String(input).includes('/bookings/alternatives'));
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
    // Simulierter Standort (oben gewählt): eine Zeile mit „Ändern“, Gehzeit als Vorlauf, frühester
    // Beginn; eine Auswahl gibt es im Dialog nicht mehr (INT-29: der Standort-Dialog ersetzt sie)
    expect(dialog.getByText('Standort (Simulation)')).toBeInTheDocument();
    expect(dialog.getByText('Im MCI-Netz von MCI I')).toBeInTheDocument();
    expect(dialog.queryByRole('combobox')).not.toBeInTheDocument();
    expect(changeLocation(dialog)).toHaveTextContent('Ändern');
    expect(changeLocation(dialog)).toHaveAccessibleDescription(
      'Im MCI-Netz von MCI I Im Netz von MCI I reicht die Gehzeit als Vorlauf (4 Min), außerhalb des MCI-Netzes gelten 60 Minuten. Frühester Beginn: 11:00. Im Betrieb erkennt das MCI-Intranet den Standort selbst.',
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

  it('rechnet nach „Ändern“ und „Nicht im MCI-Netz“ mit 60 Minuten Vorlauf und merkt sich die Wahl', async () => {
    const actor = user();
    renderSheet();
    const dialog = await openDialog();

    await chooseLocation(actor, dialog, 'Nicht im MCI-Netz');
    expect(sessionStorage.getItem('mrb.network')).toBe('none');
    expect(dialog.getByText('Nicht im MCI-Netz')).toBeInTheDocument();
    expect(dialog.getByLabelText('Beginn')).toHaveAccessibleDescription(
      'Frei bis 13:00, danach deine Buchung. Außerhalb des MCI-Netzes sind Buchungen frühestens ab 11:45 möglich (60 Minuten Vorlauf).',
    );
    expect(changeLocation(dialog)).toHaveAccessibleDescription(
      'Nicht im MCI-Netz Außerhalb des MCI-Netzes gilt ein Vorlauf von 60 Minuten. Frühester Beginn: 11:45. Im Betrieb erkennt das MCI-Intranet den Standort selbst.',
    );
    // Selbst gewählte Zeit (kein „Jetzt buchen“): sie bleibt, die Ansage sagt, was jetzt gilt
    expect(dialog.getByLabelText('Beginn')).toHaveValue('11:00');
    expect(announced()).toBe(
      'Standort übernommen: Nicht im MCI-Netz. Beginn: Außerhalb des MCI-Netzes sind Buchungen frühestens ab 11:45 möglich (60 Minuten Vorlauf).',
    );

    // Das Netz eines anderen Gebäudes zählt wie außerhalb
    await chooseLocation(actor, dialog, 'Im MCI-Netz von MCI IV');
    expect(sessionStorage.getItem('mrb.network')).toBe('4');
    expect(dialog.getByLabelText('Beginn')).toHaveAccessibleDescription(
      /Aus einem anderen Gebäude sind Buchungen frühestens ab 11:45 möglich/,
    );
    expect(changeLocation(dialog)).toHaveAccessibleDescription(
      'Im MCI-Netz von MCI IV Aus dem Netz eines anderen Gebäudes gilt ein Vorlauf von 60 Minuten. Frühester Beginn: 11:45. Im Betrieb erkennt das MCI-Intranet den Standort selbst.',
    );
  });

  it('legt den Standort-Dialog über den Buchungsdialog; Abbrechen lässt alles, wie es war', async () => {
    const actor = user();
    const { onClose } = renderSheet();
    const dialog = await openDialog();

    await actor.click(changeLocation(dialog));
    const location = within(await screen.findByRole('dialog', { name: 'Standort' }));
    // Gespeichert ist MCI I; die Wahl ändert erst „Übernehmen“
    expect(location.getByRole('radio', { name: 'Im MCI-Netz von MCI I' })).toBeChecked();
    await actor.click(location.getByRole('radio', { name: 'Nicht im MCI-Netz' }));
    await actor.keyboard('{Escape}');
    await waitFor(() => expect(changeLocation(dialog)).toHaveFocus());
    // Escape schloss nur den Standort-Dialog, nicht den Buchungsdialog
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.queryByRole('dialog', { name: 'Standort' })).not.toBeInTheDocument();
    expect(sessionStorage.getItem('mrb.network')).toBe('1');
    expect(dialog.getByText('Im MCI-Netz von MCI I')).toBeInTheDocument();
    // „Übernehmen“ hat nicht gebucht (das Formular des Buchungsdialogs bleibt unberührt)
    expect(bookingPosts()).toHaveLength(0);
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

    // Die Vorschläge kommen vom Server (INT-25). Bis die Zeit steht und er antwortet, stehen die
    // anderen Zeiten schon da, selbst gerechnet, und nur die Raumgruppen suchen (Prüfung G6)
    const region = dialog.getByRole('region', { name: 'Andere Möglichkeiten' });
    const alternatives = within(region);
    expect(region).toHaveAttribute('aria-busy', 'true');
    expect(alternatives.getByText('Ähnliche Räume werden gesucht.')).toBeInTheDocument();
    expect(alternatives.getByText('Größere Räume werden gesucht.')).toBeInTheDocument();
    const sameRoom = within(
      alternatives.getByRole('group', { name: 'Andere Zeit, gleicher Raum' }),
    );
    expect(sameRoom.getAllByRole('button')).toHaveLength(3);
    await waitFor(() => expect(region).not.toHaveAttribute('aria-busy'));
    expect(alternatives.queryByText(/werden gesucht/)).not.toBeInTheDocument();
    expect(sameRoom.getAllByRole('button').map((button) => button.textContent)).toEqual([
      '11:00 bis 12:00, Übernehmen',
      '12:00 bis 13:00, Übernehmen',
      '14:00 bis 15:00, Übernehmen',
    ]);
    // Kein ähnlicher und kein größerer Raum frei (I-2.01 ist ab 13:00 reserviert): ein Satz und
    // die Raumsuche zur selben Zeit
    expect(
      within(alternatives.getByRole('group', { name: 'Anderer Raum, gleiche Zeit' })).getByText(
        /Zu dieser Zeit ist kein ähnlicher Raum frei\./,
      ),
    ).toBeInTheDocument();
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
    // Zurück auf 13:00: die Vorschläge des Servers von eben stehen sofort wieder da (gleicher
    // Schlüssel), ohne „werden gesucht“
    expect(
      within(dialog.getByRole('group', { name: 'Andere Zeit, gleicher Raum' })).getAllByRole(
        'button',
      ),
    ).toHaveLength(3);
    expect(dialog.getByRole('region', { name: 'Andere Möglichkeiten' })).not.toHaveAttribute(
      'aria-busy',
    );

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

    // Den Standort trägt der Header (INT-29), nicht mehr der Body
    const posts = bookingPosts();
    expect(posts).toHaveLength(1);
    expect(JSON.parse(String(posts[0]?.[1]?.body))).toEqual({
      roomId: 11,
      start: at(11).toISOString(),
      end: at(12).toISOString(),
    });
    expect(locationOf(posts[0])).toBe('building:1');
    expect(done.getByText('11:00 bis 12:00')).toBeInTheDocument();
    expect(done.getByText('Mittwoch, 14. Oktober')).toBeInTheDocument();
    expect(await done.findByText(/Den PIN siehst du unter „Meine Buchungen“/)).toBeInTheDocument();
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
    // Die Vorschläge standen in der 409 (INT-25): keine zweite Anfrage dafür
    expect(alternativeCalls()).toHaveLength(0);
    expect(screen.queryByRole('dialog', { name: 'Buchung bestätigt' })).not.toBeInTheDocument();
  });

  it('nach 409 mit einem größeren Raum: ein Tipp wechselt den Dialog dorthin, gebucht wird dort', async () => {
    const actor = user();
    // Jemand bucht I-1.04 von 17:00 bis 18:00, die Belegung der Seite weiß es noch nicht; I-2.01
    // (20 Plätze, 6 Min Gehzeit) ist dann frei
    store.bookings.push(
      fakeBooking({ id: 900, roomId: 11, userId: users.ADMIN.id, start: at(17), end: at(18) }),
    );
    renderSheet();
    const dialog = await openDialog();
    fireEvent.change(dialog.getByLabelText('Beginn'), { target: { value: '17:00' } });
    expect(announced()).toBe('17:00 bis 18:00 frei.');

    await actor.click(dialog.getByRole('button', { name: 'Buchen' }));
    const heading = await dialog.findByRole('heading', { name: 'Andere Möglichkeiten' });
    await waitFor(() => expect(heading).toHaveFocus());
    expect(announced()).toBe(
      'Buchen hat nicht geklappt: Zu dieser Zeit ist der Raum inzwischen gebucht. Unter „Andere Möglichkeiten“ stehen freie Zeiten und andere Räume.',
    );
    expect(alternativeCalls()).toHaveLength(0);
    const larger = within(dialog.getByRole('group', { name: 'Größerer Raum' }));
    expect(
      larger.getByText(
        'Mehr Plätze im MCI I, der kleinste zuerst. Fehlt Ausstattung, steht sie dabei.',
      ),
    ).toBeInTheDocument();
    const option = larger.getByRole('button', {
      name: 'I-2.01 Konferenz, 20 Plätze, 6 Min Gehzeit, Übernehmen',
    });

    await actor.click(option);
    // Derselbe Dialog, jetzt für I-2.01 zur selben Zeit, mit dessen Gehzeit als Vorlauf
    await waitFor(() => expect(dialog.getByRole('button', { name: 'Buchen' })).toHaveFocus());
    // Der Raum ist jetzt I-2.01; I-1.04 steht nur noch im Satz „Statt …“ darunter
    expect(dialog.getAllByText('I-2.01 Konferenz')).toHaveLength(1);
    expect(dialog.getAllByText('I-1.04 Meeting')).toHaveLength(1);
    expect(dialog.getByLabelText('Beginn')).toHaveValue('17:00');
    expect(dialog.getByLabelText('Ende')).toHaveValue('18:00');
    expect(await dialog.findByText('Deine Auswahl')).toBeInTheDocument();
    expect(
      await dialog.findByText(/Im Netz von MCI I reicht die Gehzeit als Vorlauf \(6 Min\)/),
    ).toBeInTheDocument();
    expect(dialog.queryByRole('region', { name: 'Andere Möglichkeiten' })).not.toBeInTheDocument();
    // Eine Ansage in einem Satz, aus einer Region (Prüfung G7)
    const spoken = screen
      .getAllByRole('status')
      .map((region) => region.textContent?.trim() ?? '')
      .filter(Boolean);
    expect(spoken).toEqual([
      'Raum gewechselt: I-2.01 Konferenz. 17:00 bis 18:00 frei. Mit „Buchen“ bestätigst du.',
    ]);
    // Sichtbar: woher, und der Weg zurück (Prüfung G10)
    expect(
      dialog.getByText(wholeText('Statt I-1.04 Meeting, dort ist die Zeit belegt.')),
    ).toBeVisible();
    expect(dialog.getByRole('button', { name: 'Zurück zu I-1.04' })).toBeInTheDocument();

    await actor.click(dialog.getByRole('button', { name: 'Buchen' }));
    await screen.findByRole('dialog', { name: 'Buchung bestätigt' });
    const posts = bookingPosts();
    expect(JSON.parse(String(posts.at(-1)?.[1]?.body))).toEqual({
      roomId: 12,
      start: at(17).toISOString(),
      end: at(18).toISOString(),
    });
    expect(store.bookings.at(-1)).toMatchObject({ roomId: 12, userId: users.USER.id });
  });

  it('fragt den Server erst, wenn die belegte Zeit steht, mit dem Standort im Header', async () => {
    renderSheet();
    const dialog = await openDialog();

    // Zwei belegte Zeiten kurz hintereinander: nur die zweite geht hinaus
    fireEvent.change(dialog.getByLabelText('Beginn'), { target: { value: '13:00' } });
    fireEvent.change(dialog.getByLabelText('Beginn'), { target: { value: '15:00' } });
    const larger = within(await dialog.findByRole('group', { name: 'Größerer Raum' }));
    // Ab 15:00 ist I-2.01 frei (bis 15:00 reserviert)
    expect(
      await larger.findByRole('button', { name: /^I-2\.01 Konferenz, 20 Plätze/ }),
    ).toBeInTheDocument();

    const calls = alternativeCalls();
    expect(calls).toHaveLength(1);
    const url = new URL(String(calls[0]?.[0]), 'http://localhost');
    expect(Object.fromEntries(url.searchParams)).toEqual({
      roomId: '11',
      start: at(15).toISOString(),
      end: at(16).toISOString(),
    });
    expect(locationOf(calls[0])).toBe('building:1');
  });

  it('zeigt ähnliche Räume des Servers und lässt weg, was der Dialog schon anders weiß', async () => {
    const answer = {
      sameRoom: [
        // Vor jetzt plus Gehzeit und Luft (10:42 + 4 + 1 Min, also ab 11:00): fällt weg
        { start: at(10, 30).toISOString(), end: at(11, 30).toISOString() },
        { start: at(11).toISOString(), end: at(12).toISOString() },
        // Laut Timeline von 15:00 bis 17:00 reserviert: fällt weg
        { start: at(15).toISOString(), end: at(16).toISOString() },
      ],
      otherRooms: [
        {
          roomId: 13,
          roomName: 'I-0.15 Projektraum',
          buildingName: 'MCI I',
          seats: 10,
          walkMinutes: 3,
          missingTags: [],
          start: at(13).toISOString(),
          end: at(14).toISOString(),
        },
        {
          roomId: 14,
          roomName: 'Kabine',
          buildingName: 'MCI I',
          seats: 1,
          walkMinutes: 0,
          missingTags: [],
          start: at(13).toISOString(),
          end: at(14).toISOString(),
        },
        {
          // Mit 30 Min Gehzeit nach der Uhr des Dialogs erst ab 11:15 erreichbar: fällt weg
          roomId: 15,
          roomName: 'I-3.01 Weit weg',
          buildingName: 'MCI I',
          seats: 9,
          walkMinutes: 30,
          missingTags: [],
          start: at(11).toISOString(),
          end: at(12).toISOString(),
        },
      ],
      largerRooms: [],
    };
    fetchMock = installFakeApi({
      bookings: (request) =>
        request.url.pathname.endsWith('/bookings/alternatives')
          ? json(200, answer)
          : store.handle(request),
    });
    renderSheet();
    const dialog = await openDialog();
    fireEvent.change(dialog.getByLabelText('Beginn'), { target: { value: '13:00' } });

    const region = dialog.getByRole('region', { name: 'Andere Möglichkeiten' });
    await waitFor(() => expect(region).not.toHaveAttribute('aria-busy'));
    const similar = within(dialog.getByRole('group', { name: 'Anderer Raum, gleiche Zeit' }));
    expect(
      similar.getByText(
        'Mindestens dieselbe Ausstattung, ähnlich viele Plätze, kürzeste Gehzeit zuerst.',
      ),
    ).toBeInTheDocument();
    // In der Reihenfolge des Servers (nach Gehzeit); ohne Code steht nur der Name, „1 Platz“
    expect(similar.getAllByRole('button').map((button) => button.textContent)).toEqual([
      'I-0.15 Projektraum, 10 Plätze · , 3 Min Gehzeit, Übernehmen',
      'Kabine, 1 Platz · , Direkt am Haupteingang, Übernehmen',
    ]);
    expect(
      within(dialog.getByRole('group', { name: 'Andere Zeit, gleicher Raum' }))
        .getAllByRole('button')
        .map((button) => button.textContent),
    ).toEqual(['11:00 bis 12:00, Übernehmen']);
    expect(
      within(dialog.getByRole('group', { name: 'Größerer Raum' })).getByText(
        /Zu dieser Zeit ist kein größerer Raum frei\./,
      ),
    ).toBeInTheDocument();
  });

  it('rechnet andere Zeiten selbst, wenn der Server keine Vorschläge liefert', async () => {
    fetchMock = installFakeApi({
      bookings: (request) =>
        request.url.pathname.endsWith('/bookings/alternatives')
          ? json(500, {})
          : store.handle(request),
    });
    renderSheet();
    const dialog = await openDialog();
    fireEvent.change(dialog.getByLabelText('Beginn'), { target: { value: '13:00' } });

    const alternatives = within(dialog.getByRole('region', { name: 'Andere Möglichkeiten' }));
    expect(
      await alternatives.findByText(/Vorschläge für andere Räume lassen sich gerade nicht laden\./),
    ).toBeInTheDocument();
    expect(
      within(alternatives.getByRole('group', { name: 'Andere Zeit, gleicher Raum' }))
        .getAllByRole('button')
        .map((button) => button.textContent),
    ).toEqual([
      '11:00 bis 12:00, Übernehmen',
      '12:00 bis 13:00, Übernehmen',
      '14:00 bis 15:00, Übernehmen',
    ]);
    expect(
      alternatives.getByRole('link', { name: 'Freie Räume zu dieser Zeit' }),
    ).toBeInTheDocument();
    expect(alternatives.getByRole('link', { name: 'Größere Räume im MCI I' })).toBeInTheDocument();
  });

  it('zeigt beim Limit zur belegten Zeit den Hinweis, und die Raumgruppen nennen den Grund', async () => {
    // Lena hat von 15:00 bis 16:00 schon zwei Buchungen; I-1.04 ist dann reserviert (15:00–17:00)
    store.bookings.push(
      fakeBooking({ id: 910, roomId: 12, userId: users.USER.id, start: at(15), end: at(16) }),
      fakeBooking({ id: 911, roomId: 41, userId: users.USER.id, start: at(15), end: at(16) }),
    );
    renderSheet();
    const dialog = await openDialog();
    fireEvent.change(dialog.getByLabelText('Beginn'), { target: { value: '15:00' } });

    const limit = 'Zu dieser Zeit hast du schon 2 Buchungen. Mehr als 2 gleichzeitig gehen nicht.';
    const link = await dialog.findByRole('link', { name: 'Meine Buchungen ansehen' });
    expect(link.closest('p')).toHaveTextContent(`${limit} Meine Buchungen ansehen`);
    expect(announced()).toBe(
      `Zu dieser Zeit ist der Raum schon gebucht: 15:00 bis 17:00. ${limit} Darunter stehen andere Möglichkeiten.`,
    );
    const region = within(dialog.getByRole('region', { name: 'Andere Möglichkeiten' }));
    expect(
      within(region.getByRole('group', { name: 'Anderer Raum, gleiche Zeit' })).getByText(
        'Zu dieser Zeit hast du schon 2 Buchungen, deshalb geht auch kein ähnlicher Raum.',
      ),
    ).toBeInTheDocument();
    expect(
      within(region.getByRole('group', { name: 'Größerer Raum' })).getByText(
        'Zu dieser Zeit hast du schon 2 Buchungen, deshalb geht auch kein größerer Raum.',
      ),
    ).toBeInTheDocument();
    // Die Raumsuche hülfe nicht: dort fände sich ein Raum, der am Limit scheitert
    await waitFor(() => expect(alternativeCalls()).toHaveLength(1));
    expect(region.queryByRole('link', { name: /Größere Räume/ })).not.toBeInTheDocument();
    expect(
      region.queryByRole('link', { name: 'Freie Räume zu dieser Zeit' }),
    ).not.toBeInTheDocument();
  });

  it('nennt bei einem größeren Raum die Ausstattung, die dort fehlt', async () => {
    const answer = {
      sameRoom: [],
      otherRooms: [],
      largerRooms: [
        {
          roomId: 12,
          roomName: 'I-2.01 Konferenz',
          buildingName: 'MCI I',
          seats: 20,
          walkMinutes: 6,
          missingTags: ['Beamer', 'Videokonferenz'],
          start: at(13).toISOString(),
          end: at(14).toISOString(),
        },
      ],
    };
    fetchMock = installFakeApi({
      bookings: (request) =>
        request.url.pathname.endsWith('/bookings/alternatives')
          ? json(200, answer)
          : store.handle(request),
    });
    renderSheet();
    const dialog = await openDialog();
    fireEvent.change(dialog.getByLabelText('Beginn'), { target: { value: '13:00' } });

    const larger = within(await dialog.findByRole('group', { name: 'Größerer Raum' }));
    const option = await larger.findByRole('button', {
      name: 'I-2.01 Konferenz, 20 Plätze, 6 Min Gehzeit, ohne Beamer und Videokonferenz, Übernehmen',
    });
    expect(option).toHaveTextContent(
      'I-2.01 Konferenz, 20 Plätze · , 6 Min Gehzeit · , ohne Beamer und Videokonferenz, Übernehmen',
    );
    expect(
      larger.getByText(
        'Mehr Plätze im MCI I, der kleinste zuerst. Fehlt Ausstattung, steht sie dabei.',
      ),
    ).toBeInTheDocument();
  });

  it('setzt den Fokus auf die Gruppe und sagt es, wenn der Abruf den fokussierten Raum entfernt', async () => {
    renderSheet();
    const dialog = await openDialog();
    // Ab 15:00 ist I-2.01 frei und steht unter „Größerer Raum“
    fireEvent.change(dialog.getByLabelText('Beginn'), { target: { value: '15:00' } });
    const larger = within(await dialog.findByRole('group', { name: 'Größerer Raum' }));
    const option = await larger.findByRole('button', { name: /^I-2\.01 Konferenz, 20 Plätze/ });
    act(() => option.focus());

    // Jemand anderes bucht I-2.01; der nächste Abruf (alle 15 s) kennt den Raum nicht mehr
    store.bookings.push(
      fakeBooking({ id: 920, roomId: 12, userId: users.ADMIN.id, start: at(15), end: at(16) }),
    );
    await act(() => vi.advanceTimersByTimeAsync(15_000));
    await waitFor(() => expect(option).not.toBeInTheDocument());

    expect(dialog.getByRole('heading', { name: 'Größerer Raum' })).toHaveFocus();
    expect(announced()).toBe('I-2.01 Konferenz ist zu dieser Zeit nicht mehr buchbar.');
    expect(larger.getByText(/Zu dieser Zeit ist kein größerer Raum frei\./)).toBeInTheDocument();
  });

  it('nennt bei „Buchen“ auf belegter Zeit auch die anderen Räume, wenn welche dastehen', async () => {
    const actor = user();
    renderSheet();
    const dialog = await openDialog();
    fireEvent.change(dialog.getByLabelText('Beginn'), { target: { value: '15:00' } });
    const larger = within(await dialog.findByRole('group', { name: 'Größerer Raum' }));
    await larger.findByRole('button', { name: /^I-2\.01 Konferenz, 20 Plätze/ });

    await actor.click(dialog.getByRole('button', { name: 'Buchen' }));
    expect(announced()).toBe(
      'Zu dieser Zeit ist der Raum schon gebucht: 15:00 bis 17:00. Wähle eine andere Zeit oder einen anderen Raum unter „Andere Möglichkeiten“.',
    );
    await waitFor(() =>
      expect(dialog.getByRole('heading', { name: 'Andere Möglichkeiten' })).toHaveFocus(),
    );
    expect(bookingPosts()).toHaveLength(0);
  });

  it('zählt im Satz nach 409 nur, was der Dialog nach seinem Filter zeigt', async () => {
    const actor = user();
    // Die einzige Zeit des Servers liegt vor dem frühesten Beginn des Dialogs (10:42 + 4 + 1 Min,
    // also ab 11:00); einen anderen Raum gibt es nicht
    fetchMock = installFakeApi({
      bookings: (request) =>
        request.url.pathname.endsWith('/bookings') && request.init?.method === 'POST'
          ? json(409, {
              type: 'about:blank',
              status: 409,
              title: 'Raum bereits gebucht',
              detail: 'Der Raum ist in diesem Zeitraum bereits gebucht.',
              code: 'ROOM_TAKEN',
              alternatives: {
                sameRoom: [{ start: at(10, 45).toISOString(), end: at(11, 45).toISOString() }],
                otherRooms: [],
                largerRooms: [],
              },
            })
          : store.handle(request),
    });
    renderSheet();
    const dialog = await openDialog();

    await actor.click(dialog.getByRole('button', { name: 'Buchen' }));
    const heading = await dialog.findByRole('heading', { name: 'Andere Möglichkeiten' });
    await waitFor(() => expect(heading).toHaveFocus());
    const sameRoom = within(dialog.getByRole('group', { name: 'Andere Zeit, gleicher Raum' }));
    expect(sameRoom.queryAllByRole('button')).toHaveLength(0);
    expect(announced()).toBe(
      'Buchen hat nicht geklappt: Zu dieser Zeit ist der Raum inzwischen gebucht. Unter „Andere Möglichkeiten“ führt ein Link zur Raumsuche.',
    );
  });

  it('zeigt bei 409 LIMIT_REACHED die anderen Zeiten des Servers neben dem Hinweis', async () => {
    const actor = user();
    // Lena hat von 11:00 bis 12:00 eine zweite Buchung, die Seite weiß es noch nicht
    renderSheet();
    const dialog = await openDialog();
    store.bookings.push(
      fakeBooking({ id: 930, roomId: 12, userId: users.USER.id, start: at(11), end: at(12) }),
    );

    await actor.click(dialog.getByRole('button', { name: 'Buchen' }));
    const heading = await dialog.findByRole('heading', { name: 'Andere Möglichkeiten' });
    await waitFor(() => expect(heading).toHaveFocus());
    expect(
      await dialog.findByRole('link', { name: 'Meine Buchungen ansehen' }),
    ).toBeInTheDocument();
    const sameRoom = within(dialog.getByRole('group', { name: 'Andere Zeit, gleicher Raum' }));
    // Bis 11:27 greift das Limit (503 eingecheckt, dazu 930 ab 11:00): erst ab 11:30, dann die
    // nächsten ohne Überschneidung (12:15 bis 14:00 hält die eigene Buchung 501 den Raum)
    expect(sameRoom.getAllByRole('button').map((button) => button.textContent)).toEqual([
      '11:30 bis 12:30, Übernehmen',
      '14:00 bis 15:00, Übernehmen',
      '17:00 bis 18:00, Übernehmen',
    ]);
    expect(announced()).toBe(
      'Buchen hat nicht geklappt: Zu dieser Zeit hast du schon 2 Buchungen. Mehr als 2 gleichzeitig gehen nicht. Unter „Andere Möglichkeiten“ stehen freie Zeiten.',
    );
    // Die Vorschläge standen in der 409: keine zweite Anfrage dafür
    expect(alternativeCalls()).toHaveLength(0);
  });

  it('fällt nach dem Zeitlimit auf selbst gerechnete Zeiten zurück, wenn der Server hängt', async () => {
    // AbortSignal.timeout mit der Uhr des Tests (jsdom zählte sonst echte 20 s)
    const timeout = vi.spyOn(AbortSignal, 'timeout').mockImplementation((ms) => {
      const controller = new AbortController();
      setTimeout(() => controller.abort(new DOMException('Zeitlimit', 'TimeoutError')), ms);
      return controller.signal;
    });
    try {
      // Der Server antwortet auf die Vorschau nie, bricht aber wie der Browser beim Signal ab
      fetchMock = installFakeApi({
        bookings: (request) =>
          request.url.pathname.endsWith('/bookings/alternatives')
            ? new Promise<Response>((_resolve, reject) => {
                const signal = request.init?.signal;
                signal?.addEventListener('abort', () => reject(signal.reason));
              })
            : store.handle(request),
      });
      renderSheet();
      const dialog = await openDialog();
      fireEvent.change(dialog.getByLabelText('Beginn'), { target: { value: '13:00' } });
      const region = dialog.getByRole('region', { name: 'Andere Möglichkeiten' });
      await waitFor(() => expect(alternativeCalls()).toHaveLength(1));
      expect(region).toHaveAttribute('aria-busy', 'true');

      await act(() => vi.advanceTimersByTimeAsync(API_TIMEOUT_MS));
      expect(
        await within(region).findByText(
          /Vorschläge für andere Räume lassen sich gerade nicht laden\./,
        ),
      ).toBeInTheDocument();
      expect(region).not.toHaveAttribute('aria-busy');
      expect(
        within(within(region).getByRole('group', { name: 'Andere Zeit, gleicher Raum' }))
          .getAllByRole('button')
          .map((button) => button.textContent),
      ).toEqual([
        '11:00 bis 12:00, Übernehmen',
        '12:00 bis 13:00, Übernehmen',
        '14:00 bis 15:00, Übernehmen',
      ]);
    } finally {
      timeout.mockRestore();
    }
  });

  it('führt nach dem Wechsel mit „Zurück zu …“ in den vorigen Raum zur selben Zeit zurück', async () => {
    const actor = user();
    // Jemand bucht I-1.04 von 17:00 bis 18:00, die Belegung der Seite weiß es noch nicht
    store.bookings.push(
      fakeBooking({ id: 900, roomId: 11, userId: users.ADMIN.id, start: at(17), end: at(18) }),
    );
    renderSheet();
    const dialog = await openDialog();
    fireEvent.change(dialog.getByLabelText('Beginn'), { target: { value: '17:00' } });
    await actor.click(dialog.getByRole('button', { name: 'Buchen' }));
    await actor.click(
      await within(await dialog.findByRole('group', { name: 'Größerer Raum' })).findByRole(
        'button',
        { name: /^I-2\.01 Konferenz, 20 Plätze/ },
      ),
    );
    await waitFor(() => expect(dialog.getByRole('button', { name: 'Buchen' })).toHaveFocus());

    await actor.click(dialog.getByRole('button', { name: 'Zurück zu I-1.04' }));
    // Wieder I-1.04 zur Zeit des Wechsels; dass der Server sie ablehnte, gilt weiter
    const heading = await dialog.findByRole('heading', { name: 'Andere Möglichkeiten' });
    await waitFor(() => expect(heading).toHaveFocus());
    expect(dialog.getAllByText('I-1.04 Meeting')).toHaveLength(1);
    expect(dialog.queryByText('I-2.01 Konferenz')).not.toBeInTheDocument();
    expect(dialog.getByLabelText('Beginn')).toHaveValue('17:00');
    expect(dialog.getByLabelText('Ende')).toHaveValue('18:00');
    expect(dialog.getByText('Zu dieser Zeit ist der Raum inzwischen gebucht.')).toBeInTheDocument();
    expect(dialog.queryByRole('button', { name: /^Zurück zu/ })).not.toBeInTheDocument();
    expect(
      await within(dialog.getByRole('group', { name: 'Größerer Raum' })).findByRole('button', {
        name: /^I-2\.01 Konferenz, 20 Plätze/,
      }),
    ).toBeInTheDocument();
    const spoken = screen
      .getAllByRole('status')
      .map((region) => region.textContent?.trim() ?? '')
      .filter(Boolean);
    expect(spoken).toEqual([
      'Zurück zu I-1.04 Meeting. Zu dieser Zeit ist der Raum inzwischen gebucht. Darunter stehen andere Möglichkeiten.',
    ]);
  });

  it('beginnt einen neuen Entwurf von außen wieder bei seinem Raum, nicht beim gewechselten', async () => {
    const actor = user();
    store.bookings.push(
      fakeBooking({ id: 900, roomId: 11, userId: users.ADMIN.id, start: at(17), end: at(18) }),
    );
    const { rerender } = renderSheet();
    const dialog = await openDialog();
    fireEvent.change(dialog.getByLabelText('Beginn'), { target: { value: '17:00' } });
    await actor.click(dialog.getByRole('button', { name: 'Buchen' }));
    await actor.click(
      await within(await dialog.findByRole('group', { name: 'Größerer Raum' })).findByRole(
        'button',
        { name: /^I-2\.01 Konferenz, 20 Plätze/ },
      ),
    );
    await waitFor(() => expect(dialog.getByText('I-2.01 Konferenz')).toBeInTheDocument());

    // Abbrechen, dann „Jetzt buchen“ von einer anderen Stelle: wieder I-1.04, gebucht wird dort
    rerender(null);
    rerender({ ...meeting, start: at(11), end: at(12) });
    const again = await openDialog();
    expect(again.getByText('I-1.04 Meeting')).toBeInTheDocument();
    expect(again.queryByText('I-2.01 Konferenz')).not.toBeInTheDocument();
    expect(again.queryByRole('button', { name: /^Zurück zu/ })).not.toBeInTheDocument();
    await actor.click(again.getByRole('button', { name: 'Buchen' }));
    await screen.findByRole('dialog', { name: 'Buchung bestätigt' });
    expect(JSON.parse(String(bookingPosts().at(-1)?.[1]?.body))).toMatchObject({ roomId: 11 });
  });

  it('fragt nach einem anderen Standort neu und zeigt dessen Vorschläge', async () => {
    const actor = user();
    // Je Standort eine andere Antwort, damit sich zeigt, welche der Dialog anzeigt
    const room = (roomName: string, roomId: number) => ({
      roomId,
      roomName,
      buildingName: 'MCI I',
      seats: 20,
      walkMinutes: 6,
      missingTags: [],
      start: at(13).toISOString(),
      end: at(14).toISOString(),
    });
    fetchMock = installFakeApi({
      bookings: (request) => {
        if (!request.url.pathname.endsWith('/bookings/alternatives')) return store.handle(request);
        const remote = request.headers.get('X-Simulated-Location') === 'remote';
        return json(200, {
          sameRoom: [],
          otherRooms: [],
          largerRooms: [remote ? room('I-2.02 Fern', 15) : room('I-2.01 Konferenz', 12)],
        });
      },
    });
    renderSheet();
    const dialog = await openDialog();
    fireEvent.change(dialog.getByLabelText('Beginn'), { target: { value: '13:00' } });
    const larger = () => within(dialog.getByRole('group', { name: 'Größerer Raum' }));
    expect(await larger().findByRole('button', { name: /^I-2\.01 Konferenz/ })).toBeInTheDocument();
    expect(alternativeCalls()).toHaveLength(1);
    expect(locationOf(alternativeCalls()[0])).toBe('building:1');

    await chooseLocation(actor, dialog, 'Nicht im MCI-Netz');
    // 13:00 bleibt (selbst gewählt); nicht im MCI-Netz ist 13:00 erst ab 11:42 plus 60 Minuten
    // erreichbar, also weiter gültig
    await waitFor(() => expect(alternativeCalls()).toHaveLength(2));
    expect(locationOf(alternativeCalls()[1])).toBe('remote');
    expect(await larger().findByRole('button', { name: /^I-2\.02 Fern/ })).toBeInTheDocument();
    expect(larger().queryByRole('button', { name: /^I-2\.01 Konferenz/ })).not.toBeInTheDocument();
  });

  it('lässt eine Zeit des Servers weg, an der die Person schon das Limit hat', async () => {
    // Lena ist bis 11:27 eingecheckt (503) und hat dazu 11:00 bis 12:00 im I-2.01
    store.bookings.push(
      fakeBooking({ id: 901, roomId: 12, userId: users.USER.id, start: at(11), end: at(12) }),
    );
    const answer = {
      sameRoom: [
        { start: at(11).toISOString(), end: at(12).toISOString() },
        { start: at(12).toISOString(), end: at(13).toISOString() },
      ],
      otherRooms: [],
      largerRooms: [],
    };
    fetchMock = installFakeApi({
      bookings: (request) =>
        request.url.pathname.endsWith('/bookings/alternatives')
          ? json(200, answer)
          : store.handle(request),
    });
    renderSheet();
    const dialog = await openDialog();
    fireEvent.change(dialog.getByLabelText('Beginn'), { target: { value: '13:00' } });

    const region = dialog.getByRole('region', { name: 'Andere Möglichkeiten' });
    await waitFor(() => expect(region).not.toHaveAttribute('aria-busy'));
    expect(
      within(within(region).getByRole('group', { name: 'Andere Zeit, gleicher Raum' }))
        .getAllByRole('button')
        .map((button) => button.textContent),
    ).toEqual(['12:00 bis 13:00, Übernehmen']);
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
              errors: {
                start: 'Im Netz von MCI I frühestens ab 11:15 buchbar (4 Minuten Gehzeit).',
              },
            })
          : store.handle(request),
    });
    renderSheet();
    const dialog = await openDialog();

    await actor.click(dialog.getByRole('button', { name: 'Buchen' }));
    const start = dialog.getByLabelText('Beginn');
    await waitFor(() => expect(start).toHaveFocus());
    expect(start).toHaveAccessibleDescription(
      'Frei bis 13:00, danach deine Buchung. Im Netz von MCI I frühestens ab 11:15 buchbar (4 Minuten Gehzeit).',
    );
    expect(announced()).toBe(
      'Buchen hat nicht geklappt. Beginn: Im Netz von MCI I frühestens ab 11:15 buchbar (4 Minuten Gehzeit).',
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
    expect(changeLocation(dialog)).toHaveAccessibleDescription(
      'Im MCI-Netz von MCI I Im Netz von MCI I reicht die Gehzeit als Vorlauf (4 Min), außerhalb des MCI-Netzes gelten 60 Minuten. Frühester Beginn: 11:00. Im Betrieb erkennt das MCI-Intranet den Standort selbst.',
    );

    fireEvent.change(dialog.getByLabelText('Datum'), { target: { value: '2026-10-15' } });
    expect(changeLocation(dialog)).toHaveAccessibleDescription(
      'Im MCI-Netz von MCI I Im Netz von MCI I reicht die Gehzeit als Vorlauf (4 Min), außerhalb des MCI-Netzes gelten 60 Minuten. Im Betrieb erkennt das MCI-Intranet den Standort selbst.',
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

  // Lücke aus INT-27, geschlossen mit INT-29: Ein Vorschlag aus „Jetzt buchen“ rückt beim Wechsel
  // des Standorts auf den neuen frühesten Beginn nach, solange niemand den Beginn geändert hat
  it('rückt einen Vorschlag aus „Jetzt buchen“ beim Wechsel des Standorts nach', async () => {
    const actor = user();
    // „Jetzt buchen“ im Netz von MCI I um 10:42: ab 10:42 plus 4 Min Gehzeit und 1 Min Luft
    renderSheet({ ...meeting, spontaneous: true });
    const dialog = await openDialog();
    expect(dialog.getByLabelText('Beginn')).toHaveValue('11:00');

    // Nicht im MCI-Netz: 10:42 plus 61 Minuten, aufgerundet 11:45; eine Stunde, frei bis 13:00
    await chooseLocation(actor, dialog, 'Nicht im MCI-Netz');
    expect(dialog.getByLabelText('Beginn')).toHaveValue('11:45');
    expect(dialog.getByLabelText('Ende')).toHaveValue('12:45');
    expect(dialog.getByText('Deine Auswahl').parentElement).toHaveTextContent(
      'Deine Auswahl 11:45 bis 12:45 Frei',
    );
    expect(announced()).toBe(
      'Standort übernommen: Nicht im MCI-Netz. Der Vorschlag rückt auf 11:45 bis 12:45. 11:45 bis 12:45 frei.',
    );
    // Der Vorschlag ist weiter der früheste Beginn: die Beschreibung bleibt
    expect(screen.getByRole('dialog', { name: 'Raum buchen' })).toHaveAccessibleDescription(
      'Spontan, so früh wie möglich. Prüf die Zeit und bestätige mit „Buchen“.',
    );

    // Zurück ins Netz von MCI I: wieder ab 11:00
    await chooseLocation(actor, dialog, 'Im MCI-Netz von MCI I');
    expect(dialog.getByLabelText('Beginn')).toHaveValue('11:00');
    expect(dialog.getByLabelText('Ende')).toHaveValue('12:00');
  });

  it('rückt nicht nach, wenn jemand den Beginn selbst geändert hat; eine gewählte Dauer bleibt', async () => {
    const actor = user();
    renderSheet({ ...meeting, spontaneous: true });
    const dialog = await openDialog();

    // Nur die Dauer gewählt: der Beginn rückt, die 30 Minuten bleiben
    await actor.click(
      within(dialog.getByRole('group', { name: 'Dauer' })).getByRole('button', { name: '30 Min' }),
    );
    await chooseLocation(actor, dialog, 'Nicht im MCI-Netz');
    expect(dialog.getByLabelText('Beginn')).toHaveValue('11:45');
    expect(dialog.getByLabelText('Ende')).toHaveValue('12:15');

    // Den Beginn selbst gesetzt: er bleibt beim nächsten Wechsel stehen
    fireEvent.change(dialog.getByLabelText('Beginn'), { target: { value: '12:00' } });
    await chooseLocation(actor, dialog, 'Im MCI-Netz von MCI I');
    expect(dialog.getByLabelText('Beginn')).toHaveValue('12:00');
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

      // „Nicht im MCI-Netz“, ohne dass etwas gespeichert ist
      expect(dialog.getByText('Nicht im MCI-Netz')).toBeInTheDocument();
      expect(sessionStorage.getItem('mrb.network')).toBeNull();
      // 10:42 plus 60 Minuten ist 11:42, aufgerundet 11:45
      expect(changeLocation(dialog)).toHaveAccessibleDescription(
        'Nicht im MCI-Netz Außerhalb des MCI-Netzes gilt ein Vorlauf von 60 Minuten. Frühester Beginn: 11:45. Im Betrieb erkennt das MCI-Intranet den Standort selbst.',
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

      // Im Standort-Dialog steht „Nicht im MCI-Netz“ zuerst und ist vorgewählt
      await actor.click(changeLocation(dialog));
      const location = within(await screen.findByRole('dialog', { name: 'Standort' }));
      await location.findByRole('radio', { name: 'Im MCI-Netz von MCI IV' });
      expect(location.getAllByRole('radio').map((radio) => radio.getAttribute('value'))).toEqual([
        'none',
        '1',
        '4',
      ]);
      expect(location.getByRole('radio', { name: 'Nicht im MCI-Netz' })).toBeChecked();
      await actor.click(location.getByRole('button', { name: 'Abbrechen' }));
      await waitFor(() => expect(changeLocation(dialog)).toHaveFocus());

      // Erst die ausdrückliche Simulation „Im MCI-Netz von MCI I“ lässt die Gehzeit gelten
      await chooseLocation(actor, dialog, 'Im MCI-Netz von MCI I');
      expect(sessionStorage.getItem('mrb.network')).toBe('1');
      expect(changeLocation(dialog)).toHaveAccessibleDescription(
        /^Im MCI-Netz von MCI I Im Netz von MCI I reicht die Gehzeit/,
      );
      expect(start).not.toHaveAttribute('aria-invalid');
      expect(announced()).toBe('Standort übernommen: Im MCI-Netz von MCI I. 11:00 bis 12:00 frei.');
    });

    it('bucht ohne Gebäude: der Header sagt „remote“, im Body steht kein Standort', async () => {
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
      });
      expect(locationOf(posts[0])).toBe('remote');
    });

    it('sagt am Abend, dass der früheste Beginn erst nach dem Schluss läge', async () => {
      // 21:00 plus 60 Minuten und eine Minute Luft (wie im Zeitplan) ist 22:15, nach dem Schluss
      // um 22:00: heute geht ohne Simulation nichts mehr
      vi.setSystemTime(at(21, 0));
      const actor = user();
      renderSheet({ ...meeting, start: at(21, 15), end: at(21, 45) });
      const dialog = await openDialog();

      expect(changeLocation(dialog)).toHaveAccessibleDescription(
        'Nicht im MCI-Netz Außerhalb des MCI-Netzes gilt ein Vorlauf von 60 Minuten. Frühester Beginn wäre 22:15, der Raum ist heute aber nur bis 22:00 offen. Im Betrieb erkennt das MCI-Intranet den Standort selbst.',
      );
      expect(dialog.getByLabelText('Beginn')).toHaveAttribute('aria-invalid', 'true');

      // Im simulierten Netz des Gebäudes reicht die Gehzeit: 21:15 geht
      await chooseLocation(actor, dialog, 'Im MCI-Netz von MCI I');
      expect(changeLocation(dialog)).toHaveAccessibleDescription(
        'Im MCI-Netz von MCI I Im Netz von MCI I reicht die Gehzeit als Vorlauf (4 Min), außerhalb des MCI-Netzes gelten 60 Minuten. Frühester Beginn: 21:15. Im Betrieb erkennt das MCI-Intranet den Standort selbst.',
      );
      expect(dialog.getByLabelText('Beginn')).not.toHaveAttribute('aria-invalid');
    });

    it('nennt in der Minute vor einer Viertelstunde denselben frühesten Beginn wie der Zeitplan', async () => {
      // 10:59:30: jetzt plus 60 Minuten wäre 12:00 (aufgerundet), Zeitplan und „Jetzt buchen“
      // bieten mit einer Minute Luft erst 12:15 an; der Dialog sagt dasselbe
      vi.setSystemTime(new Date(at(10, 59).getTime() + 30_000));
      renderSheet({ ...meeting, start: at(11, 45), end: at(12, 45) });
      const dialog = await openDialog();

      expect(changeLocation(dialog)).toHaveAccessibleDescription(
        'Nicht im MCI-Netz Außerhalb des MCI-Netzes gilt ein Vorlauf von 60 Minuten. Frühester Beginn: 12:15. Im Betrieb erkennt das MCI-Intranet den Standort selbst.',
      );
      expect(dialog.getByLabelText('Beginn')).toHaveAccessibleDescription(
        /Außerhalb des MCI-Netzes sind Buchungen frühestens ab 12:15 möglich/,
      );
    });

    it('nennt vor der Öffnung keinen frühesten Beginn, der vor der Öffnung läge', async () => {
      // 05:30 plus 60 Minuten ist 06:45; der Raum öffnet erst um 07:00, da begrenzt nicht der Vorlauf
      vi.setSystemTime(at(5, 30));
      renderSheet();
      const dialog = await openDialog();

      await waitFor(() =>
        expect(changeLocation(dialog)).toHaveAccessibleDescription(
          'Nicht im MCI-Netz Außerhalb des MCI-Netzes gilt ein Vorlauf von 60 Minuten. Im Betrieb erkennt das MCI-Intranet den Standort selbst.',
        ),
      );
    });

    it('zählt ein gespeichertes Gebäude, das es nicht mehr gibt, als „nicht im MCI-Netz“', async () => {
      // Gebäude 9 wurde inzwischen deaktiviert und fehlt in `GET /buildings`
      saveNetworkChoice(9);
      renderSheet();
      const dialog = await openDialog();

      await waitFor(() => expect(dialog.getByText('Nicht im MCI-Netz')).toBeInTheDocument());
      expect(changeLocation(dialog)).toHaveAccessibleDescription(
        /^Nicht im MCI-Netz Außerhalb des MCI-Netzes gilt ein Vorlauf/,
      );
      // Auch der Header der Anfragen sagt dann „remote“, sobald die Gebäude geladen sind
      const calls = fetchMock.mock.calls;
      const lastBuildings = calls.map(([input]) => String(input)).lastIndexOf('/api/v1/buildings');
      expect(lastBuildings).toBeGreaterThanOrEqual(0);
      const later = calls.slice(lastBuildings + 1);
      expect(later.length).toBeGreaterThan(0);
      expect(later.every((call) => locationOf(call) === 'remote')).toBe(true);
    });
  });

  describe('Serie (INT-94)', () => {
    function auth(role: Role): AuthContextValue {
      const person = users[role];
      // Nach INT-14 verlangt `AuthContextValue` auch `updateSession`. Aus einem Spread meldet
      // TypeScript keine überzähligen Eigenschaften: So kompiliert die Hilfe vor und nach dem Merge
      const fromInt14 = { updateSession: () => {} };
      return {
        ...fromInt14,
        status: 'authenticated',
        user: person,
        sessionEnd: null,
        login: async () => person,
        logout: () => {},
        retry: () => {},
        hasRole: (...roles: Role[]) => roles.includes(role),
      };
    }

    /** Der Dialog mit angemeldeter Person: die Rolle entscheidet über „Wiederholen“. */
    function renderAs(role: Role, draft: BookingDraft = meeting) {
      const client = new QueryClient({
        defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
      });
      const onClose = vi.fn();
      render(
        <QueryClientProvider client={client}>
          <MemoryRouter>
            <AuthContext.Provider value={auth(role)}>
              <BookingSheet draft={draft} onClose={onClose} />
            </AuthContext.Provider>
          </MemoryRouter>
        </QueryClientProvider>,
      );
      return { client, onClose };
    }

    /** Ersatz mit Serien auf dem Stand von `store`; `create` fängt das Anlegen ab. */
    function installSeries(
      create?: (request: { url: URL; init?: RequestInit; headers: Headers }) => Promise<Response>,
    ) {
      const series = createFakeSeriesApi({ bookingApi: store });
      fetchMock = installFakeApi({
        bookings: store.handle,
        series: (request) =>
          create &&
          request.url.pathname.endsWith('/booking-series') &&
          request.init?.method === 'POST'
            ? create(request)
            : series.handle(request),
      });
    }

    /**
     * Wochen ab heute (Mittwoch, 14. Oktober) um 11:00: der dritte Termin (28. Oktober) ist für eine
     * andere Person gebucht, am vierten (4. November) hat Lena schon zwei Buchungen (Limit).
     */
    function occupy() {
      const day = (date: number, month = 10) => [
        viennaTime(2026, month, date, 11),
        viennaTime(2026, month, date, 12),
      ];
      const [takenStart, takenEnd] = day(28);
      const [limitStart, limitEnd] = day(4, 11);
      store.bookings.push(
        fakeBooking({
          id: 801,
          roomId: 11,
          userId: users.STUDENT.id,
          start: takenStart!,
          end: takenEnd!,
        }),
        fakeBooking({
          id: 802,
          roomId: 12,
          userId: users.USER.id,
          start: limitStart!,
          end: limitEnd!,
        }),
        fakeBooking({
          id: 803,
          roomId: 41,
          userId: users.USER.id,
          start: limitStart!,
          end: limitEnd!,
        }),
      );
    }

    /** „Jede Woche“ bis zum Enddatum; liefert die Terminliste, sobald der Server geantwortet hat. */
    async function weekly(actor: UserEvent, dialog: Dialog, until = '2026-11-04') {
      await actor.click(dialog.getByRole('button', { name: 'Jede Woche' }));
      fireEvent.change(dialog.getByLabelText('Bis'), { target: { value: until } });
      return dialog.findByRole('list', { name: 'Termine' });
    }

    function seriesPosts() {
      return fetchMock.mock.calls.filter(
        ([input, init]) =>
          String(input).endsWith('/booking-series') &&
          (init?.method ?? 'GET').toUpperCase() === 'POST',
      );
    }

    beforeEach(() => {
      installSeries();
    });

    it('Studierende sehen „Wiederholen“ nicht, Mitarbeitende und Admins schon (Kriterium 1)', async () => {
      tokenStore.set(`token-${users.STUDENT.id}`);
      renderAs('STUDENT');
      let dialog = await openDialog();
      expect(dialog.queryByRole('group', { name: 'Wiederholen' })).not.toBeInTheDocument();
      expect(dialog.queryByText('Wiederholen')).not.toBeInTheDocument();
      expect(dialog.queryByLabelText('Bis')).not.toBeInTheDocument();
      cleanup();

      for (const role of ['USER', 'ADMIN'] as const) {
        tokenStore.set(`token-${users[role].id}`);
        renderAs(role);
        dialog = await openDialog();
        const repeat = dialog.getByRole('group', { name: 'Wiederholen' });
        expect(
          within(repeat)
            .getAllByRole('button')
            .map((button) => [button.textContent, button.getAttribute('aria-pressed')]),
        ).toEqual([
          ['Einmal', 'true'],
          ['Jede Woche', 'false'],
          ['Alle 2 Wochen', 'false'],
        ]);
        // „Einmal“ ist die normale Buchung: kein „Bis“, die Hauptaktion heißt „Buchen“
        expect(dialog.queryByLabelText('Bis')).not.toBeInTheDocument();
        expect(dialog.getByRole('button', { name: 'Buchen' })).toBeInTheDocument();
        cleanup();
      }
    });

    it('füllt „Bis“ mit dem letzten möglichen Termin, rückt mit dem Datum mit und nennt die Zahl', async () => {
      const actor = user();
      renderAs('USER');
      const dialog = await openDialog();

      await actor.click(dialog.getByRole('button', { name: 'Jede Woche' }));
      const until = dialog.getByLabelText('Bis');
      expect(until).toHaveValue('2027-01-27');
      expect(until).toHaveAttribute('min', '2026-10-21');
      expect(until).toHaveAttribute('max', '2027-02-02');
      expect(until).toHaveAccessibleDescription(
        '16 Termine, mittwochs 11:00 bis 12:00. Höchstens 16 Wochen ab dem ersten Termin.',
      );
      expect(
        dialog.getByText(
          'Checkst du an zwei Terminen hintereinander nicht ein, storniert die App die übrigen Termine der Serie.',
        ),
      ).toBeInTheDocument();

      await actor.click(dialog.getByRole('button', { name: 'Alle 2 Wochen' }));
      expect(until).toHaveValue('2027-01-20');
      expect(until).toHaveAccessibleDescription(
        '8 Termine, jeden zweiten Mittwoch 11:00 bis 12:00. Höchstens 16 Wochen ab dem ersten Termin.',
      );

      // Ein anderer erster Tag: „Bis“ rückt mit, solange niemand es selbst geändert hat
      fireEvent.change(dialog.getByLabelText('Datum'), { target: { value: '2026-10-15' } });
      expect(dialog.getByLabelText('Bis')).toHaveValue('2027-01-21');
      fireEvent.change(dialog.getByLabelText('Bis'), { target: { value: '2026-11-12' } });
      fireEvent.change(dialog.getByLabelText('Datum'), { target: { value: '2026-10-16' } });
      expect(dialog.getByLabelText('Bis')).toHaveValue('2026-11-12');
      expect(dialog.getByLabelText('Bis')).toHaveAccessibleDescription(
        '2 Termine, jeden zweiten Freitag 11:00 bis 12:00. Höchstens 16 Wochen ab dem ersten Termin.',
      );
    });

    it('zeigt jeden Termin mit Zeichen und Wort, Grund und Vorschlag, und sagt die Zahlen an', async () => {
      occupy();
      const actor = user();
      renderAs('USER');
      const dialog = await openDialog();
      // Die Vorschau des einen Termins steht da, bis die Serie gewählt ist
      expect(dialog.getByText('Deine Auswahl')).toBeInTheDocument();

      const list = await weekly(actor, dialog);
      const items = within(list).getAllByRole('listitem');
      expect(items).toHaveLength(4);
      expect(items.map((item) => item.textContent)).toEqual([
        'Mi., 14. Okt. 11:00 bis 12:00Frei',
        'Mi., 21. Okt. 11:00 bis 12:00Frei',
        'Mi., 28. Okt. 11:00 bis 12:00BelegtDer Raum ist in diesem Zeitraum bereits gebucht.Stattdessen frei: 10:00 bis 11:00 hier',
        'Mi., 4. Nov. 11:00 bis 12:00Nicht möglichIn diesem Zeitraum sind höchstens 2 Buchungen gleichzeitig möglich.Stattdessen frei: 10:00 bis 11:00 hier',
      ]);
      // Zeichen und Wort (WCAG 1.4.1): Ring, gefüllt, Verbotszeichen; die Zeichen sind für
      // Screenreader ausgeblendet, das Wort trägt die Bedeutung
      expect(items[0]!.querySelector('svg[data-glyph="ring"]')).toHaveAttribute(
        'aria-hidden',
        'true',
      );
      expect(items[2]!.querySelector('svg[data-glyph="full"]')).not.toBeNull();
      expect(items[3]!.querySelector('svg.lucide-ban')).toHaveAttribute('aria-hidden', 'true');
      expect(dialog.getByRole('heading', { level: 3, name: 'Termine' })).toBeInTheDocument();
      expect(dialog.getByText('4 Termine: 2 frei, 1 belegt, 1 nicht möglich.')).toBeInTheDocument();
      // Statt der Vorschau des einen Termins und „Andere Möglichkeiten“
      expect(dialog.queryByText('Deine Auswahl')).not.toBeInTheDocument();
      expect(
        dialog.queryByRole('region', { name: 'Andere Möglichkeiten' }),
      ).not.toBeInTheDocument();
      await waitFor(() =>
        expect(announced()).toBe(
          'Vorschau der Serie: 4 Termine, 2 frei, 1 belegt, 1 nicht möglich.',
        ),
      );
      expect(dialog.getByRole('button', { name: '2 Termine buchen' })).toBeInTheDocument();
      // Die Vorschau ging mit dem Standort im Header an den Server, entprellt einmal
      const previews = fetchMock.mock.calls.filter(([input]) =>
        String(input).endsWith('/booking-series/preview'),
      );
      expect(previews).toHaveLength(1);
      expect(locationOf(previews[0])).toBe('building:1');
    });

    it('prüft „Bis“ schon im Dialog mit dem Satz des Servers und sendet dann nicht', async () => {
      const actor = user();
      renderAs('USER');
      const dialog = await openDialog();
      await actor.click(dialog.getByRole('button', { name: 'Jede Woche' }));
      fireEvent.change(dialog.getByLabelText('Bis'), { target: { value: '2027-02-03' } });

      const message =
        'Eine Serie läuft höchstens 16 Wochen ab dem ersten Termin, also bis spätestens Dienstag, 2. Februar 2027.';
      expect(dialog.getByLabelText('Bis')).toHaveAccessibleDescription(
        `Höchstens 16 Wochen ab dem ersten Termin. ${message}`,
      );
      expect(dialog.queryByRole('heading', { name: 'Termine' })).not.toBeInTheDocument();
      await actor.click(dialog.getByRole('button', { name: 'Termine buchen' }));
      await waitFor(() => expect(dialog.getByLabelText('Bis')).toHaveFocus());
      expect(announced()).toBe(`Bis: ${message}`);
      expect(seriesPosts()).toHaveLength(0);

      // Bis vor dem zweiten Termin: nur ein Termin
      fireEvent.change(dialog.getByLabelText('Bis'), { target: { value: '2026-10-20' } });
      expect(dialog.getByLabelText('Bis')).toHaveAccessibleDescription(
        'Höchstens 16 Wochen ab dem ersten Termin. Bis zu diesem Enddatum gibt es nur einen Termin. Eine Serie hat mindestens zwei.',
      );
    });

    it('bucht die freien Termine und nennt gebuchte und übersprungene (Live-Region, Fokus)', async () => {
      occupy();
      const actor = user();
      const { client, onClose } = renderAs('USER');
      const refresh = vi.spyOn(client, 'invalidateQueries');
      const dialog = await openDialog();
      await weekly(actor, dialog);

      await actor.click(await dialog.findByRole('button', { name: '2 Termine buchen' }));
      const done = within(await screen.findByRole('dialog', { name: 'Serie gebucht' }));

      expect(seriesPosts()).toHaveLength(1);
      expect(JSON.parse(String(seriesPosts()[0]?.[1]?.body))).toEqual({
        roomId: 11,
        start: at(11).toISOString(),
        end: at(12).toISOString(),
        rhythm: 'WEEKLY',
        until: '2026-11-04',
      });
      expect(locationOf(seriesPosts()[0])).toBe('building:1');
      expect(done.getByText('2 Termine gebucht')).toBeInTheDocument();
      expect(
        done.getByText('mittwochs 11:00 bis 12:00, vom Mi., 14. Okt. bis Mi., 21. Okt.'),
      ).toBeInTheDocument();
      const skipped = within(done.getByRole('region', { name: 'Nicht gebucht' }));
      expect(skipped.getAllByRole('listitem').map((item) => item.textContent)).toEqual([
        'Mi., 28. Okt.: Der Raum ist in diesem Zeitraum bereits gebucht.',
        'Mi., 4. Nov.: In diesem Zeitraum sind höchstens 2 Buchungen gleichzeitig möglich.',
      ]);
      expect(
        done.getByText('Den Zutritt für jeden Termin siehst du unter „Meine Buchungen“.'),
      ).toBeInTheDocument();
      expect(
        done.getByText(/Checkst du an zwei Terminen hintereinander nicht ein/),
      ).toBeInTheDocument();
      await waitFor(() => expect(done.getByRole('button', { name: 'Fertig' })).toHaveFocus());
      expect(announced()).toBe(
        'Serie gebucht: 2 Termine in I-1.04 Meeting, mittwochs 11:00 bis 12:00. Nicht gebucht: 2 Termine, Mi., 28. Okt. und Mi., 4. Nov.',
      );
      expect(done.getByRole('link', { name: 'Zu meinen Buchungen' })).toHaveAttribute(
        'href',
        '/buchungen?ansicht=kommend',
      );
      // Termine sind normale Buchungen mit `seriesId`; alle Buchungsansichten laden neu
      expect(store.bookings.filter((booking) => booking.seriesId !== undefined)).toHaveLength(2);
      const keys = refresh.mock.calls.map(([filters]) => JSON.stringify(filters?.queryKey));
      expect(keys).toContain('["bookings"]');

      await actor.click(done.getByRole('button', { name: 'Fertig' }));
      expect(onClose).toHaveBeenCalled();
    });

    it('lässt einen zu frühen ersten Termin in der Liste stehen statt am Feld (Vorlauf)', async () => {
      // Nicht im MCI-Netz: 60 Minuten Vorlauf, 11:00 ist um 10:42 zu früh
      clearNetworkChoice();
      saveNetworkChoice('none');
      const actor = user();
      renderAs('USER');
      const dialog = await openDialog();
      // Ohne Serie steht der Vorlauf am Feld
      expect(dialog.getByLabelText('Beginn')).toHaveAccessibleDescription(
        /frühestens ab 11:45 möglich/,
      );

      const list = await weekly(actor, dialog);
      expect(within(list).getAllByRole('listitem')[0]).toHaveTextContent(
        'Nicht möglichNicht im MCI-Netz frühestens ab 11:45 buchbar (60 Minuten Vorlauf).',
      );
      expect(dialog.getByLabelText('Beginn')).not.toHaveAccessibleDescription(/frühestens/);
      expect(dialog.getByRole('button', { name: '3 Termine buchen' })).toBeInTheDocument();
    });

    it('prüft nach einem anderen Standort neu und sagt Standort und neue Zahlen an', async () => {
      // Die Vorschau ohne MCI-Netz antwortet langsam, die im Netz von MCI I sofort
      const series = createFakeSeriesApi({ bookingApi: store });
      fetchMock = installFakeApi({
        bookings: store.handle,
        series: (request) =>
          request.headers.get('X-Simulated-Location') === 'remote'
            ? new Promise((resolve) =>
                setTimeout(() => resolve(series.handle(request) as Response), 1500),
              )
            : series.handle(request),
      });
      const actor = user();
      renderAs('USER');
      const dialog = await openDialog();
      await weekly(actor, dialog);
      await waitFor(() => expect(announced()).toBe('Vorschau der Serie: 4 Termine, alle frei.'));

      // Noch kein Ergebnis beim Schließen: erst der Standort, dann löst das Ergebnis ab. 11:00 ist
      // um 10:42 mit 60 Minuten Vorlauf zu früh, der erste Termin ist nicht möglich
      await chooseLocation(actor, dialog, 'Nicht im MCI-Netz');
      expect(announced()).toBe(
        'Standort übernommen: Nicht im MCI-Netz. Die Termine werden neu geprüft.',
      );
      await waitFor(
        () => expect(announced()).toBe('Vorschau der Serie: 4 Termine, 3 frei, 1 nicht möglich.'),
        { timeout: 4000 },
      );
      const previews = fetchMock.mock.calls.filter(([input]) =>
        String(input).endsWith('/booking-series/preview'),
      );
      expect(locationOf(previews.at(-1))).toBe('remote');

      // Steht das Ergebnis beim Schließen schon da: ein Satz mit beidem
      await chooseLocation(actor, dialog, 'Im MCI-Netz von MCI I');
      await waitFor(() =>
        expect(announced()).toBe(
          'Standort übernommen: Im MCI-Netz von MCI I. Vorschau der Serie: 4 Termine, alle frei.',
        ),
      );
    });

    it('zeigt einen Fehler des Servers zu „Bis“ am Feld und setzt den Fokus dorthin', async () => {
      const message = 'Das Enddatum liegt vor dem ersten Termin.';
      installSeries(async () =>
        json(400, {
          title: 'Ungültige Eingabe',
          detail: 'Die Eingaben sind ungültig.',
          errors: { until: message },
        }),
      );
      const actor = user();
      renderAs('USER');
      const dialog = await openDialog();
      await weekly(actor, dialog);

      await actor.click(await dialog.findByRole('button', { name: '4 Termine buchen' }));
      await waitFor(() => expect(dialog.getByLabelText('Bis')).toHaveFocus());
      // Nur der Satz des Servers, ohne den eigenen Hinweis („4 Termine …“ widerspräche ihm)
      expect(dialog.getByLabelText('Bis')).toHaveAccessibleDescription(message);
      expect(announced()).toBe(`Buchen hat nicht geklappt. Bis: ${message}`);
    });

    it('übernimmt nach 409 die Termine des Servers, sagt es und setzt den Fokus auf „Termine“', async () => {
      const actor = user();
      renderAs('USER');
      const dialog = await openDialog();
      await weekly(actor, dialog);
      expect(await dialog.findByRole('button', { name: '4 Termine buchen' })).toBeInTheDocument();

      // Zwischen Vorschau und Anlegen bucht jemand jeden Termin
      for (const [index, date] of [
        [14, 10],
        [21, 10],
        [28, 10],
        [4, 11],
      ].entries()) {
        store.bookings.push(
          fakeBooking({
            id: 820 + index,
            roomId: 11,
            userId: users.STUDENT.id,
            start: viennaTime(2026, date[1]!, date[0]!, 11),
            end: viennaTime(2026, date[1]!, date[0]!, 12),
          }),
        );
      }
      await actor.click(dialog.getByRole('button', { name: '4 Termine buchen' }));

      const heading = dialog.getByRole('heading', { level: 3, name: 'Termine' });
      await waitFor(() => expect(heading).toHaveFocus());
      expect(announced()).toBe('Buchen hat nicht geklappt: Kein Termin der Serie ist mehr frei.');
      expect(await dialog.findByText('4 Termine: 4 belegt.')).toBeInTheDocument();
      // Auch sichtbar, nicht nur in der Live-Region (Regel des Sheets: Fehler nach dem Absenden
      // zusätzlich als `Notice` oder am Feld)
      expect(
        dialog.getByText('Buchen hat nicht geklappt. Kein Termin der Serie ist mehr frei.'),
      ).toBeInTheDocument();
      // Ohne freien Termin heißt die Hauptaktion „Termine buchen“, nicht „0 Termine buchen“
      expect(dialog.getByRole('button', { name: 'Termine buchen' })).toBeInTheDocument();
      expect(screen.queryByRole('dialog', { name: 'Serie gebucht' })).not.toBeInTheDocument();
      expect(store.series).toHaveLength(0);

      // Mit keinem freien Termin sendet ein weiterer Klick nichts
      await actor.click(dialog.getByRole('button', { name: 'Termine buchen' }));
      expect(announced()).toBe(
        'Kein Termin ist frei. Wähle eine andere Zeit oder einen anderen Raum.',
      );
      expect(seriesPosts()).toHaveLength(1);
    });

    it('sagt ohne Antwort, dass offen ist, ob die Serie angelegt ist, und sieht nicht selbst nach', async () => {
      installSeries(() => networkError());
      const actor = user();
      renderAs('USER');
      const dialog = await openDialog();
      await weekly(actor, dialog);

      await actor.click(await dialog.findByRole('button', { name: '4 Termine buchen' }));
      const text =
        'Ob die Serie angelegt ist, ist offen. Sieh unter „Meine Buchungen“ nach, bevor du es noch einmal versuchst.';
      await waitFor(() => expect(announced()).toBe(text));
      expect(dialog.getByRole('link', { name: 'Meine Buchungen' })).toHaveAttribute(
        'href',
        '/buchungen?ansicht=kommend',
      );
      expect(seriesPosts()).toHaveLength(1);
      expect(screen.queryByRole('dialog', { name: 'Serie gebucht' })).not.toBeInTheDocument();
    });

    it('nennt eine Ablehnung des Servers (403) mit seinem Satz', async () => {
      installSeries(async () =>
        json(403, {
          title: 'Forbidden',
          status: 403,
          detail: 'Serienbuchungen sind für Studierende nicht möglich.',
        }),
      );
      const actor = user();
      renderAs('USER');
      const dialog = await openDialog();
      await weekly(actor, dialog);

      await actor.click(await dialog.findByRole('button', { name: '4 Termine buchen' }));
      const text = 'Buchen hat nicht geklappt. Serienbuchungen sind für Studierende nicht möglich.';
      await waitFor(() => expect(announced()).toBe(text));
      expect(dialog.getByText(text, { selector: 'span' })).toBeInTheDocument();
    });

    it('schickt bei Doppelklick nur eine Serie', async () => {
      const series = createFakeSeriesApi({ bookingApi: store });
      installSeries(
        (request) =>
          new Promise((resolve) =>
            setTimeout(() => resolve(series.handle(request) as Response), 500),
          ),
      );
      const actor = user();
      renderAs('USER');
      const dialog = await openDialog();
      await weekly(actor, dialog);

      const book = await dialog.findByRole('button', { name: '4 Termine buchen' });
      fireEvent.click(book);
      fireEvent.click(book);
      expect(await screen.findByRole('dialog', { name: 'Serie gebucht' })).toBeInTheDocument();
      expect(seriesPosts()).toHaveLength(1);
    });

    /** Wie `installSeries`, aber `preview` beantwortet die Vorschau (sonst der Ersatz). */
    function installPreview(
      preview: (
        request: { url: URL; init?: RequestInit; headers: Headers },
        real: () => Response | undefined | Promise<Response | undefined>,
      ) => Response | undefined | Promise<Response | undefined>,
    ) {
      const series = createFakeSeriesApi({ bookingApi: store });
      fetchMock = installFakeApi({
        bookings: store.handle,
        series: (request) =>
          request.url.pathname.endsWith('/booking-series/preview')
            ? preview(request, () => series.handle(request))
            : series.handle(request),
      });
    }

    function previewCalls() {
      return fetchMock.mock.calls.filter(([input]) =>
        String(input).endsWith('/booking-series/preview'),
      );
    }

    /** „Jede Woche“ bis zum Enddatum, ohne auf die Liste zu warten. */
    async function weeklyUntil(actor: UserEvent, dialog: Dialog, until = '2026-11-04') {
      await actor.click(dialog.getByRole('button', { name: 'Jede Woche' }));
      fireEvent.change(dialog.getByLabelText('Bis'), { target: { value: until } });
    }

    const PREVIEW_ERROR =
      'Die Termine lassen sich gerade nicht prüfen. Der Server hat einen Fehler gemeldet. Versuch es gleich noch einmal.';

    it('nach einem Fehler der Liste: kein Abruf im Takt, Fehler einmal höflich, „Erneut prüfen“ setzt den Fokus auf „Termine“', async () => {
      let fail = true;
      installPreview((_request, real) => (fail ? json(503, { status: 503 }) : real()));
      const actor = user();
      renderAs('USER');
      const dialog = await openDialog();
      await weeklyUntil(actor, dialog);

      const retry = await dialog.findByRole('button', { name: 'Erneut prüfen' });
      // Eine Live-Region für alles (Regel des Sheets), keine Warnung mit `role="alert"`
      expect(dialog.queryByRole('alert')).not.toBeInTheDocument();
      await waitFor(() => expect(announced()).toBe(PREVIEW_ERROR));
      const calls = previewCalls().length;

      // 15 s ohne Eingabe: kein neuer Abruf, der Hinweis bleibt und behält den Fokus
      retry.focus();
      await act(() => vi.advanceTimersByTimeAsync(15_500));
      expect(previewCalls()).toHaveLength(calls);
      expect(dialog.getByRole('button', { name: 'Erneut prüfen' })).toHaveFocus();

      // Scheitert auch der neue Versuch, steht der Fokus auf „Termine“, Tab führt zu „Erneut prüfen“
      const heading = dialog.getByRole('heading', { level: 3, name: 'Termine' });
      await actor.keyboard('{Enter}');
      await waitFor(() => expect(heading).toHaveFocus());
      await actor.tab();
      expect(await dialog.findByRole('button', { name: 'Erneut prüfen' })).toHaveFocus();
      expect(previewCalls()).toHaveLength(calls + 1);

      // Klappt er, bleibt der Fokus auf „Termine“, und die Liste wird angesagt
      fail = false;
      await actor.keyboard('{Enter}');
      expect(await dialog.findByRole('list', { name: 'Termine' })).toBeInTheDocument();
      expect(heading).toHaveFocus();
      await waitFor(() => expect(announced()).toMatch(/^Vorschau der Serie: 4 Termine/));
    });

    it('„Termine buchen“ nach einem Fehler der Liste sagt, wie es weitergeht, nicht „werden noch geprüft“', async () => {
      installPreview(() => json(503, { status: 503 }));
      const actor = user();
      renderAs('USER');
      const dialog = await openDialog();
      await weeklyUntil(actor, dialog);
      await dialog.findByRole('button', { name: 'Erneut prüfen' });

      await actor.click(dialog.getByRole('button', { name: 'Termine buchen' }));
      expect(announced()).toBe(
        'Die Termine lassen sich gerade nicht prüfen. Mit „Erneut prüfen“ versuchst du es noch einmal.',
      );
      await waitFor(() =>
        expect(dialog.getByRole('heading', { level: 3, name: 'Termine' })).toHaveFocus(),
      );
      expect(seriesPosts()).toHaveLength(0);
    });

    it('sagt nach „Die Termine werden noch geprüft.“ das Ergebnis der Liste an, auch einen Fehler', async () => {
      // Bis 21. Oktober scheitert die Liste, sonst antwortet der Ersatz
      installPreview((request, real) =>
        String(request.init?.body).includes('"until":"2026-10-21"')
          ? json(503, { status: 503 })
          : real(),
      );
      const actor = user();
      renderAs('USER');
      const dialog = await openDialog();
      await weekly(actor, dialog);

      // Neues Enddatum und sofort Enter, noch in der Entprellung (300 ms)
      fireEvent.change(dialog.getByLabelText('Bis'), { target: { value: '2026-10-28' } });
      await actor.click(dialog.getByRole('button', { name: 'Termine buchen' }));
      expect(announced()).toBe('Die Termine werden noch geprüft.');
      await waitFor(() => expect(announced()).toMatch(/^Vorschau der Serie: 3 Termine/));

      fireEvent.change(dialog.getByLabelText('Bis'), { target: { value: '2026-10-21' } });
      await actor.click(dialog.getByRole('button', { name: 'Termine buchen' }));
      expect(announced()).toBe('Die Termine werden noch geprüft.');
      await waitFor(() => expect(announced()).toBe(PREVIEW_ERROR));
      expect(seriesPosts()).toHaveLength(0);
    });

    it('zeigt eine 400 der Liste mit Feld am Feld statt „lassen sich nicht prüfen“, auch beim Buchen', async () => {
      let errors: Record<string, string> = {
        start: 'Der erste Termin liegt in der Vergangenheit.',
      };
      installPreview(() =>
        json(400, { title: 'Ungültige Eingabe', detail: 'Die Eingaben sind ungültig.', errors }),
      );
      const actor = user();
      renderAs('USER');
      const dialog = await openDialog();
      await weeklyUntil(actor, dialog);

      await waitFor(() =>
        expect(announced()).toBe('Beginn: Der erste Termin liegt in der Vergangenheit.'),
      );
      expect(dialog.getByLabelText('Beginn')).toHaveAccessibleDescription(
        /Der erste Termin liegt in der Vergangenheit\.$/,
      );
      expect(dialog.queryByRole('button', { name: 'Erneut prüfen' })).not.toBeInTheDocument();
      expect(dialog.queryByText(/lassen sich gerade nicht prüfen/)).not.toBeInTheDocument();

      await actor.click(dialog.getByRole('button', { name: 'Termine buchen' }));
      await waitFor(() => expect(dialog.getByLabelText('Beginn')).toHaveFocus());
      expect(seriesPosts()).toHaveLength(0);

      // Ein Fehler an `until` (etwa eine andere Grenze im Betrieb) steht an „Bis“
      errors = { until: 'Eine Serie läuft höchstens 8 Wochen ab dem ersten Termin.' };
      fireEvent.change(dialog.getByLabelText('Bis'), { target: { value: '2026-10-28' } });
      await waitFor(() =>
        expect(announced()).toBe('Bis: Eine Serie läuft höchstens 8 Wochen ab dem ersten Termin.'),
      );
      expect(dialog.getByLabelText('Bis')).toHaveAccessibleDescription(
        /Eine Serie läuft höchstens 8 Wochen ab dem ersten Termin\.$/,
      );
    });

    it('nennt bei einer anderen Grenze des Servers an „Bis“ nur dessen Satz, nicht „Höchstens 16 Wochen“', async () => {
      // Im Betrieb kann `BOOKING_SERIES_MAX_WEEKS` kleiner sein als die 16 Wochen der App
      const message =
        'Eine Serie läuft höchstens 12 Wochen ab dem ersten Termin, also bis spätestens Dienstag, 5. Jänner 2027.';
      installPreview((request, real) => {
        const { until } = JSON.parse(String(request.init?.body)) as { until: string };
        return until > '2027-01-05'
          ? json(400, {
              title: 'Ungültige Eingabe',
              detail: 'Die Eingaben sind ungültig.',
              errors: { until: message },
            })
          : real();
      });
      const actor = user();
      renderAs('USER');
      const dialog = await openDialog();
      // „Bis“ steht dann auf dem 27. Jänner, nach der Grenze des Servers
      await actor.click(dialog.getByRole('button', { name: 'Jede Woche' }));

      await waitFor(() => expect(announced()).toBe(`Bis: ${message}`));
      const until = dialog.getByLabelText('Bis');
      expect(until).toHaveAccessibleDescription(message);
      expect(dialog.queryByText(/Höchstens 16 Wochen/)).not.toBeInTheDocument();

      // Innerhalb der Grenze des Servers wieder der eigene Hinweis. Er nennt die 16 Wochen der App,
      // weil die API die Grenze nicht liefert: bekannte Grenze, docs/serienbuchungen.md 6.1 und
      // CLAUDE.md „Offene Fragen“ (INT-93/INT-94, Frage 9)
      fireEvent.change(until, { target: { value: '2027-01-05' } });
      await dialog.findByRole('list', { name: 'Termine' });
      expect(until).toHaveAccessibleDescription(
        '12 Termine, mittwochs 11:00 bis 12:00. Höchstens 16 Wochen ab dem ersten Termin.',
      );
    });

    it('trennt Raumcodes in „Stattdessen frei“ nie am Bindestrich', async () => {
      occupy();
      const room = (roomId: number, roomName: string, missingTags: string[] = []) => ({
        roomId,
        roomName,
        buildingName: 'MCI IV',
        seats: 10,
        walkMinutes: 4,
        missingTags,
        start: '2026-10-28T10:00:00Z',
        end: '2026-10-28T11:00:00Z',
      });
      installPreview(async (_request, real) => {
        const body = (await (await real())!.json()) as SeriesPreview;
        const taken = body.occurrences.find((occurrence) => occurrence.status === 'TAKEN')!;
        taken.alternatives = {
          sameRoom: [],
          otherRooms: [room(14, 'IV-1.06 Projektraum')],
          largerRooms: [room(15, 'IV-0.01 Altbau Salon', ['Whiteboard'])],
        };
        return json(200, body);
      });
      const actor = user();
      renderAs('USER');
      const dialog = await openDialog();
      const list = await weekly(actor, dialog);

      // Der belegte Termin (28. Oktober) steht vor dem am Limit
      const [offer] = await within(list).findAllByText(/^Stattdessen frei/);
      expect(offer!).toHaveTextContent(
        'Stattdessen frei: IV-1.06 Projektraum zur selben Zeit · IV-0.01 Altbau Salon (größer, ohne Whiteboard)',
      );
      // Der Code ist ein eigenes Element ohne Umbruch, der Name bricht wie Text
      for (const code of ['IV-1.06', 'IV-0.01']) {
        expect(within(offer!).getByText(code)).toHaveClass('whitespace-nowrap');
      }
    });

    it('ist mit der Tastatur erreichbar: Dauer, Wiederholen, Bis, dann der Standort', async () => {
      const actor = user();
      renderAs('USER');
      const dialog = await openDialog();
      dialog.getByRole('button', { name: '120 Min' }).focus();

      await actor.tab();
      expect(dialog.getByRole('button', { name: 'Einmal' })).toHaveFocus();
      await actor.tab();
      expect(dialog.getByRole('button', { name: 'Jede Woche' })).toHaveFocus();
      await actor.keyboard(' ');
      expect(dialog.getByRole('button', { name: 'Jede Woche' })).toHaveAttribute(
        'aria-pressed',
        'true',
      );
      await actor.tab();
      expect(dialog.getByRole('button', { name: 'Alle 2 Wochen' })).toHaveFocus();
      await actor.tab();
      expect(dialog.getByLabelText('Bis')).toHaveFocus();
      await actor.tab();
      expect(changeLocation(dialog)).toHaveFocus();
      // Die Liste ist Text in Lesereihenfolge, ohne eigenen Tab-Stopp
      const list = await dialog.findByRole('list', { name: 'Termine' });
      expect(list.querySelectorAll('button, a, input, [tabindex]')).toHaveLength(0);
    });
  });
});
