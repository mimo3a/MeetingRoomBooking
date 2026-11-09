import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { clearNetworkChoice, saveNetworkChoice } from '@/booking/network';
import { RoomsPage } from '@/pages/RoomsPage';
import { installFakeApi, json } from '@/test/fakeApi';
import { viennaTime } from '@/lib/zone';
import { wholeText } from '@/test/text';

// Belegung der Raumliste (INT-23). Die Tests der Liste selbst stehen in RoomsPage.test.tsx.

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

function timelineRequests(fetchMock: ReturnType<typeof installFakeApi>) {
  return fetchMock.mock.calls
    .map(([url]) => String(url))
    .filter((url) => url.includes('/timeline'));
}

function rowOf(name: string) {
  return screen.getByRole('rowheader', { name }).closest<HTMLElement>('[role="row"]')!;
}

describe('RoomsPage, Belegung', () => {
  let fetchMock: ReturnType<typeof installFakeApi>;

  beforeEach(() => {
    // Mittwoch, 14. Oktober 2026, 10:42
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

  // INT-29: Die Belegung bietet heute erst ab jetzt plus Vorlauf an, je Raum mit seiner Gehzeit
  it('kennzeichnet in der Belegung die Zeit vor dem frühesten Beginn, ohne Wahl 60 Minuten', async () => {
    renderAt('/?ansicht=belegung');

    expect(
      await screen.findByText('Nicht im MCI-Netz: buchbar ab 11:45, 60 Minuten Vorlauf.'),
    ).toBeInTheDocument();
    expect(
      within(rowOf('I-1.04 Meeting')).getByRole('gridcell', {
        name: '11:00 bis 11:15, frei, erst ab 11:45 buchbar',
      }),
    ).toBeInTheDocument();
  });

  it('rechnet im simulierten Netz des Gebäudes je Raum mit seiner Gehzeit', async () => {
    saveNetworkChoice(1);
    renderAt('/?ansicht=belegung');

    // I-1.04 hat 4 Min Gehzeit (ab 11:00), I-2.01 hat 6 Min (10:42 plus 7 Minuten: ab 11:00)
    expect(
      await screen.findByText(
        'Im Netz von MCI I (Simulation): buchbar ab 11:00, Gehzeit 4 bis 6 Min je nach Raum.',
      ),
    ).toBeInTheDocument();
    await waitFor(() =>
      expect(
        within(rowOf('I-1.04 Meeting')).getByRole('gridcell', {
          name: '10:45 bis 11:00, frei, erst ab 11:00 buchbar',
        }),
      ).toBeInTheDocument(),
    );
    expect(
      within(rowOf('I-1.04 Meeting')).getByRole('gridcell', { name: '11:00 bis 11:15, frei' }),
    ).toBeInTheDocument();
  });

  it('sagt vor der Öffnung nichts zum Vorlauf, wenn er nichts sperrt', async () => {
    // 06:30 im Netz von MCI I: mit der Gehzeit ab 06:45, die Räume öffnen aber erst um 07:00
    vi.setSystemTime(viennaTime(2026, 10, 14, 6, 30));
    saveNetworkChoice(1);
    renderAt('/?ansicht=belegung');

    expect(await screen.findByRole('rowheader', { name: 'I-1.04 Meeting' })).toBeInTheDocument();
    expect(screen.queryByText(/buchbar ab/)).not.toBeInTheDocument();
    expect(
      within(rowOf('I-1.04 Meeting')).getByRole('gridcell', { name: '07:00 bis 07:15, frei' }),
    ).toBeInTheDocument();
  });

  it('zeigt zuerst die Liste und schaltet auf die Belegung des ersten Gebäudes um', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    renderAt('/');

    const views = within(screen.getByRole('group', { name: 'Ansicht' }));
    expect(views.getByRole('button', { name: 'Räume' })).toHaveAttribute('aria-pressed', 'true');
    expect(await screen.findByRole('button', { name: 'Alle zuklappen' })).toBeInTheDocument();
    // Die Liste lädt nur die Tagesbelegung je Gebäude (Zeit zum Status), den Zeitplan nicht
    expect(timelineRequests(fetchMock).every((url) => url.includes('/buildings/'))).toBe(true);

    await user.click(views.getByRole('button', { name: 'Belegung' }));

    expect(screen.getByTestId('search')).toHaveTextContent('?ansicht=belegung');
    expect(
      await screen.findByRole('grid', { name: 'Zeitplan MCI I, Mittwoch, 14. Oktober' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'MCI I' })).toBeInTheDocument();
    // Die Liste lädt die Gebäude auch; die Belegung teilt sich deren Abfrage (gleicher Schlüssel)
    expect(
      timelineRequests(fetchMock).some((url) =>
        url.includes('/buildings/1/timeline?date=2026-10-14'),
      ),
    ).toBe(true);
    expect(screen.queryByRole('button', { name: 'Alle zuklappen' })).not.toBeInTheDocument();
    expect(
      screen.getAllByRole('rowheader').map((header) => header.getAttribute('aria-label')),
    ).toEqual(['I-1.04 Meeting', 'I-2.01 Konferenz']);
  });

  it('wechselt das Gebäude mit den Umschaltern und schreibt es in den Filter', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    renderAt('/?ansicht=belegung');

    const buildings = within(await screen.findByRole('group', { name: 'Gebäude der Belegung' }));
    expect(buildings.getByRole('button', { name: 'MCI I' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await user.click(buildings.getByRole('button', { name: 'MCI IV' }));

    expect(screen.getByTestId('search')).toHaveTextContent('?gebaeude=4&ansicht=belegung');
    expect(
      await screen.findByRole('grid', { name: 'Zeitplan MCI IV, Mittwoch, 14. Oktober' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('rowheader', { name: 'IV-0.01 Altbau Salon' })).toBeInTheDocument();
    // Der Filter in der Seitenspalte zeigt dasselbe Gebäude
    expect(screen.getByRole('combobox', { name: 'Gebäude' })).toHaveValue('4');
  });

  it('zeigt im Filter das Gebäude der Belegung, nicht „Alle Gebäude“', async () => {
    renderAt('/?ansicht=belegung');

    await screen.findByRole('grid', { name: 'Zeitplan MCI I, Mittwoch, 14. Oktober' });
    // Vorher stand im Filter „Alle Gebäude“, während darüber „MCI I“ gewählt war
    const select = screen.getByRole('combobox', { name: 'Gebäude' });
    expect(select).toHaveValue('1');
    expect(within(select).queryByRole('option', { name: 'Alle Gebäude' })).not.toBeInTheDocument();

    fireEvent.change(select, { target: { value: '4' } });
    expect(
      await screen.findByRole('grid', { name: 'Zeitplan MCI IV, Mittwoch, 14. Oktober' }),
    ).toBeInTheDocument();
    expect(
      within(screen.getByRole('group', { name: 'Gebäude der Belegung' })).getByRole('button', {
        name: 'MCI IV',
      }),
    ).toHaveAttribute('aria-pressed', 'true');
  });

  it('wählt das Gebäude am Handy aus einer Auswahl statt aus Umschaltern', async () => {
    setViewport(false);
    renderAt('/?ansicht=belegung');

    await screen.findByRole('grid', { name: 'Zeitplan MCI I, Mittwoch, 14. Oktober' });
    expect(screen.queryByRole('group', { name: 'Gebäude der Belegung' })).not.toBeInTheDocument();
    const select = screen.getByRole('combobox', { name: 'Gebäude' });
    expect(select).toHaveValue('1');

    fireEvent.change(select, { target: { value: '4' } });
    expect(screen.getByTestId('search')).toHaveTextContent('?gebaeude=4&ansicht=belegung');
    expect(
      await screen.findByRole('grid', { name: 'Zeitplan MCI IV, Mittwoch, 14. Oktober' }),
    ).toBeInTheDocument();
  });

  it('behält die Liste, wenn Gebäude oder Filter wechseln', async () => {
    // Wer die Liste gewählt hat (Screenreader, kleiner Bildschirm), bekommt nicht wieder das Raster
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    renderAt('/?ansicht=belegung');

    await screen.findByRole('grid');
    await user.click(
      within(screen.getByRole('group', { name: 'Darstellung' })).getByRole('button', {
        name: 'Liste',
      }),
    );
    await user.click(
      within(screen.getByRole('group', { name: 'Gebäude der Belegung' })).getByRole('button', {
        name: 'MCI IV',
      }),
    );
    expect(await screen.findByRole('list', { name: 'IV-0.01 Altbau Salon' })).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Sitzplätze mindestens'), { target: { value: '2' } });
    expect(await screen.findByRole('list', { name: 'IV-0.01 Altbau Salon' })).toBeInTheDocument();
    expect(screen.queryByRole('grid')).not.toBeInTheDocument();
  });

  it('zeigt den Tag aus dem Filter und behält die Ansicht beim Filtern', async () => {
    renderAt('/?datum=2026-10-15&ansicht=belegung');

    expect(
      await screen.findByRole('grid', { name: 'Zeitplan MCI I, Donnerstag, 15. Oktober' }),
    ).toBeInTheDocument();
    expect(timelineRequests(fetchMock).at(-1)).toContain('date=2026-10-15');

    fireEvent.change(screen.getByLabelText('Sitzplätze mindestens'), { target: { value: '10' } });
    expect(screen.getByTestId('search')).toHaveTextContent(
      '?datum=2026-10-15&plaetze=10&ansicht=belegung',
    );
  });

  it('zeigt alle Räume und sagt es, wenn sich die Filter nicht anwenden lassen', async () => {
    installFakeApi({
      other: ({ url }) => (url.pathname.endsWith('/rooms') ? json(500, {}) : undefined),
    });
    renderAt('/?plaetze=10&ansicht=belegung');

    await screen.findByRole('grid');
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Die Filter ließen sich gerade nicht anwenden. Die Belegung zeigt alle Räume.',
    );
    expect(
      screen.getAllByRole('rowheader').map((header) => header.getAttribute('aria-label')),
    ).toEqual(['I-1.04 Meeting', 'I-2.01 Konferenz']);
  });

  it('sagt bei 404, dass es das Gebäude nicht mehr gibt, und lädt die Gebäude neu', async () => {
    fetchMock = installFakeApi({
      other: ({ url }) =>
        /\/buildings\/\d+\/timeline$/.test(url.pathname)
          ? json(404, { detail: 'Gebäude nicht gefunden.' })
          : undefined,
    });
    renderAt('/?ansicht=belegung');

    expect(
      await screen.findByRole('heading', { level: 3, name: 'Dieses Gebäude gibt es nicht mehr' }),
    ).toBeInTheDocument();
    // Nicht die Meldung für einen Server, der nicht antwortet
    expect(screen.queryByText(/Der Server antwortet nicht/)).not.toBeInTheDocument();
    await waitFor(() =>
      expect(
        fetchMock.mock.calls.filter(([url]) => String(url).endsWith('/buildings')).length,
      ).toBeGreaterThan(1),
    );
  });

  it('zeigt in der Belegung nur Räume, die zu den übrigen Filtern passen', async () => {
    renderAt('/?plaetze=10&ansicht=belegung');

    await screen.findByRole('grid');
    expect(
      screen.getAllByRole('rowheader').map((header) => header.getAttribute('aria-label')),
    ).toEqual(['I-2.01 Konferenz']);
  });

  it('nennt den leeren Zustand eine Ebene unter dem Gebäude (h3 unter h2)', async () => {
    renderAt('/?plaetze=500&ansicht=belegung');

    expect(await screen.findByRole('heading', { level: 2, name: 'MCI I' })).toBeInTheDocument();
    expect(
      await screen.findByRole('heading', { level: 3, name: 'Kein Raum passt zu deinen Filtern' }),
    ).toBeInTheDocument();
  });

  it('öffnet beim Klick in eine freie Lücke den Buchungsdialog mit vorausgefüllter Zeit', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    renderAt('/?ansicht=belegung');

    await screen.findByRole('grid');
    // I-2.01 ist bis 12:00 belegt und von 13:00 bis 15:00 reserviert
    await user.click(
      within(rowOf('I-2.01 Konferenz')).getByRole('gridcell', { name: '15:00 bis 15:15, frei' }),
    );

    const dialog = within(await screen.findByRole('dialog', { name: 'Raum buchen' }));
    expect(dialog.getByText('I-2.01 Konferenz')).toBeInTheDocument();
    expect(dialog.getByText(wholeText(', MCI I'))).toBeInTheDocument();
    expect(dialog.getByLabelText('Datum')).toHaveAccessibleDescription('Mittwoch, 14. Oktober');
    expect(dialog.getByLabelText('Beginn')).toHaveValue('15:00');
    expect(dialog.getByLabelText('Ende')).toHaveValue('16:00');
    await waitFor(() =>
      expect(dialog.getByLabelText('Beginn')).toHaveAccessibleDescription('Frei bis 22:00.'),
    );
    expect(dialog.getByRole('button', { name: 'Buchen' })).toBeEnabled();
  });

  it('zeigt eigene, belegte und reservierte Zeit aus der API', async () => {
    renderAt('/?ansicht=belegung');

    await screen.findByRole('grid');
    const meeting = within(rowOf('I-1.04 Meeting'));
    expect(
      meeting.getByRole('gridcell', { name: '13:00 bis 13:15, meine Buchung von 13:00 bis 14:00' }),
    ).toBeInTheDocument();
    expect(
      within(rowOf('I-2.01 Konferenz')).getByRole('gridcell', {
        name: '11:45 bis 12:00, belegt von 09:00 bis 12:00',
      }),
    ).toBeInTheDocument();
  });
});
