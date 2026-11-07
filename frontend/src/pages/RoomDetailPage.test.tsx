import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  MemoryRouter,
  Route,
  Routes,
  useLocation,
  useNavigate,
  type InitialEntry,
} from 'react-router-dom';
import type { Role } from '@/auth/types';
import { AuthContext, type AuthContextValue } from '@/auth/useAuth';
import { clearNetworkChoice, saveNetworkChoice } from '@/booking/network';
import { RoomDetailPage } from '@/pages/RoomDetailPage';
import { RoomsPage } from '@/pages/RoomsPage';
import {
  installFakeApi,
  json,
  rooms,
  roomTimeline,
  users,
  type FakeApiOverrides,
} from '@/test/fakeApi';
import { viennaTime } from '@/lib/zone';
import { wholeText } from '@/test/text';

/** Wo der Router gerade steht, und „Zurück“ wie im Browser. */
function RouterProbe() {
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  return (
    <>
      <p data-testid="location">{pathname + search}</p>
      <button type="button" onClick={() => navigate(-1)}>
        Zurück im Browser
      </button>
    </>
  );
}

function renderAt(...entries: InitialEntry[]) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={entries}>
        <Routes>
          <Route index element={<RoomsPage />} />
          <Route path="raeume/:roomId" element={<RoomDetailPage />} />
        </Routes>
        <RouterProbe />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

/** Wert zu einem Begriff in einer Liste mit Angaben (`dl`). */
function fact(term: string, scope: HTMLElement = document.body): string | null | undefined {
  return within(scope).getByText(term, { selector: 'dt' }).nextElementSibling?.textContent;
}

/** Der Raum aus dem Ersatz-Backend mit geänderten Feldern. */
function roomWith(id: number, changes: Record<string, unknown>): FakeApiOverrides {
  const room = rooms.find((candidate) => candidate.id === id)!;
  return {
    other: ({ url }) =>
      url.pathname.endsWith(`/rooms/${id}`) ? json(200, { ...room, ...changes }) : undefined,
  };
}

function user() {
  return userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
}

describe('RoomDetailPage', () => {
  beforeEach(() => {
    // Mittwoch, 14. Oktober 2026, 10:42
    vi.useFakeTimers({ shouldAdvanceTime: true, now: viennaTime(2026, 10, 14, 10, 42) });
    installFakeApi();
    // jsdom scrollt nicht
    Element.prototype.scrollIntoView = vi.fn();
    document.title = 'MCI Raumbuchung';
  });

  afterEach(() => {
    // jsdom zeichnet Frames über die (hier falschen) Timer. Ein Frame, der beim Wechsel zurück auf
    // echte Timer noch aussteht, ginge verloren, und Animationen (Sheet schließen) blieben in den
    // folgenden Tests hängen: erst abräumen, dann die ausstehenden Timer laufen lassen.
    cleanup();
    vi.runOnlyPendingTimers();
    vi.useRealTimers();
    vi.unstubAllGlobals();
    clearNetworkChoice();
  });

  it('zeigt Raumcode, Lage, Status mit Zeit und alle Angaben des Raums', async () => {
    renderAt('/raeume/11');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'I-1.04 Meeting' }),
    ).toBeInTheDocument();
    expect(
      await screen.findByText(wholeText('MCI I, 1. Obergeschoss, Universitätsstraße 15')),
    ).toBeInTheDocument();
    // Status groß: Zeichen, Wort und Zeit aus der Belegung von heute (frei bis zur eigenen Buchung)
    const status = (await screen.findByText('bis 13:00')).closest<HTMLElement>('[role="status"]')!;
    expect(status).toHaveTextContent('Frei bis 13:00');

    expect(fact('Plätze')).toBe('8');
    expect(fact('Anzeige')).toBe('Bildschirm');
    expect(fact('Ausstattung')).toBe('Beamer, Videokonferenz');
    expect(fact('Gehzeit')).toBe('4 Min ab Haupteingang');
    expect(fact('Zugang')).toBe('Zutritt per PIN');
    expect(fact('Barrierefrei')).toBe('Ja');

    const more = screen.getByRole('group', { name: 'Weitere Angaben' });
    expect(fact('Fenster', more)).toBe('nach Süden');
    expect(fact('Türen', more)).toBe('1');
    expect(fact('Lüftung', more)).toBe('Ja');
    expect(fact('Beschattung', more)).toBe('Ja');
    expect(fact('Buchbar für', more)).toBe('Alle, auch Studierende');

    // Die Woche ab heute als Timeline neben „Buchen“ (nicht ab Montag: keine Zeilen „Vorbei“), aus
    // derselben Abfrage wie Status und „Jetzt buchen“. Den Raum im Titel setzt der Rahmen
    // (RouteAnnouncer): geprüft in App.test.tsx und RouteAnnouncer.test.tsx
    expect(
      await screen.findByRole('grid', { name: 'Wochenplan I-1.04 Meeting, 14. bis 20. Oktober' }),
    ).toBeInTheDocument();
    const timelineCalls = vi
      .mocked(fetch)
      .mock.calls.map(([url]) => String(url))
      .filter((url) => url.includes('/rooms/11/timeline'));
    expect(new Set(timelineCalls)).toEqual(
      new Set(['/api/v1/rooms/11/timeline?date=2026-10-14&days=7']),
    );
  });

  it.each([
    [
      'DIGITAL',
      'Zutritt per PIN',
      'Nach dem Buchen bekommst nur du einen PIN für die Tür. Gibst du ihn dort ein, bist du gleich eingecheckt.',
    ],
    [
      'KEYBOX',
      'Schlüssel in der Box',
      'Nach dem Buchen siehst nur du bei deiner Buchung den Code der Schlüsselbox. Checke nach Beginn in der App ein, sonst wird der Raum wieder frei, und leg den Schlüssel am Ende zurück.',
    ],
    [
      'OPEN',
      'Raum ist offen',
      'Die Tür ist nicht versperrt. Checke nach Beginn in der App ein, sonst wird der Raum wieder frei.',
    ],
  ])('erklärt die Zugangsart %s und wie man eincheckt', async (accessType, title, sentence) => {
    installFakeApi(roomWith(11, { accessType }));
    renderAt('/raeume/11');

    const access = await screen.findByRole('group', { name: 'Zugang' });
    expect(within(access).getByText(title)).toBeInTheDocument();
    expect(within(access).getByText(sentence)).toBeInTheDocument();
  });

  it('zeigt beim Schlüssel den Hinweis, aber nie den Code der Box', async () => {
    // Käme der Code doch einmal mit (Admin-Antwort), bliebe er trotzdem unsichtbar
    installFakeApi(roomWith(41, { keyboxPin: '4711' }));
    renderAt('/raeume/41');

    const access = await screen.findByRole('group', { name: 'Zugang' });
    expect(within(access).getByText('Schlüssel in der Box')).toBeInTheDocument();
    expect(access).toHaveTextContent(
      'Hinweis: Schlüsselbox neben der Tür, Code steht in der Buchung',
    );
    expect(document.body).not.toHaveTextContent('4711');
  });

  it('schreibt die Öffnungszeiten der Woche aus und markiert heute', async () => {
    renderAt('/raeume/11');

    const hours = await screen.findByRole('group', { name: 'Öffnungszeiten' });
    expect(await within(hours).findByText('Wie im Gebäude MCI I.')).toBeInTheDocument();
    const rows = within(hours)
      .getAllByRole('term')
      .map((term) => `${term.textContent}: ${term.nextElementSibling?.textContent}`);
    expect(rows).toEqual([
      'Montag bis Freitag heute: 07:00 bis 22:00',
      'Samstag: 08:00 bis 18:00',
      'Sonntag: geschlossen',
    ]);
  });

  it('nimmt eigene Zeiten des Raums vor die des Gebäudes', async () => {
    renderAt('/raeume/41');

    const hours = await screen.findByRole('group', { name: 'Öffnungszeiten' });
    expect(
      await within(hours).findByText(
        'Für diesen Raum gelten teils eigene Zeiten, sonst die von MCI IV.',
      ),
    ).toBeInTheDocument();
    expect(fact('Freitag', hours)).toBe('08:00 bis 12:00');
    // „heute“ steht als eigenes Wort neben den Tagen
    expect(fact('Montag bis Donnerstag', hours)).toBe('07:00 bis 22:00');
  });

  it('schlägt mit „Jetzt buchen“ im simulierten MCI-Netz ab jetzt plus Gehzeit eine Stunde vor und öffnet den Dialog damit', async () => {
    // Ausdrücklich simuliert: im Netz von MCI I, wo I-1.04 liegt
    saveNetworkChoice(1);
    const actor = user();
    renderAt('/raeume/11');

    // 10:42 plus 4 Min Gehzeit (und eine Minute Luft), aufgerundet auf die Viertelstunde: 11:00
    const bookNow = await screen.findByRole('button', { name: 'Jetzt buchen' });
    await waitFor(() =>
      expect(bookNow).toHaveAccessibleDescription(
        'Jetzt frei bis 13:00. Vorschlag: 11:00 bis 12:00. Im Netz von MCI I (Simulation) reicht die Gehzeit als Vorlauf. Die Zeit kannst du im nächsten Schritt ändern.',
      ),
    );
    expect(bookNow).not.toHaveAttribute('aria-disabled');

    await actor.click(bookNow);
    const sheet = await screen.findByRole('dialog', { name: 'Raum buchen' });
    expect(sheet).toHaveAccessibleDescription(
      'Spontan, so früh wie möglich. Prüf die Zeit und bestätige mit „Buchen“.',
    );
    const dialog = within(sheet);
    expect(dialog.getByText('Im MCI-Netz von MCI I')).toBeInTheDocument();
    expect(dialog.getByText('I-1.04 Meeting')).toBeInTheDocument();
    expect(dialog.getByText(wholeText(', MCI I'))).toBeInTheDocument();
    expect(dialog.getByLabelText('Beginn')).toHaveValue('11:00');
    expect(dialog.getByLabelText('Ende')).toHaveValue('12:00');
    await waitFor(() =>
      expect(dialog.getByLabelText('Beginn')).toHaveAccessibleDescription(
        'Frei bis 13:00, danach deine Buchung.',
      ),
    );
    // Bestätigt wird mit „Buchen“ im Dialog
    expect(dialog.getByRole('button', { name: 'Buchen' })).toBeEnabled();
  });

  // INT-29: Der Wochenplan bietet heute erst ab dem frühesten Beginn an und sagt, warum
  it('kennzeichnet im Wochenplan die Zeit vor dem frühesten Beginn und nennt Beginn und Grund', async () => {
    const actor = user();
    renderAt('/raeume/11');

    // Ohne Wahl nicht im MCI-Netz: 10:42 plus 60 Minuten und eine Minute Luft, also ab 11:45
    expect(
      await screen.findByText('Nicht im MCI-Netz: buchbar ab 11:45, 60 Minuten Vorlauf.'),
    ).toBeInTheDocument();
    const today = screen
      .getByRole('rowheader', { name: /, heute$/ })
      .closest<HTMLElement>('[role="row"]')!;
    const soon = within(today).getByRole('gridcell', {
      name: '11:00 bis 11:15, frei, erst ab 11:45 buchbar',
    });
    expect(soon).toHaveAttribute('aria-disabled', 'true');
    // Enter dort öffnet keine Buchung, sondern erklärt
    await actor.click(soon);
    expect(screen.queryByRole('dialog', { name: 'Raum buchen' })).not.toBeInTheDocument();
    expect(
      screen.getByText('11:00 ist frei, aber erst ab 11:45 buchbar. Wähle eine Zeit ab 11:45.'),
    ).toBeInTheDocument();
    // Ab 11:45 öffnet sie den Buchungsdialog
    await actor.click(within(today).getByRole('gridcell', { name: '11:45 bis 12:00, frei' }));
    expect(await screen.findByRole('dialog', { name: 'Raum buchen' })).toBeInTheDocument();
  });

  it('sagt vor der Öffnung nichts zum Vorlauf, wenn er nichts sperrt', async () => {
    // 05:30 nicht im MCI-Netz: ab 06:45, der Raum öffnet aber erst um 07:00 (kein „buchbar ab 06:45“)
    vi.setSystemTime(viennaTime(2026, 10, 14, 5, 30));
    renderAt('/raeume/11');

    const today = (await screen.findByRole('rowheader', { name: /, heute$/ })).closest<HTMLElement>(
      '[role="row"]',
    )!;
    expect(
      within(today).getByRole('gridcell', { name: '07:00 bis 07:15, frei' }),
    ).toBeInTheDocument();
    expect(screen.queryByText(/buchbar ab/)).not.toBeInTheDocument();
  });

  it('nennt im simulierten Netz des Gebäudes die Gehzeit als Grund', async () => {
    saveNetworkChoice(1);
    renderAt('/raeume/11');

    expect(
      await screen.findByText('Im Netz von MCI I (Simulation): buchbar ab 11:00, Gehzeit 4 Min.'),
    ).toBeInTheDocument();
    const today = screen
      .getByRole('rowheader', { name: /, heute$/ })
      .closest<HTMLElement>('[role="row"]')!;
    expect(
      within(today).getByRole('gridcell', { name: '10:45 bis 11:00, frei, erst ab 11:00 buchbar' }),
    ).toBeInTheDocument();
    expect(
      within(today).getByRole('gridcell', { name: '11:00 bis 11:15, frei' }),
    ).toBeInTheDocument();
  });

  it('rechnet „Jetzt buchen“ ohne Wahl wie außerhalb des MCI-Netzes und nach der Simulation mit der Gehzeit', async () => {
    // Entscheidung 21.10.2026: die App nimmt nicht an, dass jemand vor Ort ist
    const actor = user();
    renderAt('/raeume/11');

    // 10:42 plus 60 Minuten (und eine Minute Luft): ab 11:45, und bis 13:00 ist frei
    const bookNow = await screen.findByRole('button', { name: 'Jetzt buchen' });
    await waitFor(() =>
      expect(bookNow).toHaveAccessibleDescription(
        'Jetzt frei bis 13:00. Vorschlag: 11:45 bis 12:45. Außerhalb des MCI-Netzes gilt ein Vorlauf von 60 Minuten. Im nächsten Schritt kannst du die Zeit und den Standort ändern.',
      ),
    );
    expect(bookNow).not.toHaveAttribute('aria-disabled');

    // Im Dialog über „Ändern“ ausdrücklich „Im MCI-Netz von MCI I“ simulieren: der Vorschlag rückt
    // auf die Gehzeit nach (INT-29), danach rechnet auch die Seite mit ihr
    await actor.click(bookNow);
    const dialog = within(await screen.findByRole('dialog', { name: 'Raum buchen' }));
    expect(dialog.getByLabelText('Beginn')).toHaveValue('11:45');
    expect(await dialog.findByText('Nicht im MCI-Netz')).toBeInTheDocument();
    await actor.click(dialog.getByRole('button', { name: 'Standort ändern' }));
    const location = within(await screen.findByRole('dialog', { name: 'Standort' }));
    await actor.click(await location.findByRole('radio', { name: 'Im MCI-Netz von MCI I' }));
    await actor.click(location.getByRole('button', { name: 'Übernehmen' }));
    await waitFor(() =>
      expect(dialog.getByRole('button', { name: 'Standort ändern' })).toHaveFocus(),
    );
    expect(dialog.getByLabelText('Beginn')).toHaveValue('11:00');
    expect(dialog.getByLabelText('Ende')).toHaveValue('12:00');
    await actor.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await waitFor(() =>
      expect(bookNow).toHaveAccessibleDescription(
        'Jetzt frei bis 13:00. Vorschlag: 11:00 bis 12:00. Im Netz von MCI I (Simulation) reicht die Gehzeit als Vorlauf. Die Zeit kannst du im nächsten Schritt ändern.',
      ),
    );
  });

  it.each([
    [
      // 20:40: frei bis zum Schluss um 22:00. Vor Ort ginge es ab 20:45, außerhalb erst ab 21:45,
      // und bis 22:00 bleiben keine 30 Minuten
      '20:40',
      'Jetzt frei bis 22:00. Außerhalb des MCI-Netzes gilt ein Vorlauf von 60 Minuten. Buchungen gehen also frühestens ab 21:45. Eine freie Zeit wählst du im Wochenplan.',
    ],
    [
      // 21:00: vor Ort ginge es ab 21:15; außerhalb wäre der früheste Beginn (mit einer Minute
      // Luft wie im Zeitplan) 22:15, nach dem Schluss. „frühestens ab 22:15“ klänge wie eine
      // Möglichkeit, heute geht aber nichts mehr
      '21:00',
      'Jetzt frei bis 22:00. Außerhalb des MCI-Netzes gilt ein Vorlauf von 60 Minuten. Frühester Beginn wäre 22:15, der Raum ist heute aber nur bis 22:00 offen. Eine freie Zeit an einem anderen Tag wählst du im Wochenplan.',
    ],
  ])(
    'sagt um %s, wenn nur der längere Vorlauf außerhalb des MCI-Netzes „Jetzt buchen“ verhindert',
    async (time, description) => {
      const [hour = 0, minute = 0] = time.split(':').map(Number);
      vi.setSystemTime(viennaTime(2026, 10, 14, hour, minute));
      renderAt('/raeume/11');

      const bookNow = await screen.findByRole('button', { name: 'Jetzt buchen' });
      await waitFor(() => expect(bookNow).toHaveAccessibleDescription(description));
      expect(bookNow).toHaveAttribute('aria-disabled', 'true');
    },
  );

  it('rechnet mit einem gespeicherten Gebäude, das es nicht mehr gibt, wie „nicht im MCI-Netz“', async () => {
    // Gebäude 9 wurde inzwischen deaktiviert und fehlt in `GET /buildings`: dieselbe Rechnung und
    // derselbe Satz wie im Dialog, nicht „aus dem Netz eines anderen Gebäudes“
    saveNetworkChoice(9);
    renderAt('/raeume/11');

    const bookNow = await screen.findByRole('button', { name: 'Jetzt buchen' });
    await waitFor(() =>
      expect(bookNow).toHaveAccessibleDescription(
        'Jetzt frei bis 13:00. Vorschlag: 11:45 bis 12:45. Außerhalb des MCI-Netzes gilt ein Vorlauf von 60 Minuten. Im nächsten Schritt kannst du die Zeit und den Standort ändern.',
      ),
    );
  });

  it('öffnet mit „Jetzt buchen“ den angezeigten Vorschlag, auch wenn beim Klick die Viertelstunde läuft', async () => {
    // 12:25: plus Gehzeit und Luft 12:30, frei bis zur eigenen Buchung um 13:00, Vorschlag 12:30
    // bis 13:00. Um 12:25:20 neu gerechnet, ginge es erst ab 12:45, und es blieben 15 Minuten
    vi.setSystemTime(viennaTime(2026, 10, 14, 12, 25));
    saveNetworkChoice(1);
    const actor = user();
    renderAt('/raeume/11');

    const bookNow = await screen.findByRole('button', { name: 'Jetzt buchen' });
    await waitFor(() =>
      expect(bookNow).toHaveAccessibleDescription(
        'Jetzt frei bis 13:00. Vorschlag: 12:30 bis 13:00. Im Netz von MCI I (Simulation) reicht die Gehzeit als Vorlauf. Die Zeit kannst du im nächsten Schritt ändern.',
      ),
    );
    vi.setSystemTime(new Date(viennaTime(2026, 10, 14, 12, 25).getTime() + 20_000));

    await actor.click(bookNow);
    const dialog = within(await screen.findByRole('dialog', { name: 'Raum buchen' }));
    expect(dialog.getByLabelText('Beginn')).toHaveValue('12:30');
    expect(dialog.getByLabelText('Ende')).toHaveValue('13:00');
    // Mit der Uhr des Klicks (12:25:20 plus 4 Min Gehzeit) geht 12:30 noch
    expect(dialog.getByLabelText('Beginn')).not.toHaveAttribute('aria-invalid');
  });

  it('sagt Gehzeit 0 als „direkt am Haupteingang“', async () => {
    installFakeApi(roomWith(11, { walkMinutes: 0 }));
    renderAt('/raeume/11');

    await screen.findByRole('heading', { level: 1, name: 'I-1.04 Meeting' });
    expect(fact('Gehzeit')).toBe('Direkt am Haupteingang');
  });

  it('sagt bei einem belegten Raum, bis wann und ab wann er wieder frei ist', async () => {
    const actor = user();
    renderAt('/raeume/12');

    const status = (await screen.findByText('bis 12:00')).closest<HTMLElement>('[role="status"]')!;
    expect(status).toHaveTextContent('Belegt bis 12:00');
    expect(status).toHaveTextContent('Frei ab 12:00');

    const bookNow = screen.getByRole('button', { name: 'Jetzt buchen' });
    expect(bookNow).toHaveAttribute('aria-disabled', 'true');
    expect(bookNow).toHaveAccessibleDescription(
      'Gerade belegt bis 12:00. Eine freie Zeit wählst du im Wochenplan.',
    );
    await actor.click(bookNow);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('nennt die nächste freie Zeit auch an einem der nächsten Tage', async () => {
    // 14:30: reserviert bis Schluss; morgen ist 07:00 bis 09:00 frei
    vi.setSystemTime(viennaTime(2026, 10, 14, 14, 30));
    const room = rooms.find((candidate) => candidate.id === 12)!;
    installFakeApi({
      other: ({ url }) => {
        if (url.pathname.endsWith('/rooms/12')) return json(200, { ...room, status: 'RESERVED' });
        if (!url.pathname.endsWith('/rooms/12/timeline')) return undefined;
        const days = Number(url.searchParams.get('days'));
        const timeline = roomTimeline(room, url.searchParams.get('date') ?? '', days);
        timeline.bookings.push({
          id: null,
          start: viennaTime(2026, 10, 14, 15, 0).toISOString(),
          end: viennaTime(2026, 10, 14, 22, 0).toISOString(),
          status: 'RESERVED',
          mine: false,
        });
        return json(200, timeline);
      },
    });
    renderAt('/raeume/12');

    const status = (await screen.findByText('bis 22:00')).closest<HTMLElement>('[role="status"]')!;
    expect(status).toHaveTextContent('Reserviert bis 22:00');
    expect(status).toHaveTextContent('Frei ab morgen um 07:00');
  });

  it('nennt einen reservierten Raum reserviert', async () => {
    renderAt('/raeume/41');

    const status = (await screen.findByText('bis 11:30')).closest<HTMLElement>('[role="status"]')!;
    expect(status).toHaveTextContent('Reserviert bis 11:30');
    expect(status).toHaveTextContent('Frei ab 11:30');
    expect(screen.getByRole('button', { name: 'Jetzt buchen' })).toHaveAccessibleDescription(
      'Gerade reserviert bis 11:30. Eine freie Zeit wählst du im Wochenplan.',
    );
  });

  it('sagt nach Schluss, dass der Raum geschlossen ist und wann er öffnet', async () => {
    vi.setSystemTime(viennaTime(2026, 10, 14, 22, 30));
    renderAt('/raeume/11');

    const status = (await screen.findByText('öffnet morgen um 07:00')).closest<HTMLElement>(
      '[role="status"]',
    )!;
    expect(status).toHaveTextContent('Geschlossen öffnet morgen um 07:00');
    expect(status).not.toHaveTextContent('Frei');
    const bookNow = screen.getByRole('button', { name: 'Jetzt buchen' });
    expect(bookNow).toHaveAttribute('aria-disabled', 'true');
    expect(bookNow).toHaveAccessibleDescription(
      'Gerade geschlossen, der Raum öffnet morgen um 07:00. Eine freie Zeit wählst du im Wochenplan.',
    );
  });

  it('bietet „Jetzt buchen“ nicht an, wenn weniger als 30 Minuten frei bleiben', async () => {
    // 14:40: die fremde Reservierung beginnt um 15:00, frei wäre nur 14:45 bis 15:00
    vi.setSystemTime(viennaTime(2026, 10, 14, 14, 40));
    renderAt('/raeume/11');

    const bookNow = await screen.findByRole('button', { name: 'Jetzt buchen' });
    await waitFor(() =>
      expect(bookNow).toHaveAccessibleDescription(
        'Nur bis 15:00 frei, das reicht nicht für 30 Minuten. Eine freie Zeit wählst du im Wochenplan.',
      ),
    );
    expect(bookNow).toHaveAttribute('aria-disabled', 'true');
  });

  it('nennt die eigene Buchung, wenn die freie Zeit an ihr endet', async () => {
    // 12:40: die eigene Buchung beginnt um 13:00 (etwa gleich nach dem Buchen)
    vi.setSystemTime(viennaTime(2026, 10, 14, 12, 40));
    renderAt('/raeume/11');

    const bookNow = await screen.findByRole('button', { name: 'Jetzt buchen' });
    await waitFor(() =>
      expect(bookNow).toHaveAccessibleDescription(
        'Ab 13:00 hast du den Raum gebucht, bis 14:00. Deine Buchung steht unter „Meine Buchungen“.',
      ),
    );
    expect(bookNow).toHaveAttribute('aria-disabled', 'true');
  });

  it('nennt kurz vor Schluss den Schluss als Grund', async () => {
    vi.setSystemTime(viennaTime(2026, 10, 14, 21, 40));
    renderAt('/raeume/11');

    const bookNow = await screen.findByRole('button', { name: 'Jetzt buchen' });
    await waitFor(() =>
      expect(bookNow).toHaveAccessibleDescription(
        'Der Raum schließt um 22:00, das reicht nicht mehr für 30 Minuten. Eine freie Zeit wählst du im Wochenplan.',
      ),
    );
    expect(bookNow).toHaveAttribute('aria-disabled', 'true');
  });

  it('gibt den Fokus nach dem Buchungsdialog an „Jetzt buchen“ zurück', async () => {
    const actor = user();
    renderAt('/raeume/11');

    const bookNow = await screen.findByRole('button', { name: 'Jetzt buchen' });
    await waitFor(() => expect(bookNow).not.toHaveAttribute('aria-disabled'));
    await actor.click(bookNow);
    await screen.findByRole('dialog', { name: 'Raum buchen' });

    await actor.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await waitFor(() => expect(bookNow).toHaveFocus());
  });

  it('sagt es, wenn die Belegung ab heute nicht lädt, und lädt sie erneut', async () => {
    const actor = user();
    let fail = true;
    // Die Abfrage ab heute (der Zeitplan daneben teilt sie sich, er zeigt dann seinen eigenen Fehler)
    installFakeApi({
      other: ({ url }) =>
        fail && url.pathname.endsWith('/timeline') && url.searchParams.get('date') === '2026-10-14'
          ? json(503, {})
          : undefined,
    });
    renderAt('/raeume/11');

    const bookNow = await screen.findByRole('button', { name: 'Jetzt buchen' });
    await waitFor(() =>
      expect(bookNow).toHaveAccessibleDescription(
        'Die Belegung von heute lässt sich gerade nicht laden.',
      ),
    );
    expect(bookNow).toHaveAttribute('aria-disabled', 'true');
    // Der Status vom Server steht trotzdem da, nur ohne Zeit
    expect(
      screen.getByText('Frei', { selector: '[role="status"] span' }).closest('[role="status"]'),
    ).toHaveTextContent(/^Frei$/);

    fail = false;
    await actor.click(
      within(screen.getByRole('region', { name: 'Buchen' })).getByRole('button', {
        name: 'Erneut laden',
      }),
    );
    await waitFor(() => expect(bookNow).toHaveAccessibleDescription(/^Jetzt frei bis 13:00\./));
  });

  it('springt mit „Zeit wählen“ zum Wochenplan und setzt den Fokus dorthin', async () => {
    const actor = user();
    renderAt('/raeume/11');
    await screen.findByRole('grid');

    await actor.click(screen.getByRole('button', { name: 'Zeit wählen' }));

    const week = screen.getByRole('heading', { level: 2, name: 'Woche' });
    expect(week).toHaveFocus();
    expect(Element.prototype.scrollIntoView).toHaveBeenCalled();
  });

  it('führt mit „Zurück zur Raumliste“ zu den Filtern, von denen man kam', async () => {
    const actor = user();
    renderAt('/?plaetze=10');

    await actor.click(await screen.findByRole('link', { name: 'I-2.01 Konferenz' }));
    expect(screen.getByTestId('location')).toHaveTextContent('/raeume/12');
    const back = await screen.findByRole('link', { name: 'Zurück zur Raumliste' });
    expect(back).toHaveAttribute('href', '/?plaetze=10');

    await actor.click(back);
    expect(screen.getByTestId('location')).toHaveTextContent(/^\/\?plaetze=10$/);
    expect(await screen.findByRole('link', { name: 'I-2.01 Konferenz' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'I-1.04 Meeting' })).not.toBeInTheDocument();

    // Zurück ging im Verlauf zurück: „Zurück“ im Browser führt nicht wieder auf die Raumseite
    await actor.click(screen.getByRole('button', { name: 'Zurück im Browser' }));
    expect(screen.getByTestId('location')).toHaveTextContent(/^\/\?plaetze=10$/);
  });

  it('behält die Filter auch mit Zurück im Browser', async () => {
    const actor = user();
    renderAt('/?plaetze=10');

    await actor.click(await screen.findByRole('link', { name: 'IV-0.01 Altbau Salon' }));
    await screen.findByRole('heading', { level: 1, name: 'IV-0.01 Altbau Salon' });

    await actor.click(screen.getByRole('button', { name: 'Zurück im Browser' }));
    expect(screen.getByTestId('location')).toHaveTextContent(/^\/\?plaetze=10$/);
    expect(await screen.findByRole('link', { name: 'I-2.01 Konferenz' })).toBeInTheDocument();
  });

  it('führt ohne Herkunft (geteilter Link) zur ganzen Raumliste', async () => {
    renderAt('/raeume/11');

    expect(await screen.findByRole('link', { name: 'Zurück zur Raumliste' })).toHaveAttribute(
      'href',
      '/',
    );
  });

  it('zeigt beim Laden Platzhalter und bei einem Fehler „Erneut laden“', async () => {
    const actor = user();
    let fail = true;
    installFakeApi({
      other: ({ url }) => (fail && url.pathname.endsWith('/rooms/11') ? json(503, {}) : undefined),
    });
    renderAt('/raeume/11');

    expect(screen.getByRole('status')).toHaveTextContent('Raum wird geladen');
    expect(
      await screen.findByRole('heading', { name: 'Raum konnte nicht geladen werden' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('grid')).not.toBeInTheDocument();

    fail = false;
    await actor.click(screen.getByRole('button', { name: 'Erneut laden' }));
    expect(
      await screen.findByRole('heading', { level: 1, name: 'I-1.04 Meeting' }),
    ).toBeInTheDocument();
  });

  it('sagt es, wenn es den Raum nicht gibt, und führt zur Raumliste zurück', async () => {
    renderAt({ pathname: '/raeume/999', state: { roomsSearch: '?plaetze=10' } });

    expect(
      await screen.findByText('Vielleicht wurde er entfernt, oder du darfst ihn nicht buchen.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Diesen Raum gibt es nicht' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Zur Raumliste' })).toHaveAttribute(
      'href',
      '/?plaetze=10',
    );
    expect(screen.queryByRole('grid')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Jetzt buchen' })).not.toBeInTheDocument();
  });

  it.each<[Role, boolean]>([
    ['ADMIN', true],
    ['USER', false],
    ['STUDENT', false],
  ])('bietet die Türanzeige des Raums nur Admins an (%s)', async (role, shown) => {
    const user = users[role];
    const auth = {
      status: 'authenticated',
      user,
      sessionEnd: null,
      login: async () => user,
      logout: () => {},
      retry: () => {},
      updateSession: () => {},
      hasRole: (...roles: Role[]) => roles.includes(role),
    } satisfies AuthContextValue;
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <AuthContext.Provider value={auth}>
        <QueryClientProvider client={client}>
          <MemoryRouter initialEntries={['/raeume/11']}>
            <Routes>
              <Route path="raeume/:roomId" element={<RoomDetailPage />} />
            </Routes>
          </MemoryRouter>
        </QueryClientProvider>
      </AuthContext.Provider>,
    );
    await screen.findByRole('heading', { level: 1, name: 'I-1.04 Meeting' });

    const link = screen.queryByRole('link', { name: 'Türanzeige öffnen (neuer Tab)' });
    if (shown) {
      expect(link).toHaveAttribute('href', '/display/11');
      expect(link).toHaveAttribute('target', '_blank');
    } else {
      expect(link).not.toBeInTheDocument();
    }
  });

  it('erkennt einen unvollständigen Link', () => {
    renderAt('/raeume/abc');

    expect(
      screen.getByText('Der Link ist unvollständig. Wähle den Raum in der Raumliste.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Zur Raumliste' })).toHaveAttribute('href', '/');
  });
});
