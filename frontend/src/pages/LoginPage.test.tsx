import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent, { type UserEvent } from '@testing-library/user-event';
import {
  MemoryRouter,
  Route,
  Routes,
  useLocation,
  useNavigate,
  type InitialEntry,
} from 'react-router-dom';
import { apiFetch } from '@/api/client';
import { AuthProvider } from '@/auth/AuthContext';
import { RequireAuth } from '@/auth/RequireAuth';
import { useAuth } from '@/auth/useAuth';
import { tokenStore } from '@/auth/tokenStore';
import type { Role } from '@/auth/types';
import { LoginPage } from '@/pages/LoginPage';
import { installFakeApi, json, networkError, users } from '@/test/fakeApi';
import { viennaTime } from '@/lib/zone';

const EXPIRED = 'Deine Sitzung ist abgelaufen. Melde dich erneut an.';
const SERVER_ERROR = 'Die Anmeldung hat gerade nicht geklappt. Versuche es gleich noch einmal.';
const NETWORK_ERROR = 'Keine Verbindung zum Server. Prüfe dein Netz und versuche es erneut.';

/** Geschützte Seite mit dem Nötigsten: Titel, aktueller Ort, Abmelden, Zurück und eine API-Anfrage. */
function Page({ title }: { title: string }) {
  const { logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  return (
    <main>
      <h1>{title}</h1>
      <p data-testid="location">{`${location.pathname}${location.search}${location.hash}`}</p>
      <button type="button" onClick={logout}>
        Abmelden
      </button>
      <button type="button" onClick={() => navigate(-1)}>
        Zurück
      </button>
      <button type="button" onClick={() => void apiFetch('/rooms').catch(() => {})}>
        Räume laden
      </button>
    </main>
  );
}

function protectedPage(title: string, roles?: Role[]) {
  return (
    <RequireAuth roles={roles}>
      <Page title={title} />
    </RequireAuth>
  );
}

// Kleiner Routenbaum wie in App.tsx: Login offen, der Rest geschützt, Verwaltung nur für Admins.
// Mehrere Einträge bilden den Verlauf, der letzte ist die aktuelle Seite.
function renderAt(entry: InitialEntry | InitialEntry[], token?: string) {
  if (token) tokenStore.set(token);
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <AuthProvider>
        <MemoryRouter initialEntries={Array.isArray(entry) ? entry : [entry]}>
          <Routes>
            <Route path="login" element={<LoginPage />} />
            <Route index element={protectedPage('Räume')} />
            <Route path="buchungen" element={protectedPage('Meine Buchungen')} />
            <Route path="verwaltung/*" element={protectedPage('Verwaltung', ['ADMIN'])} />
            <Route path="*" element={protectedPage('Seite nicht gefunden')} />
          </Routes>
        </MemoryRouter>
      </AuthProvider>
    </QueryClientProvider>,
  );
}

const emailField = () => screen.getByLabelText(/^E-Mail/, { selector: 'input' });
const passwordField = () => screen.getByLabelText(/^Passwort/, { selector: 'input' });
const submitButton = () => screen.getByRole('button', { name: 'Anmelden' });

async function signIn(user: UserEvent, email: string, password = 'demo1234') {
  await user.type(emailField(), email);
  await user.type(passwordField(), password);
  await user.click(submitButton());
}

describe('LoginPage', () => {
  beforeEach(() => {
    tokenStore.clear();
    installFakeApi();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  describe('Fehler beim Anmelden', () => {
    it('zeigt falsche Zugangsdaten am Passwortfeld', async () => {
      const user = userEvent.setup();
      renderAt('/login');

      await signIn(user, 'lena@demo.mci.local', 'falsch');

      await waitFor(() => expect(passwordField()).toHaveAttribute('aria-invalid', 'true'));
      expect(passwordField()).toHaveAccessibleDescription(/E-Mail oder Passwort ist falsch/);
      expect(passwordField()).toHaveFocus();
      // Der Fehler hängt still am Feld; vorgelesen wird er mit dem Fokus, nicht als Warnung
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });

    it('springt bei zwei leeren Feldern aufs erste und nennt die Zahl der Fehler höflich', async () => {
      const user = userEvent.setup();
      const fetchMock = installFakeApi();
      renderAt('/login');

      await user.click(submitButton());

      expect(emailField()).toHaveFocus();
      expect(emailField()).toHaveAccessibleDescription('Gib deine E-Mail-Adresse ein.');
      expect(passwordField()).toHaveAccessibleDescription('Gib dein Passwort ein.');
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
      expect(
        screen
          .getAllByRole('status')
          .some(
            (status) =>
              status.textContent === '2 Fehler im Formular, der Fokus steht auf dem ersten.',
          ),
      ).toBe(true);
      expect(fetchMock).not.toHaveBeenCalled();
    });

    it('zeigt einen Serverfehler als eine Meldung über den Feldern, nicht am Passwortfeld', async () => {
      const user = userEvent.setup();
      installFakeApi({ login: () => json(500, { detail: 'Interner Fehler' }) });
      renderAt('/login');

      await signIn(user, 'lena@demo.mci.local');

      const alert = await screen.findByRole('alert');
      expect(alert).toHaveTextContent(SERVER_ERROR);
      expect(
        alert.compareDocumentPosition(emailField()) & Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
      expect(passwordField()).not.toHaveAttribute('aria-invalid');
      expect(passwordField()).not.toHaveAccessibleDescription();
      expect(emailField()).not.toHaveAttribute('aria-invalid');
      expect(submitButton()).toHaveFocus();
    });

    it('zeigt eine eigene Meldung, wenn keine Verbindung besteht', async () => {
      const user = userEvent.setup();
      installFakeApi({ login: networkError });
      renderAt('/login');

      await signIn(user, 'lena@demo.mci.local');

      expect(await screen.findByRole('alert')).toHaveTextContent(NETWORK_ERROR);
      expect(passwordField()).not.toHaveAttribute('aria-invalid');
    });

    it('wertet eine 2xx-Antwort ohne Token als Serverfehler', async () => {
      const user = userEvent.setup();
      installFakeApi({ login: () => json(200, { user: users.USER }) });
      renderAt('/login');

      await signIn(user, 'lena@demo.mci.local');

      expect(await screen.findByRole('alert')).toHaveTextContent(SERVER_ERROR);
      expect(screen.getByRole('heading', { name: 'Anmelden' })).toBeInTheDocument();
      expect(tokenStore.get()).toBeNull();
    });

    it('räumt die Meldung beim nächsten Versuch weg', async () => {
      const user = userEvent.setup();
      let serverDown = true;
      installFakeApi({ login: () => (serverDown ? json(502, {}) : undefined) });
      renderAt('/login');
      await signIn(user, 'lena@demo.mci.local');
      await screen.findByRole('alert');

      serverDown = false;
      await user.click(submitButton());

      expect(await screen.findByRole('heading', { name: 'Räume' })).toBeInTheDocument();
    });

    it('ersetzt die Meldung über den Feldern, wenn der nächste Versuch an den Zugangsdaten scheitert', async () => {
      const user = userEvent.setup();
      let serverDown = true;
      installFakeApi({ login: () => json(serverDown ? 500 : 401, {}) });
      renderAt('/login');
      await signIn(user, 'lena@demo.mci.local');
      expect(await screen.findByRole('alert')).toHaveTextContent(SERVER_ERROR);

      serverDown = false;
      await user.click(submitButton());

      // Die alte Meldung verschwindet, der neue Fehler steht am Passwortfeld
      await waitFor(() => expect(passwordField()).toHaveAttribute('aria-invalid', 'true'));
      expect(passwordField()).toHaveAccessibleDescription(/E-Mail oder Passwort ist falsch/);
      expect(screen.queryByText(SERVER_ERROR)).not.toBeInTheDocument();
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });

    it('behandelt ein Passwort nur aus Leerzeichen als leer', async () => {
      const user = userEvent.setup();
      const fetchMock = installFakeApi();
      renderAt('/login');

      await signIn(user, 'lena@demo.mci.local', '   ');

      expect(passwordField()).toHaveAccessibleDescription('Gib dein Passwort ein.');
      expect(passwordField()).toHaveFocus();
      expect(fetchMock).not.toHaveBeenCalled();
    });

    it('sendet das Passwort unverändert und die E-Mail ohne Leerzeichen am Rand', async () => {
      const user = userEvent.setup();
      const fetchMock = installFakeApi();
      renderAt('/login');

      await signIn(user, ' lena@demo.mci.local ', ' demo 1234 ');

      await waitFor(() => expect(passwordField()).toHaveAttribute('aria-invalid', 'true'));
      expect(JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body))).toEqual({
        email: 'lena@demo.mci.local',
        password: ' demo 1234 ',
      });
    });
  });

  describe('Hinweis auf eine abgelaufene Sitzung', () => {
    it('erscheint, wenn das gespeicherte Token beim Start abgelehnt wird, und verschwindet beim Absenden', async () => {
      const user = userEvent.setup();
      renderAt('/buchungen', 'abgelaufen');

      // Der Text steht im Hinweis-Baustein; die Rolle trägt dessen äußeres Element
      const notice = await screen.findByText(EXPIRED);
      expect(notice.closest('[role="status"]')).toBeInTheDocument();

      await user.click(submitButton());

      expect(screen.queryByText(EXPIRED)).not.toBeInTheDocument();
    });

    it('erscheint nach einem 401 während der Sitzung; danach geht es zurück zur Seite', async () => {
      const user = userEvent.setup();
      renderAt('/buchungen?tag=heute', 'token-2');
      await screen.findByRole('heading', { name: 'Meine Buchungen' });
      installFakeApi({ other: () => json(401, {}) });

      await user.click(screen.getByRole('button', { name: 'Räume laden' }));

      expect(await screen.findByText(EXPIRED)).toBeInTheDocument();
      expect(tokenStore.get()).toBeNull();

      await signIn(user, 'lena@demo.mci.local');

      expect(await screen.findByRole('heading', { name: 'Meine Buchungen' })).toBeInTheDocument();
      expect(screen.getByTestId('location')).toHaveTextContent('/buchungen?tag=heute');
    });

    it('erscheint nicht nach dem Abmelden', async () => {
      const user = userEvent.setup();
      renderAt('/', 'token-2');

      await user.click(await screen.findByRole('button', { name: 'Abmelden' }));

      expect(screen.getByRole('heading', { name: 'Anmelden' })).toBeInTheDocument();
      expect(screen.queryByText(EXPIRED)).not.toBeInTheDocument();
    });

    it('erscheint nicht beim ersten Besuch', () => {
      renderAt('/login');

      expect(screen.queryByText(EXPIRED)).not.toBeInTheDocument();
    });
  });

  describe('Ziel nach der Anmeldung', () => {
    it('führt nach dem Abmelden auf einer Admin-Seite eine Studentin zu den Räumen', async () => {
      const user = userEvent.setup();
      renderAt('/verwaltung', 'token-1');
      await user.click(await screen.findByRole('button', { name: 'Abmelden' }));

      await signIn(user, 'sara@demo.mci.local');

      expect(await screen.findByRole('heading', { name: 'Räume' })).toBeInTheDocument();
      expect(screen.getByTestId('location')).toHaveTextContent(/^\/$/);
    });

    it('führt nach dem Abmelden auch denselben Admin zu den Räumen', async () => {
      const user = userEvent.setup();
      renderAt('/verwaltung', 'token-1');
      await user.click(await screen.findByRole('button', { name: 'Abmelden' }));

      await signIn(user, 'admin@demo.mci.local');

      expect(await screen.findByRole('heading', { name: 'Räume' })).toBeInTheDocument();
    });

    // Der Router unterscheidet weder Groß- und Kleinschreibung noch Prozentkodierung
    it.each(['/verwaltung/raeume?x=1', '/Verwaltung', '/VERWALTUNG/raeume', '/%76erwaltung'])(
      'führt eine Studentin vom Admin-Link %s zu den Räumen statt auf die Sperrseite',
      async (path) => {
        const user = userEvent.setup();
        renderAt(path);

        await signIn(user, 'sara@demo.mci.local');

        expect(await screen.findByRole('heading', { name: 'Räume' })).toBeInTheDocument();
        expect(screen.getByTestId('location')).toHaveTextContent(/^\/$/);
        expect(screen.queryByText('Dieser Bereich ist für Admins')).not.toBeInTheDocument();
      },
    );

    it.each(['/verwaltung', '/Verwaltung'])(
      'führt einen Admin vom Admin-Link %s dorthin zurück',
      async (path) => {
        const user = userEvent.setup();
        renderAt(path);

        await signIn(user, 'admin@demo.mci.local');

        expect(await screen.findByRole('heading', { name: 'Verwaltung' })).toBeInTheDocument();
        expect(screen.getByTestId('location')).toHaveTextContent(path);
      },
    );

    it('lässt „Zurück“ nach Abmelden und neuer Anmeldung weder zum Login noch zur alten Seite führen', async () => {
      const user = userEvent.setup();
      renderAt(['/buchungen', '/verwaltung'], 'token-1');
      await user.click(await screen.findByRole('button', { name: 'Abmelden' }));
      await signIn(user, 'sara@demo.mci.local');
      await screen.findByRole('heading', { name: 'Räume' });

      await user.click(screen.getByRole('button', { name: 'Zurück' }));

      expect(await screen.findByRole('heading', { name: 'Meine Buchungen' })).toBeInTheDocument();
      expect(screen.getByTestId('location')).toHaveTextContent('/buchungen');
    });

    it('behält Suche und Anker des gemerkten Ziels', async () => {
      const user = userEvent.setup();
      renderAt('/buchungen?tag=heute#liste');

      await signIn(user, 'lena@demo.mci.local');

      expect(await screen.findByRole('heading', { name: 'Meine Buchungen' })).toBeInTheDocument();
      expect(screen.getByTestId('location')).toHaveTextContent('/buchungen?tag=heute#liste');
    });

    it('folgt keinem gemerkten Ziel, das der Browser als fremde Adresse lesen würde', async () => {
      const user = userEvent.setup();
      renderAt('//fremd.example/pfad');

      await signIn(user, 'lena@demo.mci.local');

      expect(await screen.findByRole('heading', { name: 'Räume' })).toBeInTheDocument();
      expect(screen.getByTestId('location')).toHaveTextContent(/^\/$/);
    });

    // Nur ein Skript derselben Seite kann den Router-State so setzen; trotzdem bleibt das Ziel intern
    it.each<[string, { pathname: string; search?: string; hash?: string }]>([
      ['einer Suche ohne Fragezeichen', { pathname: '/', search: '/fremd.example' }],
      ['einem Anker ohne Raute', { pathname: '/', hash: '//fremd.example' }],
      ['einem Rückstrich im Pfad', { pathname: '/\\fremd.example' }],
    ])('bleibt bei einem gemerkten Ziel mit %s auf den Räumen', async (_, from) => {
      const user = userEvent.setup();
      renderAt({ pathname: '/login', state: { from } });

      await signIn(user, 'lena@demo.mci.local');

      expect(await screen.findByRole('heading', { name: 'Räume' })).toBeInTheDocument();
      expect(screen.getByTestId('location')).toHaveTextContent(/^\/$/);
    });

    it('leitet bereits Angemeldete von /login zu den Räumen', async () => {
      renderAt('/login', 'token-4');

      expect(await screen.findByRole('heading', { name: 'Räume' })).toBeInTheDocument();
    });
  });

  describe('Formular', () => {
    it('bleibt benutzbar, wenn der Server bei der Prüfung des gespeicherten Tokens nicht antwortet', async () => {
      const user = userEvent.setup();
      installFakeApi({ me: () => json(500, {}) });
      renderAt('/login', 'token-1');

      await signIn(user, 'sara@demo.mci.local');

      expect(await screen.findByRole('heading', { name: 'Räume' })).toBeInTheDocument();
      expect(tokenStore.get()).toBe('token-4');
    });

    it('meldet den laufenden Versuch als Statusmeldung außerhalb der Schaltfläche', async () => {
      const user = userEvent.setup();
      let answer: (response: Response) => void = () => {};
      installFakeApi({ login: () => new Promise<Response>((resolve) => (answer = resolve)) });
      renderAt('/login');
      const status = screen
        .getAllByRole('status')
        .find((element) => !submitButton().contains(element));
      expect(status).toBeEmptyDOMElement();

      await signIn(user, 'lena@demo.mci.local');

      expect(status).toHaveTextContent('Anmeldung läuft');
      expect(status).toHaveClass('sr-only');

      answer(json(500, {}));

      await screen.findByRole('alert');
      await waitFor(() => expect(status).toBeEmptyDOMElement());
    });

    it('schaltet das Passwort sichtbar, ohne den Zustand doppelt zu melden', async () => {
      const user = userEvent.setup();
      renderAt('/login');
      const toggle = screen.getByRole('button', { name: 'Passwort anzeigen' });
      expect(toggle).not.toHaveAttribute('aria-pressed');
      expect(passwordField()).toHaveAttribute('type', 'password');

      await user.click(toggle);

      expect(toggle).toHaveAccessibleName('Passwort verbergen');
      expect(toggle).not.toHaveAttribute('aria-pressed');
      expect(passwordField()).toHaveAttribute('type', 'text');
      expect(passwordField()).toHaveAttribute('autocapitalize', 'none');
      expect(passwordField()).toHaveAttribute('autocorrect', 'off');
      expect(passwordField()).toHaveAttribute('spellcheck', 'false');
    });

    it('hat einen Hauptbereich, auf den der Fokus per Skript gesetzt werden kann', () => {
      renderAt('/login');

      const main = screen.getByRole('main');
      expect(main).toHaveAttribute('id', 'main');
      expect(main).toHaveAttribute('tabindex', '-1');
    });

    it('zeigt keine Testzugänge und füllt kein Feld vor', () => {
      renderAt('/login');

      expect(screen.queryByText(/Testzugang/)).not.toBeInTheDocument();
      expect(emailField()).toHaveValue('');
      expect(passwordField()).toHaveValue('');
    });
  });

  describe('Blauer Block mit Marke und Uhrzeit', () => {
    it('gehört zum Hauptbereich, nennt das Datum als Text und zeigt die Uhrzeit nur fürs Auge', () => {
      vi.useFakeTimers({ toFake: ['Date'] });
      vi.setSystemTime(viennaTime(2026, 10, 13, 10, 42));
      renderAt('/login');

      const main = screen.getByRole('main');
      expect(within(main).getByText('Dienstag, 13. Oktober')).toBeInTheDocument();
      expect(within(main).getByText('10:42')).toHaveAttribute('aria-hidden', 'true');
      expect(main).toHaveTextContent('MCI Raumbuchung');
      // Die Seite bleibt bei einer Landmarke; „banner“ gehört dem Header des Grundlayouts
      expect(screen.queryByRole('banner')).not.toBeInTheDocument();
    });

    it('zeigt die Tageslinie als Schmuck, mit dem Strich „Jetzt“ nur zwischen 07 und 22 Uhr', () => {
      vi.useFakeTimers({ toFake: ['Date'] });
      vi.setSystemTime(viennaTime(2026, 10, 13, 14, 30));
      const first = renderAt('/login');

      // 14:30 liegt genau in der Mitte der Skala von 07 bis 22 Uhr
      const now = first.container.querySelector('[data-now]');
      expect(now).toHaveStyle({ left: '50.000%' });
      expect(now?.parentElement).toHaveAttribute('aria-hidden', 'true');

      first.unmount();
      vi.setSystemTime(viennaTime(2026, 10, 13, 23, 15));
      const late = renderAt('/login');

      expect(late.container.querySelector('[data-now]')).not.toBeInTheDocument();
    });

    // Ohne CSS nur ein Rauchtest der Klassen: Handy und Tablet sind einspaltig (Breakpoints im
    // Entwurf), zwei Spalten gibt es erst ab 1024 px
    it('stellt Block und Formular erst ab lg nebeneinander', () => {
      renderAt('/login');

      const main = screen.getByRole('main');
      expect(main).toHaveClass('flex-col', 'lg:grid', 'lg:grid-cols-2');
      expect(main.className).not.toMatch(/(^|\s)md:grid/);
    });

    // Der globale Fokusrahmen ist MCI-Blau und wäre auf dem blauen Block unsichtbar
    it('gibt dem blauen Block einen weißen Fokusrahmen für alles, was dort einmal fokussierbar wird', () => {
      renderAt('/login');

      const block = screen.getByText('MCI').closest('.bg-accent');
      expect(block).toHaveClass('[--focus:var(--on-accent)]');
    });

    it('stellt die Uhrzeit weiter, ohne dass die Seite neu geladen wird', () => {
      vi.useFakeTimers();
      vi.setSystemTime(viennaTime(2026, 10, 13, 10, 42, 50));
      renderAt('/login');
      expect(screen.getByText('10:42')).toBeInTheDocument();

      act(() => {
        vi.advanceTimersByTime(15_000);
      });

      expect(screen.getByText('10:43')).toBeInTheDocument();
    });
  });
});
