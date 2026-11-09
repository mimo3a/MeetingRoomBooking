import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation, type Location } from 'react-router-dom';
import { apiFetch } from '@/api/client';
import { AuthProvider } from '@/auth/AuthContext';
import { RequireAuth } from '@/auth/RequireAuth';
import { useAuth } from '@/auth/useAuth';
import { tokenStore } from '@/auth/tokenStore';
import { installFakeApi, json, networkError } from '@/test/fakeApi';

function ProtectedPage() {
  const { logout } = useAuth();
  return (
    <main id="main" tabIndex={-1}>
      <h1>Meine Buchungen</h1>
      <button type="button" onClick={logout}>
        Abmelden
      </button>
      <button type="button" onClick={() => void apiFetch('/rooms').catch(() => {})}>
        Räume laden
      </button>
    </main>
  );
}

/** Ersatz für die Login-Seite: zeigt, welches Rücksprungziel RequireAuth mitgegeben hat. */
function LoginStub() {
  const from = (useLocation().state as { from?: Location } | null)?.from;
  return (
    <main>
      <h1>Anmelden</h1>
      <p data-testid="from">{from ? `${from.pathname}${from.search}${from.hash}` : 'kein Ziel'}</p>
    </main>
  );
}

function renderAt(path: string, token?: string) {
  if (token) tokenStore.set(token);
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <AuthProvider>
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route path="login" element={<LoginStub />} />
            <Route
              path="buchungen"
              element={
                <RequireAuth>
                  <ProtectedPage />
                </RequireAuth>
              }
            />
          </Routes>
        </MemoryRouter>
      </AuthProvider>
    </QueryClientProvider>,
  );
}

describe('RequireAuth', () => {
  beforeEach(() => {
    tokenStore.clear();
    installFakeApi();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('schickt Abgemeldete zum Login und merkt sich Pfad, Suche und Anker', () => {
    renderAt('/buchungen?tag=heute#liste');

    expect(screen.getByRole('heading', { name: 'Anmelden' })).toBeInTheDocument();
    expect(screen.getByTestId('from')).toHaveTextContent('/buchungen?tag=heute#liste');
  });

  it('gibt nach dem Abmelden kein Rücksprungziel mit', async () => {
    const user = userEvent.setup();
    renderAt('/buchungen', 'token-2');

    await user.click(await screen.findByRole('button', { name: 'Abmelden' }));

    expect(screen.getByRole('heading', { name: 'Anmelden' })).toBeInTheDocument();
    expect(screen.getByTestId('from')).toHaveTextContent('kein Ziel');
  });

  it('merkt sich das Rücksprungziel, wenn die Sitzung abläuft', async () => {
    const user = userEvent.setup();
    renderAt('/buchungen', 'token-2');
    await screen.findByRole('heading', { name: 'Meine Buchungen' });
    installFakeApi({ other: () => json(401, {}) });

    await user.click(screen.getByRole('button', { name: 'Räume laden' }));

    expect(await screen.findByRole('heading', { name: 'Anmelden' })).toBeInTheDocument();
    expect(screen.getByTestId('from')).toHaveTextContent('/buchungen');
  });

  it('zeigt während der Prüfung beim Start weder die Seite noch den Login', () => {
    installFakeApi({ me: () => new Promise<Response>(() => {}) });
    renderAt('/buchungen', 'token-2');

    // Der Name ist zugleich sichtbarer Text neben dem Spinner
    expect(screen.getByRole('status', { name: 'Anmeldung wird geprüft' })).toHaveTextContent(
      'Anmeldung wird geprüft',
    );
    expect(screen.queryByRole('heading')).not.toBeInTheDocument();
    expect(screen.getByText('Raumbuchung')).toBeInTheDocument();
    // Kein „banner“ vor der Seite: wer den Header sucht, soll den des Grundlayouts finden
    expect(screen.queryByRole('banner')).not.toBeInTheDocument();
  });

  it('zeigt einen Hinweis, wenn der Server beim Start nicht antwortet, und prüft auf Wunsch erneut', async () => {
    const user = userEvent.setup();
    let serverDown = true;
    installFakeApi({ me: () => (serverDown ? json(500, {}) : undefined) });
    renderAt('/buchungen', 'token-2');

    expect(await screen.findByRole('alert')).toHaveTextContent('Der Server antwortet gerade nicht');
    expect(screen.queryByRole('heading', { name: 'Anmelden' })).not.toBeInTheDocument();
    expect(tokenStore.get()).toBe('token-2');
    // Hinweis und Seitentitel liegen im Hauptbereich, die Marke steht darüber
    const main = screen.getByRole('main');
    expect(main).toContainElement(screen.getByRole('alert'));
    expect(
      within(main).getByRole('heading', { level: 1, name: 'Server nicht erreichbar' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Raumbuchung')).toBeInTheDocument();
    expect(screen.queryByRole('banner')).not.toBeInTheDocument();

    serverDown = false;
    await user.click(screen.getByRole('button', { name: 'Erneut versuchen' }));

    expect(await screen.findByRole('heading', { name: 'Meine Buchungen' })).toBeInTheDocument();
    // Die Schaltfläche ist weg; der Fokus liegt auf dem Inhalt, nicht auf <body>
    await waitFor(() => expect(screen.getByRole('main')).toHaveFocus());
  });

  // Ohne Netz startet die installierte App aus dem Cache des Service Workers (INT-34)
  it('sagt ohne Netz „Keine Verbindung“ statt dem Server die Schuld zu geben', async () => {
    const online = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    installFakeApi({ me: () => networkError() });
    renderAt('/buchungen', 'token-2');

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Keine Verbindung');
    expect(alert).toHaveTextContent('Du bleibst angemeldet.');
    expect(alert).not.toHaveTextContent('Der Server antwortet gerade nicht');
    expect(tokenStore.get()).toBe('token-2');
    online.mockRestore();
  });

  it('bleibt beim Hinweis, solange der Server nicht antwortet, und gibt der Schaltfläche den Fokus zurück', async () => {
    const user = userEvent.setup();
    const fetchMock = installFakeApi({ me: () => json(503, {}) });
    renderAt('/buchungen', 'token-2');

    await user.click(await screen.findByRole('button', { name: 'Erneut versuchen' }));

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Erneut versuchen' })).toHaveFocus(),
    );
    expect(tokenStore.get()).toBe('token-2');
  });
});
