import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { App } from '@/App';
import { AuthProvider } from '@/auth/AuthContext';
import { tokenStore } from '@/auth/tokenStore';
import { installFakeApi } from '@/test/fakeApi';

function renderAt(path: string, token?: string) {
  if (token) tokenStore.set(token);
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <AuthProvider>
        <MemoryRouter initialEntries={[path]}>
          <App />
        </MemoryRouter>
      </AuthProvider>
    </QueryClientProvider>,
  );
}

describe('App', () => {
  beforeEach(() => {
    tokenStore.clear();
    installFakeApi();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('schickt Abgemeldete zur Login-Seite', () => {
    renderAt('/');

    expect(screen.getByRole('heading', { name: 'Anmelden' })).toBeInTheDocument();
  });

  it('meldet an und führt zur ursprünglich gewünschten Seite', async () => {
    const user = userEvent.setup();
    renderAt('/buchungen');

    await user.type(screen.getByLabelText(/^E-Mail/, { selector: 'input' }), 'lena@demo.mci.local');
    await user.type(screen.getByLabelText(/^Passwort/, { selector: 'input' }), 'demo1234');
    await user.click(screen.getByRole('button', { name: 'Anmelden' }));

    expect(await screen.findByRole('heading', { name: 'Meine Buchungen' })).toBeInTheDocument();
  });

  it('zeigt bei falschem Passwort einen Fehler am Feld', async () => {
    const user = userEvent.setup();
    renderAt('/login');

    await user.type(screen.getByLabelText(/^E-Mail/, { selector: 'input' }), 'lena@demo.mci.local');
    await user.type(screen.getByLabelText(/^Passwort/, { selector: 'input' }), 'falsch');
    await user.click(screen.getByRole('button', { name: 'Anmelden' }));

    const password = screen.getByLabelText(/^Passwort/, { selector: 'input' });
    expect(await screen.findByRole('alert')).toHaveTextContent('E-Mail oder Passwort ist falsch');
    expect(password).toHaveAttribute('aria-invalid', 'true');
    expect(password).toHaveAccessibleDescription(/E-Mail oder Passwort ist falsch/);
    expect(password).toHaveFocus();
  });

  it('verlangt E-Mail und Passwort, bevor angefragt wird', async () => {
    const user = userEvent.setup();
    const fetchMock = installFakeApi();
    renderAt('/login');

    await user.click(screen.getByRole('button', { name: 'Anmelden' }));

    expect(screen.getByLabelText(/^E-Mail/, { selector: 'input' })).toHaveAccessibleDescription(
      'Gib deine E-Mail-Adresse ein.',
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('zeigt Admins Verwaltung und Statistik in der Navigation', async () => {
    renderAt('/', 'token-1');

    const nav = await screen.findByRole('navigation', { name: 'Hauptnavigation' });
    expect(within(nav).getByRole('link', { name: 'Verwaltung' })).toBeInTheDocument();
    expect(within(nav).getByRole('link', { name: 'Statistik' })).toBeInTheDocument();
  });

  it('blendet Verwaltung für Studierende aus und sperrt den direkten Aufruf', async () => {
    renderAt('/verwaltung', 'token-4');

    expect(await screen.findByText('Dieser Bereich ist für Admins')).toBeInTheDocument();
    const nav = screen.getByRole('navigation', { name: 'Hauptnavigation' });
    expect(within(nav).queryByRole('link', { name: 'Verwaltung' })).not.toBeInTheDocument();
    expect(within(nav).getByRole('link', { name: 'Räume' })).toBeInTheDocument();
  });

  it('meldet über den Header ab', async () => {
    const user = userEvent.setup();
    renderAt('/', 'token-2');

    await user.click(await screen.findByRole('button', { name: 'Abmelden' }));

    expect(screen.getByRole('heading', { name: 'Anmelden' })).toBeInTheDocument();
    expect(tokenStore.get()).toBeNull();
  });

  it('zeigt eine Fehlerseite für unbekannte Pfade', async () => {
    renderAt('/gibt-es-nicht', 'token-2');

    expect(
      await screen.findByRole('heading', { name: 'Seite nicht gefunden' }),
    ).toBeInTheDocument();
  });
});
