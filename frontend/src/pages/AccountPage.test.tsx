import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from '@/auth/AuthContext';
import { tokenStore } from '@/auth/tokenStore';
import { useAuth } from '@/auth/useAuth';
import { clearNetworkChoice, saveNetworkChoice } from '@/booking/network';
import { AccountPage } from '@/pages/AccountPage';
import { installFakeApi, json, networkError, users, type FakeApiOverrides } from '@/test/fakeApi';
import { createFakeUsersApi, type FakeUsersApi } from '@/test/fakeUsersApi';

type Handler = NonNullable<FakeApiOverrides['other']>;

/** Token vor dem Ändern: `/me` kennt es, die Antwort aufs Ändern bringt `token-2`. */
const OLD_TOKEN = 'altes-token-2';

/** Zeigt, wer angemeldet ist, wie es der Header täte. */
function SessionProbe() {
  const { status, user } = useAuth();
  return <output data-testid="session">{status === 'authenticated' ? user?.name : status}</output>;
}

/** Konto-Seite als Lena (Mitarbeitende), angemeldet über den AuthProvider. */
function renderAccount({
  before,
  setup,
}: { before?: Handler; setup?: (api: FakeUsersApi) => void } = {}) {
  const api = createFakeUsersApi();
  setup?.(api);
  tokenStore.set(OLD_TOKEN);
  const fetchMock = installFakeApi({
    me: ({ headers }) =>
      headers.get('Authorization') === `Bearer ${OLD_TOKEN}` ? json(200, users.USER) : undefined,
    other: async (request) => {
      const early = await before?.(request);
      if (early) return early;
      // Mit dem alten Token spricht der Ersatz als Lena (sonst wäre es der Admin)
      if (request.headers.get('Authorization') === `Bearer ${OLD_TOKEN}`) {
        request.headers.set('Authorization', 'Bearer token-2');
      }
      return api.handle(request);
    },
  });
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <AuthProvider>
        <MemoryRouter initialEntries={['/konto']}>
          <Routes>
            <Route path="konto" element={<AccountPage />} />
          </Routes>
          <SessionProbe />
        </MemoryRouter>
      </AuthProvider>
    </QueryClientProvider>,
  );
  return { api, fetchMock };
}

const field = (name: string) => screen.getByLabelText(name, { selector: 'input' });

async function fill(current: string, next: string, repeat = next) {
  const user = userEvent.setup();
  await screen.findByRole('heading', { level: 2, name: 'Passwort ändern' });
  if (current) await user.type(field('Aktuelles Passwort'), current);
  if (next) await user.type(field('Neues Passwort'), next);
  if (repeat) await user.type(field('Neues Passwort wiederholen'), repeat);
  await user.click(screen.getByRole('button', { name: 'Passwort ändern' }));
  return user;
}

describe('AccountPage', () => {
  afterEach(() => {
    tokenStore.clear();
    clearNetworkChoice();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  // INT-14 mit INT-29 und INT-34: „Abmelden“ steht nicht mehr im Header, sondern hier
  it('meldet über „Abmelden“ in der Randspalte des Titels ab', async () => {
    const user = userEvent.setup();
    saveNetworkChoice(1);
    renderAccount();
    await waitFor(() => expect(screen.getByTestId('session')).toHaveTextContent('Lena Lehrende'));

    await user.click(screen.getByRole('button', { name: 'Abmelden' }));

    await waitFor(() => expect(screen.getByTestId('session')).toHaveTextContent('anonymous'));
    expect(tokenStore.get()).toBeNull();
    // Der Standort gehört zur Sitzung (INT-29): Die nächste Person wird neu gefragt
    expect(sessionStorage.getItem('mrb.network')).toBeNull();
  });

  it('zeigt den Standort in Worten und ändert ihn über denselben Dialog wie der Header', async () => {
    const user = userEvent.setup();
    saveNetworkChoice('none');
    renderAccount();

    const section = await screen.findByRole('region', { name: 'Standort (Simulation)' });
    expect(section).toHaveTextContent('Nicht im MCI-Netz');
    // Warum es zählt: Gehzeit im MCI-Netz, sonst 60 Minuten; Simulation, im Betrieb das Intranet
    expect(section).toHaveTextContent(
      'Im MCI-Netz eines Gebäudes reicht für Räume dort die Gehzeit als Vorlauf, sonst buchst du frühestens 60 Minuten im Voraus. In dieser Simulation wählst du den Standort selbst; im Betrieb erkennt ihn das MCI-Intranet.',
    );
    const change = within(section).getByRole('button', { name: 'Standort ändern' });
    expect(change).toHaveAccessibleDescription('Nicht im MCI-Netz');

    await user.click(change);
    const dialog = within(await screen.findByRole('dialog', { name: 'Standort' }));
    expect(dialog.getByRole('radio', { name: 'Nicht im MCI-Netz' })).toBeChecked();
    await user.click(await dialog.findByRole('radio', { name: 'Im MCI-Netz von MCI I' }));
    await user.click(dialog.getByRole('button', { name: 'Übernehmen' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(sessionStorage.getItem('mrb.network')).toBe('1');
    await waitFor(() => expect(section).toHaveTextContent('Im MCI-Netz von MCI I'));
    expect(change).toHaveAccessibleDescription('Im MCI-Netz von MCI I');
    // Fokus zurück auf „Standort ändern“, danach sagt die Region, was gilt
    await waitFor(() => expect(change).toHaveFocus());
    await waitFor(() =>
      expect(within(section).getByRole('status')).toHaveTextContent(
        'Standort übernommen: Im MCI-Netz von MCI I (Simulation).',
      ),
    );
  });

  it('zeigt Name, E-Mail und Rolle und sagt, wer sie ändert', async () => {
    renderAccount();

    const details = await screen.findByRole('region', { name: 'Angaben' });
    expect(within(details).getByText('Lena Lehrende')).toBeInTheDocument();
    expect(within(details).getByText('lena@demo.mci.local')).toBeInTheDocument();
    expect(within(details).getByText('Mitarbeitende')).toBeInTheDocument();
    expect(details).toHaveTextContent('Name, E-Mail und Rolle ändert die Verwaltung.');
    expect(screen.getByRole('heading', { level: 1, name: 'Konto' })).toBeInTheDocument();
  });

  it('prüft vor dem Senden und setzt den Fokus auf das erste Feld mit Fehler', async () => {
    const { fetchMock } = renderAccount();

    await fill('', 'lena', 'lena');

    expect(field('Aktuelles Passwort')).toHaveFocus();
    expect(field('Aktuelles Passwort')).toHaveAccessibleDescription(
      'Gib dein aktuelles Passwort ein.',
    );
    expect(field('Neues Passwort')).toHaveAccessibleDescription(/Mindestens 10 Zeichen\.$/);
    expect(fetchMock.mock.calls.some(([url]) => String(url).endsWith('/me/password'))).toBe(false);
  });

  it('verlangt zweimal dasselbe neue Passwort', async () => {
    renderAccount();

    await fill('demo1234', 'pferd batterie', 'pferd baterie');

    expect(field('Neues Passwort wiederholen')).toHaveFocus();
    expect(field('Neues Passwort wiederholen')).toHaveAccessibleDescription(
      'Die beiden neuen Passwörter sind nicht gleich. Tipp das neue noch einmal.',
    );
  });

  it('setzt ein falsches aktuelles Passwort als Fehler an sein Feld', async () => {
    renderAccount();

    await fill('falsch-1234', 'pferd batterie');

    await waitFor(() => expect(field('Aktuelles Passwort')).toHaveFocus());
    expect(field('Aktuelles Passwort')).toHaveAccessibleDescription(
      'Das aktuelle Passwort stimmt nicht.',
    );
    expect(tokenStore.get()).toBe(OLD_TOKEN);
  });

  it('ändert das Passwort, übernimmt das neue Token und bleibt angemeldet', async () => {
    const { api } = renderAccount();

    await fill('demo1234', 'pferd batterie');

    const done = await screen.findByText(/Passwort geändert\./);
    expect(done.closest('[role="status"]')).toBeInTheDocument();
    await waitFor(() => expect(done.closest('[tabindex="-1"]')).toHaveFocus());
    expect(api.accounts.find((account) => account.id === 2)?.password).toBe('pferd batterie');
    expect(tokenStore.get()).toBe('token-2');
    expect(screen.getByTestId('session')).toHaveTextContent('Lena Lehrende');
    for (const name of ['Aktuelles Passwort', 'Neues Passwort', 'Neues Passwort wiederholen']) {
      expect(field(name)).toHaveValue('');
    }
  });

  it('sagt ohne Verbindung, dass das neue Passwort vielleicht schon gilt', async () => {
    renderAccount({
      before: ({ url }) => (url.pathname.endsWith('/me/password') ? networkError() : undefined),
    });

    await fill('demo1234', 'pferd batterie');

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Keine Verbindung zum Server. Versuch es noch einmal. Meldet dich die App danach ab, gilt schon das neue Passwort.',
    );
    expect(tokenStore.get()).toBe(OLD_TOKEN);
  });

  it('zeigt die Passwörter auf Wunsch im Klartext', async () => {
    const user = userEvent.setup();
    renderAccount();
    await screen.findByRole('heading', { level: 2, name: 'Passwort ändern' });

    await user.click(screen.getByRole('checkbox', { name: 'Passwörter anzeigen' }));

    expect(field('Aktuelles Passwort')).toHaveAttribute('type', 'text');
    expect(field('Neues Passwort wiederholen')).toHaveAttribute('type', 'text');
  });
});
