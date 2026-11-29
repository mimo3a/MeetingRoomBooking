import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, useLocation, useNavigate } from 'react-router-dom';
import { clearNetworkChoice, saveNetworkChoice } from '@/booking/network';
import { RoomsPage } from '@/pages/RoomsPage';
import { installFakeApi } from '@/test/fakeApi';
import { viennaTime } from '@/lib/zone';

/** Zeigt die aktuelle Query der URL an, damit Tests prüfen können, was im Link steht. */
function LocationProbe() {
  return <span data-testid="search">{useLocation().search}</span>;
}

function renderAt(path: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <RoomsPage />
        <LocationProbe />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

/** jsdom hat kein Layout; der matchMedia-Ersatz entscheidet, ob die Seite Desktop oder Handy zeigt. */
function setViewport(desktop: boolean) {
  vi.spyOn(window, 'matchMedia').mockImplementation(
    (query) =>
      ({
        matches: desktop && query.includes('min-width'),
        media: query,
        addEventListener: () => {},
        removeEventListener: () => {},
      }) as unknown as MediaQueryList,
  );
}

/** Wartet, bis die Liste steht; zu Beginn sind alle Gebäude offen. */
async function waitForList() {
  await screen.findByRole('button', { name: 'Alle zuklappen' });
}

function roomRequests(fetchMock: ReturnType<typeof installFakeApi>) {
  return fetchMock.mock.calls.map(([url]) => String(url)).filter((url) => url.includes('/rooms?'));
}

describe('RoomsPage', () => {
  let fetchMock: ReturnType<typeof installFakeApi>;

  beforeEach(() => {
    // Mittwoch, 10:42 in Wien: Status und Öffnungszeiten hängen an der Uhr (Werktag, geöffnet)
    vi.useFakeTimers({ shouldAdvanceTime: true, now: viennaTime(2026, 10, 14, 10, 42) });
    fetchMock = installFakeApi();
    setViewport(true);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    clearNetworkChoice();
  });

  it('nennt ein Stockwerk ohne Namen nach seiner Ebene, ohne leere Überschrift und hängendes Komma', async () => {
    renderAt('/');

    await waitForList();
    // IV-0.01 liegt in einem Stockwerk ohne Namen (`floorName: null`, wie das Backend es liefert)
    const row = await screen.findByRole('article', { name: 'IV-0.01 Altbau Salon' });
    expect(row).toHaveTextContent('Erdgeschoss · 10 Plätze');
  });

  it('zeigt je Raum eine Zeile mit Stockwerk, Plätzen, Ausstattung, Gehzeit und Status als Text', async () => {
    renderAt('/');

    await waitForList();
    const row = await screen.findByRole('article', { name: 'I-1.04 Meeting' });
    // Angaben als Text in einer Zeile (wie auf der Zeichenfläche), keine Chips
    expect(row).toHaveTextContent(
      '1. Obergeschoss · 8 Plätze · Beamer, Videokonferenz · 4 Min Gehzeit · barrierefrei',
    );
    expect(within(row).getByText('Frei')).toBeInTheDocument();
    // Code in der Schildstimme, der Name daneben; vorgelesen als ein Link
    expect(within(row).getByRole('link', { name: 'I-1.04 Meeting' })).toBeInTheDocument();

    expect(
      within(screen.getByRole('article', { name: 'I-2.01 Konferenz' })).getByText('Belegt'),
    ).toBeInTheDocument();
    expect(
      within(screen.getByRole('article', { name: 'IV-0.01 Altbau Salon' })).getByText('Reserviert'),
    ).toBeInTheDocument();
    // Kennzahl in der Randspalte des Titels: frei ist nur I-1.04
    expect(screen.getByRole('status')).toHaveTextContent('1 von 3 Räumen ist jetzt frei');
  });

  it('zeigt den Tag jedes Raums als Leiste mit seinen Buchungen und eine Legende dazu', async () => {
    renderAt('/');

    const row = await screen.findByRole('article', { name: 'I-2.01 Konferenz' });
    const track = await within(row).findByRole('group', { name: 'Belegung' });
    expect(within(track).getByRole('img', { name: 'Belegt 09:00 bis 12:00' })).toBeInTheDocument();
    expect(
      within(track).getByRole('img', { name: 'Reserviert 13:00 bis 15:00' }),
    ).toBeInTheDocument();
    const legend = screen.getByRole('list', { name: 'Legende der Tagesleisten' });
    expect(within(legend).getByText('Belegt')).toBeInTheDocument();
    expect(within(legend).getByText('Jetzt')).toBeInTheDocument();
  });

  it('zeigt über den Leisten eine Stundenskala, die beim Scrollen stehen bleibt, mit der Uhrzeit von jetzt', async () => {
    renderAt('/');

    await screen.findByRole('article', { name: 'I-2.01 Konferenz' });
    // Die Skala ist nur zum Ansehen (aria-hidden); Screenreader lesen die Zeiten aus den Blöcken
    const now = await waitFor(() => {
      const label = document.querySelector<HTMLElement>('[data-now-label]');
      expect(label).not.toBeNull();
      return label!;
    });
    expect(now).toHaveTextContent('10:42');
    const scale = now.closest('[aria-hidden="true"]');
    expect(scale).toHaveClass('sticky');
    // Gerade Stunden immer, ungerade nur, wenn die Spalte breit genug ist
    expect(within(scale as HTMLElement).getByText('12')).not.toHaveClass('hidden');
    expect(within(scale as HTMLElement).getByText('13')).toHaveClass(
      'hidden',
      '@min-[40rem]:block',
    );
  });

  it('nennt wie Raumseite und Türanzeige, bis wann ein Raum belegt, reserviert oder frei ist', async () => {
    renderAt('/');
    await waitForList();

    // Die Zeit kommt aus der Belegung von heute (Timeline des Gebäudes), nicht aus der nächsten
    // Buchung: „Nächste Buchung ab 13:00“ sagte bei einem belegten Raum nicht, bis wann
    const busy = await screen.findByRole('article', { name: 'I-2.01 Konferenz' });
    await waitFor(() => expect(within(busy).getByText('bis 12:00')).toBeInTheDocument());
    expect(within(busy).getByText('Belegt')).toBeInTheDocument();
    expect(within(busy).queryByText(/Nächste Buchung/)).not.toBeInTheDocument();
    const reserved = screen.getByRole('article', { name: 'IV-0.01 Altbau Salon' });
    expect(within(reserved).getByText('bis 11:30')).toBeInTheDocument();
    const free = screen.getByRole('article', { name: 'I-1.04 Meeting' });
    expect(within(free).getByText('bis 13:00')).toBeInTheDocument();
  });

  it('zeigt einen Raum außerhalb der Öffnungszeit als geschlossen, nicht als frei', async () => {
    // Sonntag: die Gebäude haben keine Öffnungszeit, der Server sagt trotzdem „frei“
    vi.setSystemTime(viennaTime(2026, 10, 18, 11, 0));
    renderAt('/');
    await waitForList();

    const card = await screen.findByRole('article', { name: 'I-1.04 Meeting' });
    await waitFor(() => expect(within(card).getByText('Geschlossen')).toBeInTheDocument());
    expect(within(card).queryByText('Frei')).not.toBeInTheDocument();
    expect(within(card).getByText('öffnet morgen um 07:00')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'MCI I 2 Räume, 0 frei' })).toBeInTheDocument();
  });

  it('lässt bei einer Suche mit Zeitfenster Räume weg, die in dem Fenster geschlossen sind', async () => {
    // Samstag 17 bis 19 Uhr: die Gebäude schließen um 18 Uhr, die Suche prüft nur Buchungen
    renderAt('/?datum=2026-10-17&von=17:00&bis=19:00');

    await waitFor(() =>
      expect(screen.getByRole('status')).toHaveTextContent('Keine Räume gefunden'),
    );
    expect(screen.queryByRole('link', { name: 'I-1.04 Meeting' })).not.toBeInTheDocument();
  });

  it('macht jede Karte über einen Link erreichbar', async () => {
    renderAt('/');
    await waitForList();

    expect(await screen.findByRole('link', { name: 'I-1.04 Meeting' })).toHaveAttribute(
      'href',
      '/raeume/11',
    );
  });

  it('bucht aus der Zeile: „Buchen“ öffnet den Dialog mit der ersten freien Stunde ab jetzt plus Vorlauf', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    renderAt('/');
    await waitForList();

    // Belegt (I-2.01) hat kein „Buchen“, dort führt die Zeile nur zur Raumseite
    expect(
      screen.queryByRole('button', { name: 'Buchen, I-2.01 Konferenz' }),
    ).not.toBeInTheDocument();
    await user.click(await screen.findByRole('button', { name: 'Buchen, I-1.04 Meeting' }));

    // Ohne Wahl nicht im MCI-Netz (Entscheidung 21.10.2026): 10:42 plus 60 Minuten und eine Minute
    // Luft, aufgerundet: ab 11:45, eine Stunde
    const sheet = await screen.findByRole('dialog', { name: 'Raum buchen' });
    expect(sheet).toHaveAccessibleDescription(
      'Spontan, so früh wie möglich. Prüf die Zeit und bestätige mit „Buchen“.',
    );
    expect(within(sheet).getByText('I-1.04 Meeting')).toBeInTheDocument();
    expect(within(sheet).getByLabelText('Beginn')).toHaveValue('11:45');
    expect(within(sheet).getByLabelText('Ende')).toHaveValue('12:45');
  });

  it('bucht aus der Zeile im simulierten MCI-Netz ab jetzt plus Gehzeit', async () => {
    // Ausdrücklich simuliert: im Netz von MCI I, wo I-1.04 liegt
    saveNetworkChoice(1);
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    renderAt('/');
    await waitForList();
    await user.click(await screen.findByRole('button', { name: 'Buchen, I-1.04 Meeting' }));

    // 10:42 plus 4 Min Gehzeit und eine Minute Luft: ab 11:00, eine Stunde
    const sheet = await screen.findByRole('dialog', { name: 'Raum buchen' });
    expect(sheet).toHaveAccessibleDescription(
      'Spontan, so früh wie möglich. Prüf die Zeit und bestätige mit „Buchen“.',
    );
    expect(within(sheet).getByText('I-1.04 Meeting')).toBeInTheDocument();
    expect(within(sheet).getByLabelText('Beginn')).toHaveValue('11:00');
    expect(within(sheet).getByLabelText('Ende')).toHaveValue('12:00');
  });

  it('nimmt bei einer Suche mit Zeitfenster genau das Fenster und bietet jeden Raum an', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    renderAt('/?datum=2026-10-15&von=09:00&bis=10:00');
    await waitForList();

    await user.click(await screen.findByRole('button', { name: 'Buchen, I-2.01 Konferenz' }));
    const sheet = within(await screen.findByRole('dialog', { name: 'Raum buchen' }));
    expect(sheet.getByLabelText('Datum')).toHaveValue('2026-10-15');
    expect(sheet.getByLabelText('Beginn')).toHaveValue('09:00');
    expect(sheet.getByLabelText('Ende')).toHaveValue('10:00');
  });

  it('meldet den Ladezustand, bis die Räume da sind', async () => {
    renderAt('/');

    expect(screen.getByRole('status')).toHaveTextContent('Räume werden geladen');
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('von 3 Räumen'));
  });

  it('übernimmt Filter aus der URL in Formular und Anfrage', async () => {
    renderAt(
      '/?gebaeude=1&plaetze=10&tags=1,2&barrierefrei=1&datum=2026-10-14&von=09:00&bis=10:00',
    );

    await waitForList();
    expect(await screen.findByRole('article', { name: 'I-2.01 Konferenz' })).toBeInTheDocument();
    expect(screen.queryByRole('article', { name: 'I-1.04 Meeting' })).not.toBeInTheDocument();

    await waitFor(() => expect(screen.getByLabelText('Gebäude')).toHaveValue('1'));
    expect(screen.getByLabelText('Sitzplätze mindestens')).toHaveValue(10);
    expect(screen.getByLabelText('Datum')).toHaveValue('2026-10-14');
    expect(screen.getByLabelText('Von')).toHaveValue('09:00');
    expect(screen.getByLabelText('Bis')).toHaveValue('10:00');
    expect(screen.getByRole('checkbox', { name: 'Beamer' })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'Whiteboard' })).not.toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'Nur barrierefreie Räume' })).toBeChecked();
    expect(screen.getByRole('status')).toHaveTextContent(/1 Raum frei am .* von 09:00 bis 10:00/);

    const query = new URL(roomRequests(fetchMock).at(-1)!, 'http://localhost').searchParams;
    expect(query.get('building')).toBe('1');
    expect(query.get('minSeats')).toBe('10');
    expect(query.get('tags')).toBe('1,2');
    expect(query.get('accessible')).toBe('true');
    expect(query.get('from')).toBe(viennaTime(2026, 10, 14, 9, 0).toISOString());
    expect(query.get('to')).toBe(viennaTime(2026, 10, 14, 10, 0).toISOString());
  });

  it('schreibt geänderte Filter in die URL und lädt die Liste neu', async () => {
    const user = userEvent.setup();
    renderAt('/');
    await waitForList();

    await user.click(await screen.findByRole('checkbox', { name: 'Whiteboard' }));
    await user.selectOptions(screen.getByLabelText('Gebäude'), 'MCI I');

    expect(screen.getByTestId('search')).toHaveTextContent('?gebaeude=1&tags=3');
    await waitFor(() =>
      expect(screen.queryByRole('article', { name: 'I-1.04 Meeting' })).not.toBeInTheDocument(),
    );
    expect(screen.getByRole('article', { name: 'I-2.01 Konferenz' })).toBeInTheDocument();
  });

  it('behält alle Filter, die direkt hintereinander geändert werden, bevor die Seite neu zeichnet', async () => {
    renderAt('/?plaetze=4');
    await waitForList();
    const whiteboard = await screen.findByRole('checkbox', { name: 'Whiteboard' });
    const beamer = screen.getByRole('checkbox', { name: 'Beamer' });
    const accessible = screen.getByRole('checkbox', { name: 'Nur barrierefreie Räume' });
    const building = screen.getByLabelText('Gebäude');

    // Ein act für alle vier: der Router übernimmt die Adresse als Transition, React zeichnet also
    // erst danach neu. Jede Änderung muss auf der vorigen aufbauen, nicht auf dem letzten Render.
    act(() => {
      fireEvent.click(whiteboard);
      fireEvent.click(beamer);
      fireEvent.change(building, { target: { value: '1' } });
      fireEvent.click(accessible);
    });

    expect(decodeURIComponent(screen.getByTestId('search').textContent ?? '')).toBe(
      '?gebaeude=1&plaetze=4&tags=1,3&barrierefrei=1',
    );
  });

  it('behält schnell getippte Ziffern und zeigt den getippten Stand sofort', async () => {
    renderAt('/');
    const seats = await screen.findByLabelText('Sitzplätze mindestens');
    seats.focus();

    // Wie im Browser, ohne act: Nach jedem Tastendruck setzt React das Feld auf den Wert des
    // letzten Renders zurück. Die Adresse übernimmt der Router als Transition; bevor sie gerendert
    // ist, kommt die nächste Taste (zwischen zwei Tasten laufen nur Microtasks). Vorher wurde aus
    // „12“ so „2“ (Bug INT-68).
    const reactGlobals = globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean };
    const actEnvironment = reactGlobals.IS_REACT_ACT_ENVIRONMENT;
    reactGlobals.IS_REACT_ACT_ENVIRONMENT = false;
    try {
      const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
      for (const digit of '12') {
        setValue.call(seats, (seats as HTMLInputElement).value + digit);
        seats.dispatchEvent(new Event('input', { bubbles: true }));
        await Promise.resolve();
      }
      expect(seats).toHaveValue(12);
    } finally {
      reactGlobals.IS_REACT_ACT_ENVIRONMENT = actEnvironment;
    }
    await waitFor(() => expect(screen.getByTestId('search')).toHaveTextContent(/^\?plaetze=12$/));
  });

  it('nimmt nach Zurück im Browser den Stand der Adresse, nicht die zuletzt gesetzten Filter', async () => {
    const user = userEvent.setup();
    function GoBack() {
      const navigate = useNavigate();
      return (
        <button type="button" onClick={() => navigate(-1)}>
          Verlauf zurück
        </button>
      );
    }
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={['/?plaetze=4']}>
          <RoomsPage />
          <LocationProbe />
          <GoBack />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    // Ansicht wechseln legt einen Verlaufseintrag an, Filter ersetzen ihn
    await user.click(await screen.findByRole('button', { name: 'Belegung' }));
    const whiteboard = await screen.findByRole('checkbox', { name: 'Whiteboard' });

    // Zurück, bevor React den Filter gezeigt hat: der gemerkte Stand darf danach nicht mehr gelten
    act(() => {
      fireEvent.click(whiteboard);
      fireEvent.click(screen.getByRole('button', { name: 'Verlauf zurück' }));
    });
    expect(screen.getByTestId('search').textContent).toBe('?plaetze=4');
    await user.click(screen.getByRole('checkbox', { name: 'Beamer' }));
    expect(screen.getByTestId('search').textContent).toBe('?plaetze=4&tags=1');
  });

  it('zeigt einen Fehler am Feld, wenn das Ende vor dem Beginn liegt, und filtert dann nicht nach Zeit', async () => {
    renderAt('/?von=10:00&bis=09:00');

    await waitForList();
    expect(screen.getByLabelText('Bis')).toHaveAccessibleDescription(
      'Das Ende muss nach dem Beginn liegen.',
    );
    // Statt einer Warnung am Feld eine höfliche Meldung, die auch sagt, was das für die Liste heißt
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(
      screen
        .getByText('Bis: Das Ende muss nach dem Beginn liegen. Die Zeit filtert deshalb nicht.')
        .closest('[aria-live="polite"]'),
    ).not.toBeNull();
    expect(roomRequests(fetchMock).at(-1)).not.toContain('from=');
  });

  it('zeigt einen leeren Zustand und setzt die Filter auf Wunsch zurück', async () => {
    const user = userEvent.setup();
    renderAt('/?plaetze=500');

    expect(
      await screen.findByRole('heading', { name: 'Keine Räume gefunden' }),
    ).toBeInTheDocument();

    const [reset] = screen.getAllByRole('button', { name: 'Filter zurücksetzen' });
    await user.click(reset!);

    await waitForList();
    expect(await screen.findByRole('article', { name: 'I-1.04 Meeting' })).toBeInTheDocument();
    expect(screen.getByTestId('search')).toBeEmptyDOMElement();
  });

  it('zeigt zu Beginn alle Gebäude offen, ohne Klick und ohne Stockwerksebene', async () => {
    renderAt('/');

    const building = await screen.findByRole('button', { name: 'MCI I 2 Räume, 1 frei' });
    expect(building).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('button', { name: 'MCI IV 1 Raum, 0 frei' })).toHaveAttribute(
      'aria-expanded',
      'true',
    );
    expect(screen.getAllByRole('article')).toHaveLength(3);
    expect(screen.queryByRole('button', { name: /Obergeschoss/ })).not.toBeInTheDocument();
  });

  it('öffnet nach einem Filterwechsel zugeklappte Gebäude wieder', async () => {
    const user = userEvent.setup();
    renderAt('/');
    await user.click(await screen.findByRole('button', { name: 'MCI I 2 Räume, 1 frei' }));
    expect(screen.queryByRole('article', { name: 'I-1.04 Meeting' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('checkbox', { name: 'Nur barrierefreie Räume' }));

    expect(await screen.findByRole('article', { name: 'I-1.04 Meeting' })).toBeInTheDocument();
  });

  it('klappt mit einer Schaltfläche alles zu und wieder auf', async () => {
    const user = userEvent.setup();
    renderAt('/');

    await user.click(await screen.findByRole('button', { name: 'Alle zuklappen' }));
    expect(screen.queryByRole('article')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'MCI I 2 Räume, 1 frei' })).toHaveAttribute(
      'aria-expanded',
      'false',
    );

    await user.click(screen.getByRole('button', { name: 'Alle aufklappen' }));
    expect(screen.getAllByRole('article')).toHaveLength(3);
  });

  it('lässt den Fokus auf „Alle zuklappen“, die nur ihren Text wechselt', async () => {
    // Früher zwei Schaltflächen, die gedrückte danach deaktiviert: der Fokus fiel auf body (Bug INT-69)
    renderAt('/');
    const toggle = await screen.findByRole('button', { name: 'Alle zuklappen' });
    toggle.focus();
    await userEvent.keyboard('{Enter}');
    expect(toggle).toHaveAccessibleName('Alle aufklappen');
    expect(toggle).toBeEnabled();
    expect(toggle).toHaveFocus();

    await userEvent.keyboard(' ');
    expect(toggle).toHaveAccessibleName('Alle zuklappen');
    expect(toggle).toHaveFocus();
  });

  it('setzt nach „Filter zurücksetzen“ den Fokus auf das erste Filterfeld', async () => {
    // Die Schaltfläche verschwindet mit dem letzten Filter; der Fokus fiel auf body (Bug INT-69)
    const user = userEvent.setup();
    renderAt('/?plaetze=4');
    const reset = await screen.findByRole('button', { name: 'Filter zurücksetzen' });
    reset.focus();
    await user.keyboard('{Enter}');

    await waitFor(() => expect(screen.getByTestId('search')).toBeEmptyDOMElement());
    expect(screen.queryByRole('button', { name: 'Filter zurücksetzen' })).not.toBeInTheDocument();
    expect(screen.getByLabelText('Gebäude')).toHaveFocus();
  });

  it('setzt am Handy nach dem Zurücksetzen im leeren Zustand den Fokus auf „Filter“', async () => {
    setViewport(false);
    const user = userEvent.setup();
    renderAt('/?plaetze=500');
    await screen.findByRole('heading', { name: 'Keine Räume gefunden' });

    await user.click(screen.getByRole('button', { name: 'Filter zurücksetzen' }));

    await waitFor(() => expect(screen.getByRole('button', { name: 'Filter' })).toHaveFocus());
  });

  it('setzt am Handy im Filter-Sheet nach dem Zurücksetzen den Fokus auf das erste Feld', async () => {
    setViewport(false);
    const user = userEvent.setup();
    renderAt('/?plaetze=4');
    await user.click(await screen.findByRole('button', { name: 'Filter, 1 aktiv' }));
    const dialog = await screen.findByRole('dialog', { name: 'Filter' });

    await user.click(within(dialog).getByRole('button', { name: 'Filter zurücksetzen' }));

    await waitFor(() => expect(within(dialog).getByLabelText('Gebäude')).toHaveFocus());
    expect(dialog).toBeInTheDocument();
  });

  it('ordnet die Räume nach Gebäude und darin nach Stockwerk', async () => {
    renderAt('/');
    await waitForList();

    // Gruppen, keine Landmarken: eine Region je Gebäude wäre Ballast
    expect(screen.queryByRole('region', { name: 'MCI I' })).toBeNull();
    const rooms = within(screen.getByRole('list', { name: 'MCI I' }))
      .getAllByRole('heading', { level: 3 })
      .map((heading) => heading.textContent);
    expect(rooms).toEqual(['I-1.04 Meeting', 'I-2.01 Konferenz']);
  });

  it('klappt ein Gebäude zu und wieder auf', async () => {
    const user = userEvent.setup();
    renderAt('/');
    await waitForList();

    const building = screen.getByRole('button', { name: 'MCI I 2 Räume, 1 frei' });
    await user.click(building);
    expect(building).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('article', { name: 'I-2.01 Konferenz' })).not.toBeInTheDocument();
    expect(screen.getByRole('article', { name: 'IV-0.01 Altbau Salon' })).toBeInTheDocument();

    await user.click(building);
    expect(screen.getByRole('article', { name: 'I-2.01 Konferenz' })).toBeInTheDocument();
  });

  it('sagt im Filter, wenn Gebäude und Ausstattung nicht laden, und lädt sie auf Wunsch neu', async () => {
    let failing = true;
    fetchMock = installFakeApi({
      other: ({ url }) =>
        failing && (url.pathname.endsWith('/buildings') || url.pathname.endsWith('/tags'))
          ? new Response('{}', { status: 500 })
          : undefined,
    });
    const user = userEvent.setup();
    renderAt('/');

    // Vorher fehlten Gebäudeauswahl und Ausstattung still, ohne Hinweis
    expect(
      await screen.findByText(
        'Gebäude und Ausstattung konnten nicht geladen werden. Die übrigen Filter gehen.',
      ),
    ).toBeInTheDocument();
    expect(screen.queryByRole('checkbox', { name: 'Beamer' })).not.toBeInTheDocument();

    failing = false;
    await user.click(screen.getByRole('button', { name: 'Filter neu laden' }));

    expect(await screen.findByRole('checkbox', { name: 'Beamer' })).toBeInTheDocument();
    expect(
      screen.queryByText(
        'Gebäude und Ausstattung konnten nicht geladen werden. Die übrigen Filter gehen.',
      ),
    ).not.toBeInTheDocument();
  });

  it('zeigt bei einem Serverfehler eine Meldung mit erneutem Laden', async () => {
    fetchMock.mockImplementation(async () => new Response('{}', { status: 500 }));
    renderAt('/');

    expect(
      await screen.findByRole('heading', { name: 'Räume konnten nicht geladen werden' }),
    ).toBeInTheDocument();
    // Der Server hat geantwortet, nur mit Fehler: nicht „Der Server antwortet nicht“
    expect(
      screen.getByText('Der Server hat einen Fehler gemeldet. Versuch es gleich noch einmal.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Erneut laden' })).toBeInTheDocument();
  });

  it('lädt die Liste alle 15 Sekunden neu', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    renderAt('/');
    await waitForList();
    expect(roomRequests(fetchMock)).toHaveLength(1);

    await vi.advanceTimersByTimeAsync(14_000);
    expect(roomRequests(fetchMock)).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(1_500);
    expect(roomRequests(fetchMock)).toHaveLength(2);
  });

  it('lädt neu, wenn das Fenster wieder den Fokus bekommt', async () => {
    renderAt('/');
    await waitForList();

    window.dispatchEvent(new Event('visibilitychange'));

    await waitFor(() => expect(roomRequests(fetchMock)).toHaveLength(2));
  });

  it('legt die Filter am Handy in ein Panel hinter der Schaltfläche Filter', async () => {
    setViewport(false);
    const user = userEvent.setup();
    renderAt('/?tags=1');
    await waitForList();

    expect(screen.queryByLabelText('Gebäude')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Filter, 1 aktiv' }));

    const dialog = await screen.findByRole('dialog', { name: 'Filter' });
    expect(within(dialog).getByLabelText('Gebäude')).toBeInTheDocument();
    expect(within(dialog).getByRole('checkbox', { name: 'Beamer' })).toBeChecked();
    expect(within(dialog).getByRole('button', { name: '3 Räume anzeigen' })).toBeInTheDocument();
  });

  it('nennt im Filter-Sheet keine alte Trefferzahl, solange ein neuer Filter lädt', async () => {
    setViewport(false);
    let release: () => void = () => {};
    const slow = new Promise<void>((resolve) => {
      release = resolve;
    });
    fetchMock = installFakeApi({
      other: async ({ url }) => {
        if (url.pathname.endsWith('/rooms') && url.searchParams.get('minSeats') === '40') {
          await slow;
        }
        return undefined;
      },
    });
    const user = userEvent.setup();
    renderAt('/');
    await waitForList();
    await user.click(screen.getByRole('button', { name: 'Filter' }));
    const dialog = await screen.findByRole('dialog', { name: 'Filter' });
    expect(within(dialog).getByRole('button', { name: '3 Räume anzeigen' })).toBeInTheDocument();

    fireEvent.change(within(dialog).getByLabelText('Sitzplätze mindestens'), {
      target: { value: '40' },
    });

    // Vorher stand hier noch „3 Räume anzeigen“, bis die Antwort kam
    const button = await within(dialog).findByRole('button', { name: 'Räume anzeigen' });
    expect(button).toHaveAttribute('aria-busy', 'true');
    release();
    expect(
      await within(dialog).findByRole('button', { name: '0 Räume anzeigen' }),
    ).not.toHaveAttribute('aria-busy');
  });
});
