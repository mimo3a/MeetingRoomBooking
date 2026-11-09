import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { toast } from 'sonner';
import { tokenStore } from '@/auth/tokenStore';
import { Toaster } from '@/components/ui/Toaster';
import { viennaTime } from '@/lib/zone';
import { StatisticsPage } from '@/pages/StatisticsPage';
import { installFakeApi, json, networkError, users } from '@/test/fakeApi';
import { FAKE_CSV, createFakeStatsApi, fakeStats, type FakeStatsApi } from '@/test/fakeStatsApi';

/** Mittwoch, 4. November 2026, 10:42 in Wien: im Wintersemester 2026/27. */
const NOW = viennaTime(2026, 11, 4, 10, 42);

function LocationProbe() {
  const { search } = useLocation();
  return <p data-testid="location">{search}</p>;
}

function renderPage({
  path = '/statistik',
  api = createFakeStatsApi(),
}: { path?: string; api?: FakeStatsApi } = {}) {
  const fetchMock = installFakeApi({ other: api.handle });
  tokenStore.set(`token-${users.ADMIN.id}`);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="statistik" element={<StatisticsPage />} />
        </Routes>
        <LocationProbe />
      </MemoryRouter>
      <Toaster />
    </QueryClientProvider>,
  );
  return { api, fetchMock };
}

function user() {
  return userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
}

/** Parameter der letzten Abfrage an `GET /admin/stats`. */
function lastQuery(api: FakeStatsApi): Record<string, string> {
  return Object.fromEntries(api.queries.at(-1) ?? []);
}

function location() {
  return screen.getByTestId('location').textContent ?? '';
}

/** Geschützte Leerzeichen als normale. */
const plain = (text: string | null) => (text ?? '').replace(/[\u00a0\u202f]/g, ' ');

function section(name: string) {
  return screen.getByRole('region', { name });
}

async function showTable(user: ReturnType<typeof userEvent.setup>, title: string) {
  const group = await screen.findByRole('group', { name: `Darstellung ${title}` });
  await user.click(within(group).getByRole('button', { name: 'Tabelle' }));
  return within(section(title)).getByRole('table');
}

describe('StatisticsPage', () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true, now: NOW });
  });

  afterEach(() => {
    toast.dismiss();
    cleanup();
    vi.runOnlyPendingTimers();
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    tokenStore.clear();
  });

  describe('Zeitraum, Zeiteinheit und Gebäude', () => {
    it('fragt beim Öffnen das laufende Semester bis heute je Woche für alle Gebäude ab', async () => {
      const { api } = renderPage();

      expect(await screen.findByRole('heading', { level: 2, name: 'Kennzahlen' })).toBeVisible();
      expect(lastQuery(api)).toEqual({ from: '2026-09-01', to: '2026-11-04', granularity: 'week' });
      expect(
        screen.getByText(
          'Wintersemester 2026/27, 1. September bis 4. November 2026 · alle Gebäude',
        ),
      ).toBeInTheDocument();
      const range = screen.getByRole('group', { name: 'Zeitraum' });
      expect(within(range).getByRole('button', { name: 'Semester' })).toHaveAttribute(
        'aria-pressed',
        'true',
      );
      expect(range).toHaveAccessibleDescription(
        '„Semester“ ist das Wintersemester 2026/27 ab 1. September 2026. Jede Schnellwahl reicht bis heute.',
      );
      expect(screen.getByLabelText('Von')).toHaveValue('2026-09-01');
      expect(screen.getByLabelText('Bis')).toHaveValue('2026-11-04');
      const unit = screen.getByRole('group', { name: 'Zeiteinheit' });
      expect(within(unit).getByRole('button', { name: 'Woche' })).toHaveAttribute(
        'aria-pressed',
        'true',
      );
      // Standard: nichts zurückzusetzen
      expect(
        screen.queryByRole('button', { name: 'Auswahl zurücksetzen' }),
      ).not.toBeInTheDocument();
    });

    it('wechselt mit der Schnellwahl auf diese Woche je Tag und hält die Wahl in der Adresse', async () => {
      const u = user();
      const { api } = renderPage();
      await screen.findByRole('heading', { level: 2, name: 'Kennzahlen' });

      await u.click(screen.getByRole('button', { name: 'Diese Woche' }));

      await waitFor(() =>
        expect(lastQuery(api)).toEqual({
          from: '2026-11-02',
          to: '2026-11-04',
          granularity: 'day',
        }),
      );
      expect(location()).toBe('?zeitraum=woche');
      expect(screen.getByRole('button', { name: 'Diese Woche' })).toHaveAttribute(
        'aria-pressed',
        'true',
      );

      await u.click(screen.getByRole('button', { name: 'Dieser Monat' }));
      await waitFor(() => expect(lastQuery(api)).toMatchObject({ from: '2026-11-01' }));
      expect(location()).toBe('?zeitraum=monat');
    });

    it('nimmt eigene Tage, Zeiteinheit und Gebäude und setzt alles mit einem Klick zurück', async () => {
      const u = user();
      const { api } = renderPage();
      await screen.findByRole('heading', { level: 2, name: 'Kennzahlen' });

      fireEvent.change(screen.getByLabelText('Von'), { target: { value: '2026-10-01' } });
      await waitFor(() =>
        expect(lastQuery(api)).toEqual({
          from: '2026-10-01',
          to: '2026-11-04',
          granularity: 'week',
        }),
      );
      expect(location()).toBe('?zeitraum=eigener&von=2026-10-01&bis=2026-11-04');
      // Kein Umschalter der Schnellwahl ist mehr gedrückt
      for (const button of within(screen.getByRole('group', { name: 'Zeitraum' })).getAllByRole(
        'button',
      )) {
        expect(button).toHaveAttribute('aria-pressed', 'false');
      }

      await u.click(
        within(screen.getByRole('group', { name: 'Zeiteinheit' })).getByRole('button', {
          name: 'Monat',
        }),
      );
      await waitFor(() => expect(lastQuery(api)).toMatchObject({ granularity: 'month' }));

      await u.selectOptions(screen.getByLabelText('Gebäude'), 'MCI IV');
      await waitFor(() => expect(lastQuery(api)).toMatchObject({ building: '4' }));
      expect(await screen.findByText(/· MCI IV$/)).toBeInTheDocument();
      expect(screen.getByRole('option', { name: 'MCI V (deaktiviert)' })).toBeInTheDocument();

      await u.click(screen.getByRole('button', { name: 'Auswahl zurücksetzen' }));
      await waitFor(() => expect(location()).toBe(''));
      // Die Schaltfläche ist weg; der Fokus steht auf der Schnellwahl des Standards, nicht auf body
      expect(
        screen.queryByRole('button', { name: 'Auswahl zurücksetzen' }),
      ).not.toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Semester' })).toHaveFocus();
      expect(screen.getByRole('button', { name: 'Semester' })).toHaveAttribute(
        'aria-pressed',
        'true',
      );
      // Der Standard ist schon geladen und noch frisch: kein neuer Abruf, derselbe Stand
      expect(
        screen.getByText(
          'Wintersemester 2026/27, 1. September bis 4. November 2026 · alle Gebäude',
        ),
      ).toBeInTheDocument();
      expect(location()).toBe('');
    });

    it('fragt bei „Bis“ vor „Von“ nicht ab und sagt am Feld, was nicht passt', async () => {
      const { api } = renderPage({ path: '/statistik?von=2026-10-10&bis=2026-10-01' });

      expect(await screen.findByRole('heading', { name: 'Zeitraum passt nicht' })).toBeVisible();
      expect(api.queries).toHaveLength(0);
      expect(screen.getByLabelText('Bis')).toHaveAccessibleDescription(
        '„Bis“ liegt vor „Von“. Wähle einen Tag ab dem ersten.',
      );
      expect(screen.getByLabelText('Bis')).toHaveAttribute('aria-invalid', 'true');
      expect(screen.getByRole('button', { name: 'CSV herunterladen' })).toHaveAttribute(
        'aria-disabled',
        'true',
      );
      expect(screen.getByText('Wähle einen gültigen Zeitraum')).toBeInTheDocument();
    });

    it('sagt bei einem unbekannten Gebäude aus dem Link, was los ist, und zeigt auf Wunsch alle', async () => {
      const u = user();
      const { api } = renderPage({ path: '/statistik?gebaeude=99' });

      expect(await screen.findByRole('heading', { name: 'Gebäude nicht gefunden' })).toBeVisible();
      expect(screen.getByRole('option', { name: 'Gebäude aus dem Link' })).toBeInTheDocument();

      await u.click(screen.getByRole('button', { name: 'Alle Gebäude zeigen' }));

      expect(await screen.findByRole('heading', { level: 2, name: 'Kennzahlen' })).toBeVisible();
      expect(lastQuery(api)).not.toHaveProperty('building');
      // Die Schaltfläche ist mit dem Hinweis verschwunden; der Fokus steht auf der Wahl des Gebäudes
      expect(screen.getByLabelText('Gebäude')).toHaveFocus();
      expect(screen.getByLabelText('Gebäude')).toHaveValue('');
    });
  });

  describe('Auswertungen', () => {
    it('zeigt die Kennzahlen mit Ghost-Rate und Ø Dauer, nicht berechenbare als „–“', async () => {
      renderPage();
      const kpis = within(await screen.findByRole('region', { name: 'Kennzahlen' }));

      const ghost = kpis.getByText('Ghost-Rate').closest('div')!;
      expect(plain(ghost.textContent)).toBe('Ghost-Rate8,9 %14 von 158 ohne Check-in verfallen');
      expect(plain(kpis.getByText('Ø Dauer').closest('div')!.textContent)).toContain('148 Min');
      expect(plain(kpis.getByText('Buchungen').closest('div')!.textContent)).toContain('163');
    });

    it('zeigt ohne Öffnungszeit „–“ mit dem Wort für Screenreader statt 0', async () => {
      renderPage({ path: '/statistik?gebaeude=4' });
      const kpis = within(await screen.findByRole('region', { name: 'Kennzahlen' }));

      const utilization = kpis.getByText('Auslastung').closest('div')!;
      expect(within(utilization).getByText('kein Wert')).toHaveClass('sr-only');
      expect(utilization).toHaveTextContent('Keine Öffnungszeit im Zeitraum');
      // Auch „Gebucht“ sagt, warum es keinen Wert gibt, statt „– der Öffnungszeit war gebucht“
      const booked = kpis.getByText('Gebucht').closest('div')!;
      expect(within(booked).getByText('kein Wert')).toHaveClass('sr-only');
      expect(booked).toHaveTextContent('Keine Öffnungszeit im Zeitraum');
      expect(booked).not.toHaveTextContent('der Öffnungszeit war gebucht');
      expect(
        screen.getByText('Kein Raum hat eine Öffnungszeit, deshalb gibt es keine Rangliste.'),
      ).toBeInTheDocument();
    });

    it('sagt bei der Ghost-Rate ohne entschiedene Buchung, warum es keinen Wert gibt', async () => {
      // „Entschieden“ heißt im Backend: eingecheckt oder Frist ohne Check-in abgelaufen
      const api = createFakeStatsApi({
        stats: (params) => {
          const body = fakeStats(params);
          return json(200, {
            ...body,
            summary: { ...body.summary, noShows: 0, decided: 0, ghostRatePercent: null },
          });
        },
      });
      renderPage({ api });
      const kpis = within(await screen.findByRole('region', { name: 'Kennzahlen' }));

      const ghost = kpis.getByText('Ghost-Rate').closest('div')!;
      expect(within(ghost).getByText('kein Wert')).toHaveClass('sr-only');
      expect(ghost).toHaveTextContent('Noch keine Buchung mit Check-in oder abgelaufener Frist');
    });

    it('beschreibt die Diagramme als Bild mit Namen für Screenreader', async () => {
      renderPage();
      await screen.findByRole('heading', { level: 2, name: 'Kennzahlen' });

      expect(
        within(section('Auslastung pro Raum')).getByRole('img', {
          name: /^Balkendiagramm Auslastung pro Raum, 3 Räume: am höchsten I-2\.01 Konferenz mit 71\s%, am niedrigsten I-0\.99 Alter Lesesaal mit 5\s%\./,
        }),
      ).toBeInTheDocument();
      expect(
        within(section('Buchungen über die Zeit')).getByRole('img', {
          name: /^Liniendiagramm Buchungen je Woche, 10 Werte/,
        }),
      ).toBeInTheDocument();
      expect(
        screen.getByText(/Ohne Öffnungszeit, daher ohne Wert:/, { selector: 'p' }),
      ).toHaveTextContent('IV-0.01 Altbau Salon');
      // Über dem Diagramm steht nur, was es zeigt; „Gebucht“ und „Ghost-Rate“ erklärt die Tabelle
      expect(
        screen.getByText(
          'Belegte Zeit (eingecheckt) in Prozent der Öffnungszeit, die höchste zuerst.',
          { selector: 'p' },
        ),
      ).toBeInTheDocument();
    });

    it('schaltet „Auslastung pro Raum“ auf eine beschriftete Tabelle mit allen Räumen um', async () => {
      const u = user();
      renderPage();

      const table = await showTable(u, 'Auslastung pro Raum');

      expect(table).toHaveAccessibleName(
        'Belegte Zeit (eingecheckt) in Prozent der Öffnungszeit, die höchste zuerst. Gebucht: gebuchte Zeit in der Öffnungszeit, auch ohne Check-in. Ghost-Rate: Anteil der Buchungen, die ohne Check-in verfallen sind.',
      );
      const group = screen.getByRole('group', { name: 'Darstellung Auslastung pro Raum' });
      expect(within(group).getByRole('button', { name: 'Tabelle' })).toHaveAttribute(
        'aria-pressed',
        'true',
      );
      expect(within(section('Auslastung pro Raum')).queryByRole('img')).not.toBeInTheDocument();
      const rows = within(table).getAllByRole('row').slice(1);
      expect(rows.map((row) => within(row).getByRole('rowheader').textContent)).toEqual([
        'I-2.01 Konferenz',
        'I-1.04 Meeting',
        'I-0.99 Alter Lesesaal (deaktiviert)',
        'IV-0.01 Altbau Salon',
      ]);
      expect(
        within(table)
          .getAllByRole('columnheader')
          .map((th) => th.textContent),
      ).toEqual(['Raum', 'Gebäude', 'Auslastung', 'Gebucht', 'Buchungen', 'Ghost-Rate']);
      expect(rows[0]!.textContent && plain(rows[0]!.textContent)).toBe(
        'I-2.01 KonferenzMCI I71 %75,2 %924,4 %',
      );
      expect(within(rows[3]!).getAllByText('kein Wert')).toHaveLength(3);

      // Zurück zum Diagramm
      await u.click(within(group).getByRole('button', { name: 'Diagramm' }));
      expect(within(section('Auslastung pro Raum')).getByRole('img')).toBeInTheDocument();
    });

    it('zeigt die Zeitreihe als Tabelle je Woche und sagt, dass die erste Woche früher beginnt und die letzte noch läuft', async () => {
      const u = user();
      renderPage();

      const table = await showTable(u, 'Buchungen über die Zeit');

      expect(table).toHaveAccessibleName(
        'Buchungen je Woche nach ihrem Beginn, ohne Stornos. Die erste Woche beginnt vor dem Zeitraum; gezählt sind dort nur Buchungen ab 1. September 2026. Die letzte Woche läuft noch; gezählt sind dort nur Buchungen bis jetzt.',
      );
      const rows = within(table).getAllByRole('row').slice(1);
      expect(rows).toHaveLength(10);
      expect(plain(rows[0]!.textContent)).toBe('KW 36 ab Mo., 31. Aug.34,5 h');
      // Am Mittwoch zählt die KW 45 erst zweieinhalb Tage: Die Zeile sagt das
      expect(plain(rows.at(-1)!.textContent)).toMatch(/^KW 45 ab Mo., 2. Nov., läuft noch\d/);
      expect(within(rows[8]!).queryByText(/läuft noch/)).not.toBeInTheDocument();
    });

    it('zeigt die Stoßzeiten als Raster mit Zahlen und als Rangliste, die stärkste Stunde zuerst', async () => {
      const u = user();
      renderPage();
      await screen.findByRole('heading', { level: 2, name: 'Kennzahlen' });

      const grid = within(section('Stoßzeiten')).getByRole('table', {
        name: 'Stoßzeiten: durchschnittlich gleichzeitig belegte Räume je Wochentag und Stunde',
      });
      const tenOClock = within(grid)
        .getByRole('rowheader', { name: '10:00 bis 11:00' })
        .closest('tr')!;
      const cells = within(tenOClock).getAllByRole('cell');
      expect(cells).toHaveLength(7);
      // Dienstag (zweite Spalte) ist die stärkste Stunde, auf der dunkelsten Stufe mit heller Zahl
      expect(cells[1]).toHaveTextContent('3,2');
      expect(cells[1]).toHaveClass('heat-4', 'text-surface');
      // Im Kontrastmodus behalten die Stufen ihre geprüften Farben, sonst wären alle gleich
      expect(cells[1]).toHaveClass('forced-colors:forced-color-adjust-none');
      expect(cells[6]).toHaveTextContent('0');
      expect(cells[6]).not.toHaveClass('forced-colors:forced-color-adjust-none');
      expect(within(grid).getAllByRole('columnheader')[2]).toHaveTextContent('Dienstag');

      const ranked = await showTable(u, 'Stoßzeiten');
      const first = within(ranked).getAllByRole('row')[1]!;
      expect(plain(first.textContent)).toBe('Dienstag10:00 bis 11:003,228,8 h');
      expect(ranked).toHaveAccessibleName(
        /Die stärkste Stunde zuerst; Stunden ohne Belegung fehlen\.$/,
      );
    });

    it('zeigt Top 5 und Flop 5 als Tabellen und sagt, wenn sich die Listen überschneiden', async () => {
      renderPage();
      const top = await screen.findByRole('table', {
        name: 'Top 5: die höchste Auslastung zuerst',
      });
      const flop = screen.getByRole('table', { name: 'Flop 5: die niedrigste Auslastung zuerst' });

      const names = (table: HTMLElement) =>
        within(table)
          .getAllByRole('rowheader')
          .map((cell) => cell.querySelector('span')?.textContent);
      expect(names(top)).toEqual(['I-2.01 Konferenz', 'I-1.04 Meeting', 'I-0.99 Alter Lesesaal']);
      expect(names(flop)).toEqual(['I-0.99 Alter Lesesaal', 'I-1.04 Meeting', 'I-2.01 Konferenz']);
      // Name und Gebäude als zwei Teile vorgelesen, der deaktivierte Raum mit Vermerk
      expect(within(flop).getAllByRole('rowheader')[0]).toHaveAccessibleName(
        'I-0.99 Alter Lesesaal, MCI I, deaktiviert',
      );
      expect(
        screen.getByText(
          'Bei weniger als zehn Räumen mit Öffnungszeit stehen manche Räume in beiden Listen.',
        ),
      ).toBeInTheDocument();
    });

    it('behält die gewählte Darstellung, wenn sich der Zeitraum ändert', async () => {
      const u = user();
      renderPage();
      await showTable(u, 'Auslastung pro Raum');

      await u.click(screen.getByRole('button', { name: 'Diese Woche' }));

      await waitFor(() => expect(location()).toBe('?zeitraum=woche'));
      expect(within(section('Auslastung pro Raum')).getByRole('table')).toBeInTheDocument();
    });
  });

  describe('Laden und Fehler', () => {
    it('sagt, wenn der Server nicht antwortet, und lädt auf Wunsch neu', async () => {
      const u = user();
      let fail = true;
      const api = createFakeStatsApi({
        stats: () => (fail ? json(500, { detail: 'kaputt' }) : undefined),
      });
      renderPage({ api });

      expect(
        await screen.findByRole('heading', { name: 'Statistik konnte nicht geladen werden' }),
      ).toBeVisible();
      expect(
        screen.getByText('Der Server hat einen Fehler gemeldet. Versuch es gleich noch einmal.'),
      ).toBeInTheDocument();

      fail = false;
      await u.click(screen.getByRole('button', { name: 'Erneut laden' }));

      expect(await screen.findByRole('heading', { level: 2, name: 'Kennzahlen' })).toBeVisible();
    });

    it('nennt den Stand nur, solange der Zeitraum bis jetzt reicht', async () => {
      renderPage();
      await screen.findByRole('heading', { level: 2, name: 'Kennzahlen' });
      // Semester bis heute: der Server schneidet bei „jetzt“ (10:42) ab
      expect(screen.getByText(/^Stand 10:42 Uhr\. Die Statistik zählt nur Summen/)).toBeVisible();

      cleanup();
      renderPage({ path: '/statistik?zeitraum=eigener&von=2026-10-01&bis=2026-10-15' });
      await screen.findByRole('heading', { level: 2, name: 'Kennzahlen' });
      // Ein vergangener Zeitraum endet um Mitternacht; „Stand 00:00 Uhr“ wäre falsch
      expect(screen.getByText(/^Die Statistik zählt nur Summen/)).toBeVisible();
      expect(screen.queryByText(/Stand \d/)).not.toBeInTheDocument();
    });

    it('meldet einen neuen Stand höflich für Screenreader', async () => {
      renderPage();
      await screen.findByRole('heading', { level: 2, name: 'Kennzahlen' });

      expect(
        screen.getByText('Statistik 1. September bis 4. November 2026 geladen'),
      ).toHaveAttribute('role', 'status');
    });
  });

  describe('CSV herunterladen', () => {
    function stubDownload() {
      const created: Blob[] = [];
      vi.stubGlobal(
        'URL',
        Object.assign(URL, {
          createObjectURL: vi.fn((blob: Blob) => {
            created.push(blob);
            return 'blob:statistik';
          }),
          revokeObjectURL: vi.fn(),
        }),
      );
      const clicks: HTMLAnchorElement[] = [];
      vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
        this: HTMLAnchorElement,
      ) {
        clicks.push(this);
      });
      return { created, clicks };
    }

    it('lädt dieselbe Auswahl mit Token als Datei mit dem Namen vom Server', async () => {
      const u = user();
      const { created, clicks } = stubDownload();
      const { api } = renderPage({ path: '/statistik?zeitraum=monat&gebaeude=1' });
      await screen.findByRole('heading', { level: 2, name: 'Kennzahlen' });

      await u.click(screen.getByRole('button', { name: 'CSV herunterladen' }));

      await waitFor(() => expect(clicks).toHaveLength(1));
      expect(api.downloads).toHaveLength(1);
      expect(Object.fromEntries(api.downloads[0]!.params)).toEqual({
        from: '2026-11-01',
        to: '2026-11-04',
        granularity: 'day',
        building: '1',
      });
      expect(api.downloads[0]!.headers.get('Authorization')).toBe(`Bearer token-${users.ADMIN.id}`);
      expect(api.downloads[0]!.headers.get('Accept')).toContain('text/csv');
      expect(clicks[0]!.download).toBe('statistik_2026-11-01_2026-11-04.csv');
      expect(clicks[0]!.href).toBe('blob:statistik');
      // Die Datei kommt Byte für Byte so, wie der Server sie schickt, mit BOM für Excel
      const bytes = new Uint8Array(await created[0]!.arrayBuffer());
      expect([...bytes.slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
      expect(new TextDecoder('utf-8', { ignoreBOM: true }).decode(bytes)).toBe(FAKE_CSV);
      expect(await screen.findByText('CSV heruntergeladen')).toBeInTheDocument();
    });

    it('nimmt ohne Namen vom Server „statistik_von_bis.csv“', async () => {
      const u = user();
      const { clicks } = stubDownload();
      const api = createFakeStatsApi({ csv: () => new Response(FAKE_CSV, { status: 200 }) });
      renderPage({ api });
      await screen.findByRole('heading', { level: 2, name: 'Kennzahlen' });

      await u.click(screen.getByRole('button', { name: 'CSV herunterladen' }));

      await waitFor(() => expect(clicks).toHaveLength(1));
      expect(clicks[0]!.download).toBe('statistik_2026-09-01_2026-11-04.csv');
    });

    it('sagt, wenn die Datei nicht kommt, und speichert nichts', async () => {
      const u = user();
      const { clicks } = stubDownload();
      const api = createFakeStatsApi({ csv: () => networkError() });
      renderPage({ api });
      await screen.findByRole('heading', { level: 2, name: 'Kennzahlen' });

      await u.click(screen.getByRole('button', { name: 'CSV herunterladen' }));

      expect(await screen.findByText('CSV konnte nicht geladen werden')).toBeInTheDocument();
      expect(
        screen.getByText(
          'Keine Verbindung zum Server. Prüfe deine Verbindung und versuch es noch einmal.',
        ),
      ).toBeInTheDocument();
      expect(clicks).toHaveLength(0);
    });

    it('lädt ohne gültigen Zeitraum nichts herunter', async () => {
      const u = user();
      const { clicks } = stubDownload();
      const { api } = renderPage({ path: '/statistik?von=2026-12-01&bis=2026-12-02' });
      await screen.findByRole('heading', { name: 'Zeitraum passt nicht' });

      await u.click(screen.getByRole('button', { name: 'CSV herunterladen' }));

      expect(api.downloads).toHaveLength(0);
      expect(clicks).toHaveLength(0);
    });
  });
});
