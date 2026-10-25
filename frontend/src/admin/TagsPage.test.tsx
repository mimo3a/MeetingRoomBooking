import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { toast } from 'sonner';
import { Toaster } from '@/components/ui/Toaster';
import { AdminPage } from '@/pages/AdminPage';
import { adminRoom, createFakeAdminApi, type FakeAdminApi } from '@/test/fakeAdminApi';
import { installFakeApi, json, networkError, type FakeApiOverrides } from '@/test/fakeApi';

type Handler = NonNullable<FakeApiOverrides['other']>;

/**
 * Tags-Seite hinter der Route der Verwaltung, mit Toaster und einem Admin-Backend im Speicher.
 * `before` darf einzelne Anfragen abfangen (Fehlerfälle); was es nicht beantwortet, geht an den
 * Speicher. `setup` ändert den Speicher, bevor die Seite lädt.
 */
function renderTags(before?: Handler, setup?: (admin: FakeAdminApi) => void) {
  const admin = createFakeAdminApi();
  setup?.(admin);
  const fetchMock = installFakeApi({
    other: async (request) => (await before?.(request)) ?? admin.handle(request),
  });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/verwaltung/tags']}>
        <Routes>
          <Route path="verwaltung/*" element={<AdminPage />} />
        </Routes>
      </MemoryRouter>
      <Toaster />
    </QueryClientProvider>,
  );
  return { admin, fetchMock };
}

/** Zeile eines Tags in der Liste. */
async function rowOf(name: string) {
  const text = await screen.findByText(name, { selector: 'li p' });
  return text.closest('li')!;
}

function requests(fetchMock: ReturnType<typeof installFakeApi>, method: string, path: string) {
  return fetchMock.mock.calls.filter(
    ([url, init]) =>
      (init?.method ?? 'GET') === method && new URL(String(url), 'http://x').pathname === path,
  );
}

/** Eine Antwort, die erst nach `release()` weitergeht: die Anfrage läuft so lange. */
function gate() {
  let release!: () => void;
  const opened = new Promise<void>((resolve) => {
    release = resolve;
  });
  return { opened, release };
}

/** Wartet, bis die Räume gezählt sind (die Zeile von „Flipchart“ nennt ihre Zahl). */
async function waitForCounts() {
  expect(await within(await rowOf('Flipchart')).findByText('In 3 Räumen')).toBeInTheDocument();
}

describe('TagsPage', () => {
  afterEach(() => {
    // Sonner hält Toasts modulweit und spielt offene einem neuen Toaster wieder vor
    toast.dismiss();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  describe('Liste', () => {
    it('listet alle Tags alphabetisch mit der Zahl ihrer Räume', async () => {
      renderTags();
      await waitForCounts();

      const names = within(screen.getByRole('region', { name: 'Alle Tags' }))
        .getAllByRole('listitem')
        .map((row) => row.querySelector('p')?.textContent);
      expect(names).toEqual([
        'Beamer',
        'Flipchart',
        'Moderationskoffer',
        'Videokonferenz',
        'Whiteboard',
      ]);
      expect(within(await rowOf('Beamer')).getByText('In 3 Räumen')).toBeInTheDocument();
      expect(within(await rowOf('Whiteboard')).getByText('In 1 Raum')).toBeInTheDocument();
      expect(
        within(await rowOf('Moderationskoffer')).getByText('In keinem Raum'),
      ).toBeInTheDocument();
      expect(screen.getByText('5 Tags')).toBeInTheDocument();
    });

    it('zeigt vordefinierte Tags nur lesbar: ohne Aktionen, mit Schloss und Grund', async () => {
      renderTags();

      const row = await rowOf('Beamer');
      expect(within(row).queryByRole('button')).not.toBeInTheDocument();
      expect(within(row).getByText('Vordefiniert', { exact: true })).toBeInTheDocument();
      expect(row.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
      expect(
        screen.getByText(/Vordefinierte Tags gehören zum Kernset der App/),
      ).toBeInTheDocument();
    });

    it('nennt in den Aktionen eigener Tags den Namen des Tags', async () => {
      renderTags();

      const row = await rowOf('Flipchart');
      expect(within(row).getByRole('button', { name: 'Flipchart umbenennen' })).toHaveTextContent(
        'Umbenennen',
      );
      expect(within(row).getByRole('button', { name: 'Flipchart löschen' })).toHaveTextContent(
        'Löschen',
      );
    });

    it('zeigt ohne Tags einen leeren Zustand mit Hinweis aufs Anlegen', async () => {
      renderTags(undefined, (admin) => {
        admin.tags = [];
      });

      // Unter „Alle Tags“ (h2) eine Ebene tiefer, sonst stünde der Zustand neben der Liste
      expect(
        await screen.findByRole('heading', { level: 3, name: 'Noch keine Tags' }),
      ).toBeInTheDocument();
      expect(screen.getByText('0 Tags')).toBeInTheDocument();
      expect(screen.queryByText(/Vordefinierte Tags gehören/)).not.toBeInTheDocument();
    });

    it('zeigt einen Fehlerzustand mit „Erneut laden“, wenn die Tags nicht laden', async () => {
      const user = userEvent.setup();
      let fail = true;
      renderTags(({ url }) => (fail && url.pathname.endsWith('/tags') ? json(500, {}) : undefined));

      expect(
        await screen.findByRole('heading', { level: 3, name: 'Tags konnten nicht geladen werden' }),
      ).toBeInTheDocument();
      fail = false;
      await user.click(screen.getByRole('button', { name: 'Erneut laden' }));

      expect(await rowOf('Flipchart')).toBeInTheDocument();
    });

    it('sagt ehrlich, wenn die Räume nicht gezählt werden konnten, und zeigt keine Zahlen', async () => {
      renderTags(({ url }) => (url.pathname.endsWith('/admin/rooms') ? json(500, {}) : undefined));

      expect(
        await screen.findByText(
          'Wie viele Räume einen Tag haben, konnte gerade nicht geladen werden.',
        ),
      ).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Räume neu zählen' })).toBeInTheDocument();
      expect(screen.queryByText(/In \d+ R/)).not.toBeInTheDocument();
      expect(screen.queryByText('In keinem Raum')).not.toBeInTheDocument();
    });

    it('zählt nicht, wenn die Admin-Liste der Räume keine Liste ist (z. B. ein Seitenobjekt)', async () => {
      renderTags(({ url }) =>
        url.pathname.endsWith('/admin/rooms') ? json(200, { content: [] }) : undefined,
      );

      expect(
        await screen.findByText(
          'Wie viele Räume einen Tag haben, konnte gerade nicht geladen werden.',
        ),
      ).toBeInTheDocument();
      expect(await rowOf('Flipchart')).toBeInTheDocument();
    });

    it('zählt nach „Räume neu zählen“ erneut', async () => {
      const user = userEvent.setup();
      let fail = true;
      renderTags(({ url }) =>
        fail && url.pathname.endsWith('/admin/rooms') ? json(500, {}) : undefined,
      );
      await screen.findByRole('button', { name: 'Räume neu zählen' });

      fail = false;
      await user.click(screen.getByRole('button', { name: 'Räume neu zählen' }));

      await waitForCounts();
      expect(
        screen.queryByText('Wie viele Räume einen Tag haben, konnte gerade nicht geladen werden.'),
      ).not.toBeInTheDocument();
    });
  });

  describe('Anlegen', () => {
    it('legt einen Tag an, zeigt ihn in der Liste, meldet es und lädt die Tags neu', async () => {
      const user = userEvent.setup();
      const { fetchMock, admin } = renderTags();
      await waitForCounts();
      const tagLoads = requests(fetchMock, 'GET', '/api/v1/tags').length;

      const field = screen.getByLabelText('Neuer Tag');
      await user.type(field, '  Stehtisch ');
      await user.click(screen.getByRole('button', { name: 'Anlegen' }));

      expect(await screen.findByText('Tag „Stehtisch“ angelegt')).toBeInTheDocument();
      expect(within(await rowOf('Stehtisch')).getByText('In keinem Raum')).toBeInTheDocument();
      expect(field).toHaveValue('');
      expect(field).toHaveFocus();
      // Getrimmt gesendet, neu nie vordefiniert
      const [post] = requests(fetchMock, 'POST', '/api/v1/admin/tags');
      expect(JSON.parse(String(post?.[1]?.body))).toEqual({ name: 'Stehtisch' });
      expect(admin.tags.find((tag) => tag.name === 'Stehtisch')?.predefined).toBe(false);
      // Schlüssel ['tags'] invalidiert: die Liste (und der Raumfilter) holen sie neu
      await waitFor(() =>
        expect(requests(fetchMock, 'GET', '/api/v1/tags').length).toBeGreaterThan(tagLoads),
      );
    });

    it('meldet einen leeren Namen am Feld, ohne etwas zu senden', async () => {
      const user = userEvent.setup();
      const { fetchMock } = renderTags();
      await rowOf('Flipchart');

      await user.type(screen.getByLabelText('Neuer Tag'), '   ');
      await user.click(screen.getByRole('button', { name: 'Anlegen' }));

      const field = screen.getByLabelText('Neuer Tag');
      expect(field).toHaveAttribute('aria-invalid', 'true');
      expect(field).toHaveAccessibleDescription(/Gib einen Namen ein\./);
      expect(field).toHaveFocus();
      expect(requests(fetchMock, 'POST', '/api/v1/admin/tags')).toHaveLength(0);
    });

    it('meldet einen Namen über 50 Zeichen am Feld, ohne etwas zu senden', async () => {
      const user = userEvent.setup();
      const { fetchMock } = renderTags();
      await rowOf('Flipchart');

      await user.type(screen.getByLabelText('Neuer Tag'), 'x'.repeat(51));
      await user.click(screen.getByRole('button', { name: 'Anlegen' }));

      expect(screen.getByText('Höchstens 50 Zeichen, du hast 51.')).toBeInTheDocument();
      expect(requests(fetchMock, 'POST', '/api/v1/admin/tags')).toHaveLength(0);
    });

    it('zeigt einen schon vergebenen Namen (409 vom Server) am Feld', async () => {
      const user = userEvent.setup();
      const { fetchMock } = renderTags();
      await rowOf('Flipchart');

      await user.type(screen.getByLabelText('Neuer Tag'), 'beamer{Enter}');

      expect(
        await screen.findByText('Einen Tag „beamer“ gibt es schon. Wähle einen anderen Namen.'),
      ).toBeInTheDocument();
      expect(screen.getByLabelText('Neuer Tag')).toHaveAttribute('aria-invalid', 'true');
      expect(requests(fetchMock, 'POST', '/api/v1/admin/tags')).toHaveLength(1);
      // Tippen nimmt den Fehler weg
      await user.type(screen.getByLabelText('Neuer Tag'), '2');
      expect(screen.getByLabelText('Neuer Tag')).not.toHaveAttribute('aria-invalid');
    });

    it('zeigt einen Hinweis, wenn der Server nicht erreichbar ist, und legt nichts an', async () => {
      const user = userEvent.setup();
      const { admin } = renderTags(({ init }) =>
        init?.method === 'POST' ? networkError() : undefined,
      );
      await rowOf('Flipchart');

      await user.type(screen.getByLabelText('Neuer Tag'), 'Stehtisch{Enter}');

      expect(await screen.findByRole('alert')).toHaveTextContent(/Keine Verbindung zum Server/);
      expect(screen.queryByText('Tag „Stehtisch“ angelegt')).not.toBeInTheDocument();
      expect(admin.tags.some((tag) => tag.name === 'Stehtisch')).toBe(false);
    });

    it('behält einen Namen, der während des Anlegens schon neu getippt wurde', async () => {
      const user = userEvent.setup();
      const post = gate();
      renderTags(async ({ init }) => {
        if (init?.method === 'POST') await post.opened;
        return undefined;
      });
      await rowOf('Flipchart');

      const field = screen.getByLabelText('Neuer Tag');
      await user.type(field, 'Stehtisch{Enter}');
      await user.clear(field);
      await user.type(field, 'Pinnwand');
      post.release();

      expect(await screen.findByText('Tag „Stehtisch“ angelegt')).toBeInTheDocument();
      expect(field).toHaveValue('Pinnwand');
    });
  });

  describe('Umbenennen', () => {
    it('zeigt den bisherigen Namen über dem Feld und eine kurze Beschriftung, die nicht umbricht', async () => {
      const user = userEvent.setup();
      renderTags();

      await user.click(await screen.findByRole('button', { name: 'Flipchart umbenennen' }));
      const form = screen.getByRole('form', { name: 'Flipchart umbenennen' });
      const label = form.querySelector('label')!;
      // Sichtbar nur „Neuer Name“, der Name selbst steht darüber; vorgelesen wird beides
      expect(label.querySelector('.sr-only')).toHaveTextContent('für „Flipchart“');
      expect(label.firstChild).toHaveTextContent(/^Neuer Name$/);
      expect(within(form).getByText('Flipchart', { selector: 'p' })).toHaveClass('wrap-anywhere');
      expect(within(form).getByLabelText('Neuer Name für „Flipchart“')).toHaveFocus();
    });

    it('benennt in der Zeile um, meldet es und gibt den Fokus an „Umbenennen“ zurück', async () => {
      const user = userEvent.setup();
      const { admin } = renderTags();

      await user.click(await screen.findByRole('button', { name: 'Flipchart umbenennen' }));
      const field = screen.getByLabelText('Neuer Name für „Flipchart“');
      expect(field).toHaveFocus();
      expect(field).toHaveValue('Flipchart');

      await user.clear(field);
      await user.type(field, 'Flipchart mobil{Enter}');

      expect(
        await screen.findByText('„Flipchart“ heißt jetzt „Flipchart mobil“.'),
      ).toBeInTheDocument();
      await waitFor(() =>
        expect(screen.getByRole('button', { name: 'Flipchart mobil umbenennen' })).toHaveFocus(),
      );
      expect(admin.tags.find((tag) => tag.id === 4)?.name).toBe('Flipchart mobil');
    });

    it('bricht mit Escape ab, ohne zu speichern, und gibt den Fokus zurück', async () => {
      const user = userEvent.setup();
      const { fetchMock } = renderTags();

      await user.click(await screen.findByRole('button', { name: 'Flipchart umbenennen' }));
      await user.type(screen.getByLabelText('Neuer Name für „Flipchart“'), ' neu{Escape}');

      expect(screen.queryByLabelText('Neuer Name für „Flipchart“')).not.toBeInTheDocument();
      await waitFor(() =>
        expect(screen.getByRole('button', { name: 'Flipchart umbenennen' })).toHaveFocus(),
      );
      expect(requests(fetchMock, 'PUT', '/api/v1/admin/tags/4')).toHaveLength(0);
    });

    it('schließt ohne Anfrage, wenn der Name gleich bleibt', async () => {
      const user = userEvent.setup();
      const { fetchMock } = renderTags();

      await user.click(await screen.findByRole('button', { name: 'Flipchart umbenennen' }));
      await user.click(screen.getByRole('button', { name: 'Speichern' }));

      expect(screen.queryByLabelText('Neuer Name für „Flipchart“')).not.toBeInTheDocument();
      expect(requests(fetchMock, 'PUT', '/api/v1/admin/tags/4')).toHaveLength(0);
    });

    it('zeigt einen vergebenen Namen am Feld und bleibt im Bearbeiten', async () => {
      const user = userEvent.setup();
      renderTags();

      await user.click(await screen.findByRole('button', { name: 'Flipchart umbenennen' }));
      const field = screen.getByLabelText('Neuer Name für „Flipchart“');
      await user.clear(field);
      await user.type(field, 'Whiteboard{Enter}');

      expect(
        await screen.findByText('Einen Tag „Whiteboard“ gibt es schon. Wähle einen anderen Namen.'),
      ).toBeInTheDocument();
      expect(field).toHaveAttribute('aria-invalid', 'true');
      expect(field).toHaveFocus();
    });

    it('meldet einen leeren Namen am Feld, ohne etwas zu senden', async () => {
      const user = userEvent.setup();
      const { fetchMock } = renderTags();

      await user.click(await screen.findByRole('button', { name: 'Flipchart umbenennen' }));
      await user.clear(screen.getByLabelText('Neuer Name für „Flipchart“'));
      await user.click(screen.getByRole('button', { name: 'Speichern' }));

      expect(screen.getByText('Gib einen Namen ein.')).toBeInTheDocument();
      expect(requests(fetchMock, 'PUT', '/api/v1/admin/tags/4')).toHaveLength(0);
    });

    it('übernimmt die Meldung des Servers zum Namen (400) am Feld', async () => {
      const user = userEvent.setup();
      renderTags(({ init }) =>
        init?.method === 'PUT'
          ? json(400, { detail: 'Die Eingaben sind ungültig.', errors: { name: 'Name fehlt.' } })
          : undefined,
      );

      await user.click(await screen.findByRole('button', { name: 'Flipchart umbenennen' }));
      const field = screen.getByLabelText('Neuer Name für „Flipchart“');
      await user.type(field, ' neu{Enter}');

      await waitFor(() => expect(field).toHaveAttribute('aria-invalid', 'true'));
      expect(field).toHaveAccessibleDescription('Name fehlt.');
      expect(field).toHaveFocus();
    });

    it('bricht mit Escape auch auf „Speichern“ ab', async () => {
      const user = userEvent.setup();
      renderTags();

      await user.click(await screen.findByRole('button', { name: 'Flipchart umbenennen' }));
      await user.tab();
      expect(screen.getByRole('button', { name: 'Speichern' })).toHaveFocus();
      await user.keyboard('{Escape}');

      expect(screen.queryByLabelText('Neuer Name für „Flipchart“')).not.toBeInTheDocument();
      await waitFor(() =>
        expect(screen.getByRole('button', { name: 'Flipchart umbenennen' })).toHaveFocus(),
      );
    });

    it('lässt sich nicht abbrechen, solange das Speichern läuft', async () => {
      const user = userEvent.setup();
      const put = gate();
      renderTags(async ({ init }) => {
        if (init?.method === 'PUT') await put.opened;
        return undefined;
      });

      await user.click(await screen.findByRole('button', { name: 'Flipchart umbenennen' }));
      const field = screen.getByLabelText('Neuer Name für „Flipchart“');
      await user.type(field, ' mobil{Enter}');
      await user.keyboard('{Escape}');

      expect(field).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Abbrechen' })).toBeDisabled();
      put.release();
      expect(
        await screen.findByText('„Flipchart“ heißt jetzt „Flipchart mobil“.'),
      ).toBeInTheDocument();
    });

    it('schließt nach einer späten Antwort nicht das Bearbeiten eines anderen Tags', async () => {
      const user = userEvent.setup();
      const put = gate();
      renderTags(async ({ init }) => {
        if (init?.method === 'PUT') await put.opened;
        return undefined;
      });

      await user.click(await screen.findByRole('button', { name: 'Flipchart umbenennen' }));
      await user.type(screen.getByLabelText('Neuer Name für „Flipchart“'), ' mobil{Enter}');
      // Während die Antwort aussteht, wechselt man zum nächsten Tag
      await user.click(screen.getByRole('button', { name: 'Moderationskoffer umbenennen' }));
      expect(screen.getByLabelText('Neuer Name für „Moderationskoffer“')).toHaveFocus();

      put.release();

      expect(await screen.findByText('Tag umbenannt')).toBeInTheDocument();
      expect(await rowOf('Flipchart mobil')).toBeInTheDocument();
      expect(screen.getByLabelText('Neuer Name für „Moderationskoffer“')).toHaveFocus();
    });

    it('nimmt einen inzwischen gelöschten Tag (404) aus der Liste und meldet es', async () => {
      const user = userEvent.setup();
      const { admin } = renderTags(({ init }) => {
        if (init?.method !== 'PUT') return undefined;
        // Ein anderes Fenster war schneller
        admin.tags = admin.tags.filter((tag) => tag.id !== 4);
        return json(404, { detail: 'Tag 4 existiert nicht.' });
      });

      await user.click(await screen.findByRole('button', { name: 'Flipchart umbenennen' }));
      await user.type(screen.getByLabelText('Neuer Name für „Flipchart“'), ' mobil{Enter}');

      expect(
        await screen.findByText(
          'Diesen Tag gibt es nicht mehr. Die Liste ist jetzt wieder aktuell.',
        ),
      ).toBeInTheDocument();
      expect(screen.queryByText('Flipchart', { selector: 'li p' })).not.toBeInTheDocument();
      await waitFor(() => expect(screen.getByRole('heading', { name: 'Alle Tags' })).toHaveFocus());
    });
  });

  describe('Löschen', () => {
    it('fragt nach, nennt die betroffenen Räume und setzt den Fokus auf „Behalten“', async () => {
      const user = userEvent.setup();
      const { fetchMock } = renderTags();
      await waitForCounts();

      await user.click(screen.getByRole('button', { name: 'Flipchart löschen' }));

      const dialog = await screen.findByRole('alertdialog', { name: 'Tag „Flipchart“ löschen?' });
      expect(dialog).toHaveAccessibleDescription(
        '3 Räume haben diesen Tag und verlieren ihn, davon 1 deaktiviert. Das lässt sich nicht rückgängig machen.',
      );
      const affected = within(dialog).getByRole('list', { name: 'Betroffene Räume' });
      expect(
        within(affected)
          .getAllByRole('listitem')
          .map((item) => item.textContent),
      ).toEqual(['I-1.04 Meeting', 'I-2.01 Konferenz', 'I-0.15 Projektraum (deaktiviert)']);
      await waitFor(() =>
        expect(within(dialog).getByRole('button', { name: 'Behalten' })).toHaveFocus(),
      );
      expect(requests(fetchMock, 'DELETE', '/api/v1/admin/tags/4')).toHaveLength(0);
    });

    it('löscht nach Bestätigung, nimmt den Tag aus der Liste und meldet es', async () => {
      const user = userEvent.setup();
      const { admin } = renderTags();
      await waitForCounts();

      await user.click(screen.getByRole('button', { name: 'Flipchart löschen' }));
      const dialog = await screen.findByRole('alertdialog');
      await user.click(within(dialog).getByRole('button', { name: 'Löschen' }));

      expect(await screen.findByText('Tag „Flipchart“ gelöscht')).toBeInTheDocument();
      expect(screen.getByText('Aus 3 Räumen entfernt.')).toBeInTheDocument();
      await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
      expect(screen.queryByText('Flipchart', { selector: 'li p' })).not.toBeInTheDocument();
      // Die Zeile ist weg: der Fokus landet auf der Überschrift der Liste
      await waitFor(() => expect(screen.getByRole('heading', { name: 'Alle Tags' })).toHaveFocus());
      expect(admin.rooms.some((room) => room.tags.some((tag) => tag.id === 4))).toBe(false);
    });

    it('behält den Tag bei „Behalten“ und gibt den Fokus an „Löschen“ zurück', async () => {
      const user = userEvent.setup();
      const { fetchMock } = renderTags();
      await waitForCounts();

      await user.click(screen.getByRole('button', { name: 'Flipchart löschen' }));
      const dialog = await screen.findByRole('alertdialog');
      await user.click(within(dialog).getByRole('button', { name: 'Behalten' }));

      await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
      await waitFor(() =>
        expect(screen.getByRole('button', { name: 'Flipchart löschen' })).toHaveFocus(),
      );
      expect(requests(fetchMock, 'DELETE', '/api/v1/admin/tags/4')).toHaveLength(0);
    });

    it('sagt im Dialog, wenn die Räume nicht gezählt werden konnten, statt eine Zahl zu raten', async () => {
      const user = userEvent.setup();
      renderTags(({ url }) => (url.pathname.endsWith('/admin/rooms') ? json(500, {}) : undefined));
      await screen.findByText(
        'Wie viele Räume einen Tag haben, konnte gerade nicht geladen werden.',
      );

      await user.click(screen.getByRole('button', { name: 'Flipchart löschen' }));

      const dialog = await screen.findByRole('alertdialog');
      expect(dialog).toHaveAccessibleDescription(
        /Wie viele Räume diesen Tag haben, konnte nicht geladen werden\. Jeder Raum mit diesem Tag verliert ihn\./,
      );
      expect(within(dialog).queryByRole('list')).not.toBeInTheDocument();
    });

    it('zeigt einen Serverfehler im Dialog und lässt den Tag stehen', async () => {
      const user = userEvent.setup();
      const { admin } = renderTags(({ init }) =>
        init?.method === 'DELETE' ? json(500, {}) : undefined,
      );
      await waitForCounts();

      await user.click(screen.getByRole('button', { name: 'Flipchart löschen' }));
      const dialog = await screen.findByRole('alertdialog');
      await user.click(within(dialog).getByRole('button', { name: 'Löschen' }));

      expect(await within(dialog).findByRole('alert')).toHaveTextContent(
        'Der Server konnte den Tag gerade nicht löschen. Versuch es noch einmal.',
      );
      expect(screen.getByRole('alertdialog')).toBeInTheDocument();
      expect(admin.tags.some((tag) => tag.id === 4)).toBe(true);
    });

    it('nennt höchstens fünf Räume beim Namen und zählt den Rest', async () => {
      const user = userEvent.setup();
      renderTags(undefined, (admin) => {
        const koffer = admin.tags.find((tag) => tag.id === 5)!;
        admin.rooms = Array.from({ length: 7 }, (_, index) =>
          adminRoom({ id: 100 + index, name: `II-1.0${index} Seminar`, tags: [koffer] }),
        );
      });
      expect(
        await within(await rowOf('Moderationskoffer')).findByText('In 7 Räumen'),
      ).toBeInTheDocument();

      await user.click(screen.getByRole('button', { name: 'Moderationskoffer löschen' }));

      const dialog = await screen.findByRole('alertdialog');
      const affected = within(dialog).getByRole('list', { name: 'Betroffene Räume' });
      expect(within(affected).getAllByRole('listitem')).toHaveLength(5);
      expect(within(dialog).getByText('und 2 weitere')).toBeInTheDocument();
    });

    it('zählt die Räume beim Öffnen neu, damit die Zahl im Dialog stimmt', async () => {
      const user = userEvent.setup();
      const { admin } = renderTags();
      await waitForCounts();
      // Inzwischen hat jemand den Tag einem weiteren Raum gegeben
      const flipchart = admin.tags.find((tag) => tag.id === 4)!;
      admin.rooms = admin.rooms.map((room) =>
        room.id === 41 ? { ...room, tags: [...room.tags, flipchart] } : room,
      );

      await user.click(screen.getByRole('button', { name: 'Flipchart löschen' }));

      const dialog = await screen.findByRole('alertdialog');
      await waitFor(() =>
        expect(dialog).toHaveAccessibleDescription(
          '4 Räume haben diesen Tag und verlieren ihn, davon 1 deaktiviert. Das lässt sich nicht rückgängig machen.',
        ),
      );
    });

    it('bleibt offen, solange das Löschen läuft: „Behalten“ und Escape halten es nicht mehr auf', async () => {
      const user = userEvent.setup();
      const del = gate();
      renderTags(async ({ init }) => {
        if (init?.method === 'DELETE') await del.opened;
        return undefined;
      });
      await waitForCounts();

      await user.click(screen.getByRole('button', { name: 'Flipchart löschen' }));
      const dialog = await screen.findByRole('alertdialog');
      await user.click(within(dialog).getByRole('button', { name: 'Löschen' }));
      await user.keyboard('{Escape}');

      expect(screen.getByRole('alertdialog')).toBeInTheDocument();
      expect(within(dialog).getByRole('button', { name: 'Behalten' })).toBeDisabled();
      del.release();

      expect(await screen.findByText('Tag „Flipchart“ gelöscht')).toBeInTheDocument();
      await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
      await waitFor(() => expect(screen.getByRole('heading', { name: 'Alle Tags' })).toHaveFocus());
    });

    it('schließt den Dialog, wenn der Tag schon gelöscht ist (404), und nimmt ihn aus der Liste', async () => {
      const user = userEvent.setup();
      const { admin } = renderTags(({ init }) => {
        if (init?.method !== 'DELETE') return undefined;
        // Ein anderes Fenster war schneller
        admin.tags = admin.tags.filter((tag) => tag.id !== 4);
        return json(404, { detail: 'Tag 4 existiert nicht.' });
      });
      await waitForCounts();

      await user.click(screen.getByRole('button', { name: 'Flipchart löschen' }));
      const dialog = await screen.findByRole('alertdialog');
      await user.click(within(dialog).getByRole('button', { name: 'Löschen' }));

      expect(
        await screen.findByText(
          'Diesen Tag gibt es nicht mehr. Die Liste ist jetzt wieder aktuell.',
        ),
      ).toBeInTheDocument();
      await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
      expect(screen.queryByText('Flipchart', { selector: 'li p' })).not.toBeInTheDocument();
      await waitFor(() => expect(screen.getByRole('heading', { name: 'Alle Tags' })).toHaveFocus());
    });

    it('zeigt die 409 für einen Tag aus dem Kernset im Dialog und löscht nichts', async () => {
      const user = userEvent.setup();
      const { admin } = renderTags(({ init }) =>
        init?.method === 'DELETE'
          ? json(409, { detail: 'Der Tag gehört zum Kernset und kann nicht gelöscht werden.' })
          : undefined,
      );
      await waitForCounts();

      await user.click(screen.getByRole('button', { name: 'Flipchart löschen' }));
      const dialog = await screen.findByRole('alertdialog');
      await user.click(within(dialog).getByRole('button', { name: 'Löschen' }));

      expect(await within(dialog).findByRole('alert')).toHaveTextContent(
        '„Flipchart“ gehört zum Kernset und lässt sich nicht löschen.',
      );
      expect(admin.tags.some((tag) => tag.id === 4)).toBe(true);
    });
  });
});
