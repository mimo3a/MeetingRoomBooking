import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { toast } from 'sonner';
import { tokenStore } from '@/auth/tokenStore';
import type { Role } from '@/auth/types';
import { AuthContext, type AuthContextValue } from '@/auth/useAuth';
import { Toaster } from '@/components/ui/Toaster';
import { AdminPage } from '@/pages/AdminPage';
import {
  createFakeBookingApi,
  fakeBooking,
  installFakeApi,
  json,
  networkError,
  users,
  type FakeApiOverrides,
  type FakeBooking,
} from '@/test/fakeApi';
import { createFakeUsersApi, type FakeUsersApi } from '@/test/fakeUsersApi';

type Handler = NonNullable<FakeApiOverrides['other']>;

/**
 * Warten auf den Fokus nach dem Schließen von Sheet oder Rückfrage. Ausblenden (motion) und Neuladen
 * der Liste dauern unter Last länger als die 1 s, die `waitFor` sonst wartet: Neben einem vollen
 * `npm test` waren einzelne dieser Tests rot (in der Prüfung vom 08.11.: Fokus nach 1 s noch auf
 * body), allein grün. Geprüft wird dasselbe Ziel, nur mit mehr Zeit.
 */
const AFTER_CLOSE = { timeout: 5_000 };

/** Zeigt die Adresse, damit Tests die Filter darin prüfen können. */
function Location() {
  const { pathname, search } = useLocation();
  return <output data-testid="location">{pathname + search}</output>;
}

/**
 * Seite „Nutzer“ hinter der Route der Verwaltung, angemeldet als Admin (ID 1), mit Toaster und der
 * Nutzerverwaltung im Speicher. `before` darf einzelne Anfragen abfangen (Fehlerfälle), `bookings`
 * ersetzt die Buchungen aus dem Seed (Zahl in der Rückfrage).
 */
function renderUsers({
  path = '/verwaltung/nutzer',
  before,
  setup,
  bookings,
}: {
  path?: string;
  before?: Handler;
  setup?: (api: FakeUsersApi) => void;
  bookings?: FakeBooking[];
} = {}) {
  const api = createFakeUsersApi();
  setup?.(api);
  // Angemeldet als Admin: „Alle Buchungen“ (Zahl in der Rückfrage) braucht ein gültiges Token
  tokenStore.set(`token-${users.ADMIN.id}`);
  const fetchMock = installFakeApi({
    other: async (request) => (await before?.(request)) ?? api.handle(request),
    bookings: bookings ? createFakeBookingApi({ bookings }).handle : undefined,
  });
  const updateSession = vi.fn();
  const me = users.ADMIN;
  const auth: AuthContextValue = {
    status: 'authenticated',
    user: me,
    sessionEnd: null,
    login: async () => me,
    logout: () => {},
    retry: () => {},
    updateSession,
    hasRole: (...roles: Role[]) => roles.includes('ADMIN'),
  };
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <AuthContext.Provider value={auth}>
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route path="verwaltung/*" element={<AdminPage />} />
          </Routes>
          <Location />
        </MemoryRouter>
        <Toaster />
      </QueryClientProvider>
    </AuthContext.Provider>,
  );
  return { api, fetchMock, updateSession };
}

function list() {
  return screen.getByRole('region', { name: 'Konten' });
}

async function rowOf(name: string) {
  const heading = await within(list()).findByRole('heading', {
    level: 3,
    name: new RegExp(`^${name}`),
  });
  return heading.closest('li')!;
}

function names() {
  return within(list())
    .getAllByRole('heading', { level: 3 })
    .map((heading) => heading.querySelector('bdi')?.textContent);
}

function requests(fetchMock: ReturnType<typeof installFakeApi>, method: string, pathname: string) {
  return fetchMock.mock.calls.filter(
    ([url, init]) =>
      (init?.method ?? 'GET') === method && new URL(String(url), 'http://x').pathname === pathname,
  );
}

describe('UsersPage', () => {
  afterEach(() => {
    // Sonner hält Toasts modulweit und spielt offene einem neuen Toaster wieder vor
    toast.dismiss();
    tokenStore.clear();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  describe('Liste', () => {
    it('zeigt alle Konten alphabetisch mit E-Mail, Rolle und Status', async () => {
      renderUsers();

      expect(await screen.findByText('5 Konten')).toBeInTheDocument();
      expect(names()).toEqual([
        'Admin Demo',
        'Inge Inaktiv',
        'Lena Lehrende',
        'Max Mitarbeiter',
        'Sara Studentin',
      ]);
      const sara = await rowOf('Sara Studentin');
      expect(sara).toHaveTextContent('sara@demo.mci.local');
      expect(sara).toHaveTextContent('Rolle: Studierende');
      expect(sara).toHaveTextContent('Status: Aktiv');
      expect(await rowOf('Inge Inaktiv')).toHaveTextContent('Status: Deaktiviert');
      expect(screen.getByRole('heading', { level: 1, name: 'Nutzer' })).toBeInTheDocument();
      expect(screen.getByRole('link', { name: 'Nutzer' })).toHaveAttribute('aria-current', 'page');
    });

    it('markiert das eigene Konto und bietet dort kein Deaktivieren an', async () => {
      renderUsers();

      const own = await rowOf('Admin Demo');
      // Mit Leerzeichen: sonst läse ein Screenreader „DemoDein“
      expect(
        within(own).getByRole('heading', { level: 3, name: 'Admin Demo Dein Konto' }),
      ).toBeInTheDocument();
      expect(
        within(own).getByRole('button', { name: 'Admin Demo bearbeiten' }),
      ).toBeInTheDocument();
      expect(within(own).queryByRole('button', { name: /deaktivieren/ })).not.toBeInTheDocument();
      expect(
        within(await rowOf('Inge Inaktiv')).getByRole('button', {
          name: 'Inge Inaktiv aktivieren',
        }),
      ).toBeInTheDocument();
    });

    it('führt mit „Buchungen“ zu den Buchungen der Person', async () => {
      const user = userEvent.setup();
      renderUsers();

      await user.click(
        within(await rowOf('Lena Lehrende')).getByRole('link', {
          name: 'Buchungen von Lena Lehrende',
        }),
      );

      expect(screen.getByTestId('location')).toHaveTextContent('/verwaltung/buchungen?person=2');
      // Der Name kommt mit dem Link mit, bevor die Buchungen geladen sind
      expect(await screen.findByText('Nur Buchungen von')).toHaveTextContent(
        'Nur Buchungen von Lena Lehrende',
      );
    });

    it('sagt, wenn die Konten nicht geladen werden konnten, und lädt auf Wunsch neu', async () => {
      const user = userEvent.setup();
      let fail = true;
      renderUsers({
        before: ({ url }) =>
          fail && url.pathname.endsWith('/admin/users') ? networkError() : undefined,
      });

      expect(
        await screen.findByRole('heading', { name: 'Konten konnten nicht geladen werden' }),
      ).toBeInTheDocument();
      fail = false;
      await user.click(screen.getByRole('button', { name: 'Erneut laden' }));

      expect(await screen.findByText('5 Konten')).toBeInTheDocument();
    });
  });

  describe('Suche und Filter', () => {
    it('sucht nach einer Pause beim Tippen in Name und E-Mail und hält die Suche in der Adresse', async () => {
      const user = userEvent.setup();
      const { fetchMock } = renderUsers();
      await screen.findByText('5 Konten');

      await user.type(screen.getByRole('searchbox', { name: 'Suche' }), 'stud');

      await waitFor(() => expect(names()).toEqual(['Sara Studentin']));
      expect(screen.getByText('1 Konto')).toBeInTheDocument();
      expect(screen.getByTestId('location')).toHaveTextContent('suche=stud');
      // Eine Anfrage für das ganze Wort, nicht eine je Buchstabe
      const searches = requests(fetchMock, 'GET', '/api/v1/admin/users').map(([url]) =>
        new URL(String(url), 'http://x').searchParams.get('q'),
      );
      expect(searches.filter(Boolean)).toEqual(['stud']);
    });

    it('filtert nach Rolle und Status und setzt die Filter zurück', async () => {
      const user = userEvent.setup();
      renderUsers();
      await screen.findByText('5 Konten');

      // Dieselben Wörter wie der Status in der Zeile (vorher „Nur deaktivierte“, zu breit am Handy)
      await user.selectOptions(screen.getByRole('combobox', { name: 'Status' }), 'Deaktiviert');
      await waitFor(() => expect(names()).toEqual(['Inge Inaktiv']));
      expect(screen.getByTestId('location')).toHaveTextContent('status=deaktiviert');

      await user.selectOptions(screen.getByRole('combobox', { name: 'Status' }), 'Alle Konten');
      await user.selectOptions(screen.getByRole('combobox', { name: 'Rolle' }), 'Studierende');
      await waitFor(() => expect(names()).toEqual(['Sara Studentin']));

      await user.click(screen.getByRole('button', { name: 'Filter zurücksetzen' }));
      await waitFor(() => expect(names()).toHaveLength(5));
      expect(screen.getByRole('heading', { level: 2, name: 'Konten' })).toHaveFocus();
      expect(screen.queryByRole('button', { name: 'Filter zurücksetzen' })).not.toBeInTheDocument();
    });

    it('liest die Filter aus einem geteilten Link', async () => {
      renderUsers({ path: '/verwaltung/nutzer?rolle=mitarbeitende&status=aktiv' });

      await waitFor(() => expect(names()).toEqual(['Lena Lehrende', 'Max Mitarbeiter']));
      expect(screen.getByRole('combobox', { name: 'Rolle' })).toHaveValue('mitarbeitende');
    });
  });

  describe('Anlegen und Bearbeiten', () => {
    it(
      'zeigt Fehler am Feld, schlägt ein Passwort vor und legt das Konto an',
      { timeout: 15_000 },
      async () => {
        const user = userEvent.setup();
        const { api } = renderUsers();
        await screen.findByText('5 Konten');

        await user.click(screen.getByRole('button', { name: 'Konto anlegen' }));
        const sheet = await screen.findByRole('dialog', { name: 'Konto anlegen' });
        await user.click(within(sheet).getByRole('button', { name: 'Speichern' }));

        const name = within(sheet).getByRole('textbox', { name: 'Name' });
        expect(name).toHaveFocus();
        expect(name).toHaveAccessibleDescription(/Gib einen Namen ein\./);
        expect(within(sheet).getByLabelText('Startpasswort')).toHaveAccessibleDescription(
          /Gib ein Passwort ein\./,
        );

        await user.type(name, 'Mia Muster');
        await user.type(
          within(sheet).getByRole('textbox', { name: 'E-Mail' }),
          'Mia.Muster@MCI.edu',
        );
        await user.click(within(sheet).getByRole('radio', { name: 'Studierende' }));
        await user.click(within(sheet).getByRole('button', { name: 'Passwort vorschlagen' }));
        const password = within(sheet).getByLabelText('Startpasswort');
        expect(password).toHaveAttribute('type', 'text');
        expect((password as HTMLInputElement).value).toMatch(/^\w{4}-\w{4}-\w{4}-\w{4}$/);
        expect(
          within(sheet).getByText('Vorschlag steht im Feld „Startpasswort“ und ist sichtbar.'),
        ).toHaveAttribute('role', 'status');
        await user.click(within(sheet).getByRole('button', { name: 'Speichern' }));

        // Viel Tippen: unter Last braucht der Lauf länger als die üblichen 1000 ms
        expect(
          await screen.findByText('Konto für Mia Muster angelegt', {}, { timeout: 3000 }),
        ).toBeInTheDocument();
        const created = api.accounts.find((account) => account.email === 'mia.muster@mci.edu');
        expect(created).toMatchObject({ name: 'Mia Muster', role: 'STUDENT', active: true });
        expect(created?.password).toBe((password as HTMLInputElement).value);
        await waitFor(
          () => expect(screen.getByRole('button', { name: 'Mia Muster bearbeiten' })).toHaveFocus(),
          AFTER_CLOSE,
        );
      },
    );

    it('setzt eine schon vergebene E-Mail-Adresse als Fehler an das Feld', async () => {
      const user = userEvent.setup();
      renderUsers();
      await screen.findByText('5 Konten');

      await user.click(screen.getByRole('button', { name: 'Konto anlegen' }));
      const sheet = await screen.findByRole('dialog', { name: 'Konto anlegen' });
      await user.type(within(sheet).getByRole('textbox', { name: 'Name' }), 'Lena Zwei');
      await user.type(
        within(sheet).getByRole('textbox', { name: 'E-Mail' }),
        'LENA@demo.mci.local',
      );
      await user.type(within(sheet).getByLabelText('Startpasswort'), 'start-geheim-1');
      await user.click(within(sheet).getByRole('button', { name: 'Speichern' }));

      const email = within(sheet).getByRole('textbox', { name: 'E-Mail' });
      await waitFor(() => expect(email).toHaveFocus());
      expect(email).toHaveAccessibleDescription(/Für diese E-Mail-Adresse gibt es schon ein Konto/);
    });

    it('ändert die Rolle und sagt, dass die Person neu anmelden muss', async () => {
      const user = userEvent.setup();
      const { api } = renderUsers();

      await user.click(
        within(await rowOf('Lena Lehrende')).getByRole('button', {
          name: 'Lena Lehrende bearbeiten',
        }),
      );
      const sheet = await screen.findByRole('dialog', { name: 'Konto bearbeiten' });
      expect(within(sheet).getByRole('radio', { name: 'Mitarbeitende' })).toBeChecked();
      // Die Folge hängt an jeder Option, nicht nur an der Gruppe
      for (const role of ['Mitarbeitende', 'Studierende', 'Admin']) {
        expect(within(sheet).getByRole('radio', { name: role })).toHaveAccessibleDescription(
          /Mit einer neuen Rolle ist die Person überall abgemeldet und meldet sich neu an\.$/,
        );
      }
      expect(within(sheet).getByLabelText(/Neues Passwort/)).toHaveValue('');
      await user.click(within(sheet).getByRole('radio', { name: 'Admin' }));
      await user.click(within(sheet).getByRole('button', { name: 'Speichern' }));

      expect(await screen.findByText('Konto von Lena Lehrende gespeichert')).toBeInTheDocument();
      expect(
        screen.getByText('Die Person ist überall abgemeldet und meldet sich neu an.'),
      ).toBeInTheDocument();
      expect(api.accounts.find((account) => account.id === 2)).toMatchObject({
        role: 'ADMIN',
        password: 'demo1234',
      });
      await waitFor(
        () =>
          expect(screen.getByRole('button', { name: 'Lena Lehrende bearbeiten' })).toHaveFocus(),
        AFTER_CLOSE,
      );
      expect(await rowOf('Lena Lehrende')).toHaveTextContent('Rolle: Admin');
    });

    it('setzt ein neues Passwort für eine Person, die ihres vergessen hat', async () => {
      const user = userEvent.setup();
      const { api } = renderUsers();

      await user.click(
        within(await rowOf('Max Mitarbeiter')).getByRole('button', { name: /bearbeiten/ }),
      );
      const sheet = await screen.findByRole('dialog', { name: 'Konto bearbeiten' });
      await user.type(within(sheet).getByLabelText(/Neues Passwort/), 'max@demo.mci.local');
      await user.click(within(sheet).getByRole('button', { name: 'Speichern' }));

      expect(within(sheet).getByLabelText(/Neues Passwort/)).toHaveAccessibleDescription(
        /Darf nicht die E-Mail-Adresse sein/,
      );
      await user.clear(within(sheet).getByLabelText(/Neues Passwort/));
      await user.type(within(sheet).getByLabelText(/Neues Passwort/), 'vergessen-neu-1');
      await user.click(within(sheet).getByRole('button', { name: 'Speichern' }));

      expect(await screen.findByText('Konto von Max Mitarbeiter gespeichert')).toBeInTheDocument();
      expect(api.accounts.find((account) => account.id === 3)?.password).toBe('vergessen-neu-1');
    });

    it('lässt am eigenen Konto nur Name und E-Mail ändern und gibt den neuen Namen an den Header', async () => {
      const user = userEvent.setup();
      const { fetchMock, updateSession } = renderUsers();

      await user.click(
        within(await rowOf('Admin Demo')).getByRole('button', { name: 'Admin Demo bearbeiten' }),
      );
      const sheet = await screen.findByRole('dialog', { name: 'Konto bearbeiten' });
      // Die eigene Rolle als Text statt drei gesperrter Optionen
      expect(within(sheet).queryByRole('radio')).not.toBeInTheDocument();
      expect(within(sheet).getByRole('term')).toHaveTextContent('Rolle');
      expect(
        within(sheet)
          .getAllByRole('definition')
          .map((entry) => entry.textContent),
      ).toEqual(['Admin', 'Deine eigene Rolle kann nur ein anderer Admin ändern.']);
      expect(within(sheet).queryByLabelText(/Passwort/)).not.toBeInTheDocument();
      // Kein Link nach „Konto“: er verwürfe die Eingaben ohne „Änderungen verwerfen?“
      expect(within(sheet).getByText(/Seite „Konto“/)).toBeInTheDocument();
      expect(within(sheet).queryByRole('link')).not.toBeInTheDocument();

      const name = within(sheet).getByRole('textbox', { name: 'Name' });
      await user.clear(name);
      await user.type(name, 'Ada Admin');
      await user.click(within(sheet).getByRole('button', { name: 'Speichern' }));

      await waitFor(() =>
        expect(updateSession).toHaveBeenCalledWith({
          user: { id: 1, name: 'Ada Admin', email: 'admin@demo.mci.local', role: 'ADMIN' },
        }),
      );
      const [, init] = requests(fetchMock, 'PUT', '/api/v1/admin/users/1')[0]!;
      expect(JSON.parse(String(init?.body))).toStrictEqual({
        name: 'Ada Admin',
        email: 'admin@demo.mci.local',
        role: 'ADMIN',
        password: null,
      });
    });

    it('aktiviert beim Speichern kein Konto, das inzwischen jemand deaktiviert hat', async () => {
      const user = userEvent.setup();
      const { api, fetchMock } = renderUsers();

      await user.click(
        within(await rowOf('Max Mitarbeiter')).getByRole('button', { name: /bearbeiten/ }),
      );
      const sheet = await screen.findByRole('dialog', { name: 'Konto bearbeiten' });
      // Ein anderer Admin deaktiviert Max, während das Sheet offen ist
      api.accounts.find((account) => account.id === 3)!.active = false;
      const name = within(sheet).getByRole('textbox', { name: 'Name' });
      await user.clear(name);
      await user.type(name, 'Max Neu');
      await user.click(within(sheet).getByRole('button', { name: 'Speichern' }));

      expect(await screen.findByText('Konto von Max Neu gespeichert')).toBeInTheDocument();
      expect(api.accounts.find((account) => account.id === 3)).toMatchObject({
        name: 'Max Neu',
        active: false,
      });
      const [, init] = requests(fetchMock, 'PUT', '/api/v1/admin/users/3')[0]!;
      expect(JSON.parse(String(init?.body))).not.toHaveProperty('active');
      await waitFor(
        () => expect(screen.getByRole('button', { name: 'Max Neu bearbeiten' })).toHaveFocus(),
        AFTER_CLOSE,
      );
      expect(await rowOf('Max Neu')).toHaveTextContent('Status: Deaktiviert');
    });
  });

  describe('Deaktivieren und Aktivieren', () => {
    it('fragt mit den Folgen nach, deaktiviert und setzt den Fokus auf „aktivieren“', async () => {
      const user = userEvent.setup();
      const { api } = renderUsers();

      await user.click(
        within(await rowOf('Sara Studentin')).getByRole('button', {
          name: 'Sara Studentin deaktivieren',
        }),
      );
      const dialog = await screen.findByRole('alertdialog', {
        name: 'Konto von Sara Studentin deaktivieren?',
      });
      expect(dialog).toHaveAccessibleDescription(
        'Sara Studentin kann sich danach nicht mehr anmelden, eine laufende Anmeldung endet sofort.',
      );
      expect(
        await within(dialog).findByText(
          '1 laufende oder kommende Buchung von Sara Studentin wird storniert, die PINs dazu gelten nicht mehr.',
        ),
      ).toBeInTheDocument();
      expect(within(dialog).getByRole('button', { name: 'Aktiv lassen' })).toHaveFocus();

      await user.click(within(dialog).getByRole('button', { name: 'Deaktivieren' }));

      expect(await screen.findByText('Konto von Sara Studentin deaktiviert')).toBeInTheDocument();
      expect(
        screen.getByText('1 Buchung storniert. Anmelden geht mit diesem Konto nicht mehr.'),
      ).toBeInTheDocument();
      expect(api.deactivated).toEqual([4]);
      await waitFor(
        () =>
          expect(screen.getByRole('button', { name: 'Sara Studentin aktivieren' })).toHaveFocus(),
        AFTER_CLOSE,
      );
      expect(await rowOf('Sara Studentin')).toHaveTextContent('Status: Deaktiviert');
    });

    it('lässt das Konto aktiv, wenn man abbricht, und gibt den Fokus zurück', async () => {
      const user = userEvent.setup();
      const { fetchMock } = renderUsers();

      await user.click(
        within(await rowOf('Max Mitarbeiter')).getByRole('button', { name: /deaktivieren/ }),
      );
      const dialog = await screen.findByRole('alertdialog');
      expect(
        await within(dialog).findByText(
          'Max Mitarbeiter hat keine laufenden oder kommenden Buchungen.',
        ),
      ).toBeInTheDocument();
      await user.click(within(dialog).getByRole('button', { name: 'Aktiv lassen' }));

      await waitFor(
        () => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument(),
        AFTER_CLOSE,
      );
      expect(screen.getByRole('button', { name: 'Max Mitarbeiter deaktivieren' })).toHaveFocus();
      expect(requests(fetchMock, 'POST', '/api/v1/admin/users/3/deactivate')).toHaveLength(0);
    });

    it('zählt in der Rückfrage nur Buchungen, die das Deaktivieren storniert', async () => {
      const user = userEvent.setup();
      const hour = 3_600_000;
      const now = Date.now();
      const sara = users.STUDENT.id;
      renderUsers({
        bookings: [
          fakeBooking({
            id: 1,
            roomId: 12,
            userId: sara,
            start: new Date(now + 24 * hour),
            end: new Date(now + 25 * hour),
          }),
          // Endet noch, zählt aber nicht: schon storniert und vorzeitig ausgecheckt
          fakeBooking({
            id: 2,
            roomId: 12,
            userId: sara,
            start: new Date(now + 26 * hour),
            end: new Date(now + 27 * hour),
            status: 'CANCELLED',
          }),
          fakeBooking({
            id: 3,
            roomId: 11,
            userId: sara,
            start: new Date(now - hour),
            end: new Date(now + hour),
            status: 'COMPLETED',
          }),
        ],
      });

      await user.click(
        within(await rowOf('Sara Studentin')).getByRole('button', { name: /deaktivieren/ }),
      );

      expect(
        await within(await screen.findByRole('alertdialog')).findByText(
          '1 laufende oder kommende Buchung von Sara Studentin wird storniert, die PINs dazu gelten nicht mehr.',
        ),
      ).toBeInTheDocument();
    });

    it('ändert aus einer veralteten Zeile nur den Status, nicht Rolle und E-Mail', async () => {
      const user = userEvent.setup();
      const { api, fetchMock } = renderUsers();
      const max = await rowOf('Max Mitarbeiter');
      // Ein anderer Admin hat Max inzwischen zum Admin gemacht und die E-Mail geändert
      Object.assign(
        api.accounts.find((account) => account.id === 3)!,
        {
          role: 'ADMIN',
          email: 'max.neu@demo.mci.local',
        },
      );

      await user.click(within(max).getByRole('button', { name: 'Max Mitarbeiter deaktivieren' }));
      await user.click(
        within(await screen.findByRole('alertdialog')).getByRole('button', {
          name: 'Deaktivieren',
        }),
      );

      expect(await screen.findByText('Konto von Max Mitarbeiter deaktiviert')).toBeInTheDocument();
      expect(api.accounts.find((account) => account.id === 3)).toMatchObject({
        role: 'ADMIN',
        email: 'max.neu@demo.mci.local',
        active: false,
      });
      expect(requests(fetchMock, 'PUT', '/api/v1/admin/users/3')).toHaveLength(0);
      await waitFor(
        () =>
          expect(screen.getByRole('button', { name: 'Max Mitarbeiter aktivieren' })).toHaveFocus(),
        AFTER_CLOSE,
      );
      expect(await rowOf('Max Mitarbeiter')).toHaveTextContent('Rolle: Admin');
    });

    it('zeigt die Schutzregel des Servers im Dialog und lässt ihn offen', async () => {
      const user = userEvent.setup();
      renderUsers({
        before: ({ url, init }) =>
          init?.method === 'POST' && url.pathname.endsWith('/admin/users/2/deactivate')
            ? json(409, {
                status: 409,
                code: 'LAST_ADMIN',
                detail:
                  'Lena Lehrende ist der letzte aktive Admin. Mach zuerst eine andere Person zum Admin.',
              })
            : undefined,
      });

      await user.click(
        within(await rowOf('Lena Lehrende')).getByRole('button', { name: /deaktivieren/ }),
      );
      const dialog = await screen.findByRole('alertdialog');
      await user.click(within(dialog).getByRole('button', { name: 'Deaktivieren' }));

      expect(await within(dialog).findByRole('alert')).toHaveTextContent(
        'Lena Lehrende ist der letzte aktive Admin. Mach zuerst eine andere Person zum Admin.',
      );
      expect(screen.getByRole('alertdialog')).toBeInTheDocument();
    });

    it('aktiviert ein deaktiviertes Konto nach Rückfrage', async () => {
      const user = userEvent.setup();
      const { api } = renderUsers();

      await user.click(
        within(await rowOf('Inge Inaktiv')).getByRole('button', {
          name: 'Inge Inaktiv aktivieren',
        }),
      );
      const dialog = await screen.findByRole('alertdialog', {
        name: 'Konto von Inge Inaktiv aktivieren?',
      });
      expect(dialog).toHaveAccessibleDescription(
        'Inge Inaktiv kann sich danach wieder mit dem bisherigen Passwort anmelden.',
      );
      // Die harmlose Aktion sagt, was bleibt, wie „Aktiv lassen“ beim Deaktivieren
      expect(within(dialog).getByRole('button', { name: 'Deaktiviert lassen' })).toHaveFocus();
      await user.click(within(dialog).getByRole('button', { name: 'Aktivieren' }));

      expect(await screen.findByText('Konto von Inge Inaktiv wieder aktiv')).toBeInTheDocument();
      expect(api.accounts.find((account) => account.id === 6)?.active).toBe(true);
      await waitFor(
        () =>
          expect(screen.getByRole('button', { name: 'Inge Inaktiv deaktivieren' })).toHaveFocus(),
        AFTER_CLOSE,
      );
    });

    it('setzt den Fokus auf die Liste, wenn die Zeile nach dem Deaktivieren wegen des Filters verschwindet', async () => {
      const user = userEvent.setup();
      // Die Liste lädt nach dem Deaktivieren langsamer, als der Dialog ausblendet: Ohne Warten
      // läge der Fokus kurz auf „deaktivieren“ und fiele mit der Zeile auf body
      let changed = false;
      renderUsers({
        path: '/verwaltung/nutzer?status=aktiv',
        before: async ({ url, init }) => {
          if (init?.method === 'POST' && url.pathname.endsWith('/deactivate')) changed = true;
          else if (changed && url.pathname.endsWith('/admin/users')) {
            await new Promise((resolve) => setTimeout(resolve, 600));
          }
          return undefined;
        },
      });

      await user.click(
        within(await rowOf('Max Mitarbeiter')).getByRole('button', { name: /deaktivieren/ }),
      );
      await user.click(
        within(await screen.findByRole('alertdialog')).getByRole('button', {
          name: 'Deaktivieren',
        }),
      );

      await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument(), {
        timeout: 2000,
      });
      await waitFor(
        () => expect(screen.getByRole('heading', { level: 2, name: 'Konten' })).toHaveFocus(),
        AFTER_CLOSE,
      );
      expect(names()).not.toContain('Max Mitarbeiter');
    });
  });
});
