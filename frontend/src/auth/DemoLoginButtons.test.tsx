import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from '@/auth/AuthContext';
import { UNLOCK_KEY, sha256Hex } from '@/auth/demoLogins';
import { tokenStore } from '@/auth/tokenStore';
import { isoDate } from '@/lib/zone';
import { LoginPage } from '@/pages/LoginPage';
import { installFakeApi } from '@/test/fakeApi';

/** Schnell-Login mit den Demo-Konten auf der Anmeldeseite (INT-102). */

function renderLogin() {
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <AuthProvider>
        <MemoryRouter initialEntries={['/login']}>
          <Routes>
            <Route path="login" element={<LoginPage />} />
            <Route index element={<h1>Räume</h1>} />
          </Routes>
        </MemoryRouter>
      </AuthProvider>
    </QueryClientProvider>,
  );
}

const lenaButton = () =>
  screen.getByRole('button', {
    name: 'Anmelden als Lena, Lehrende, bucht alle Räume und Serien',
  });
const passphraseField = () => screen.getByLabelText(/^Zugangspasswort/, { selector: 'input' });

describe('Schnell-Login mit Demo-Konten', () => {
  beforeEach(() => {
    tokenStore.clear();
    window.localStorage.clear();
    installFakeApi();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('fehlt ohne VITE_DEMO_LOGINS', () => {
    renderLogin();

    expect(
      screen.queryByRole('heading', { name: 'Mit Testkonto anmelden' }),
    ).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Anmelden als/ })).not.toBeInTheDocument();
  });

  it('zeigt alle fünf Konten und meldet ohne Zugangspasswort direkt an', async () => {
    vi.stubEnv('VITE_DEMO_LOGINS', 'true');
    const user = userEvent.setup();
    renderLogin();

    expect(screen.getAllByRole('button', { name: /^Anmelden als / })).toHaveLength(5);
    await user.click(lenaButton());

    expect(await screen.findByRole('heading', { name: 'Räume' })).toBeInTheDocument();
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  });

  describe('mit Zugangspasswort', () => {
    beforeEach(async () => {
      vi.stubEnv('VITE_DEMO_LOGINS', 'true');
      vi.stubEnv('VITE_DEMO_PASSPHRASE_SHA256', await sha256Hex('Test-Gruppe'));
    });

    it('fragt beim ersten Klick, lehnt ein falsches ab und meldet mit dem richtigen an', async () => {
      const user = userEvent.setup();
      renderLogin();

      await user.click(lenaButton());
      expect(screen.getByRole('alertdialog', { name: 'Zugangspasswort' })).toBeInTheDocument();
      expect(passphraseField()).toHaveFocus();

      await user.type(passphraseField(), 'falsch{Enter}');
      await waitFor(() =>
        expect(passphraseField()).toHaveAccessibleDescription(/Das Zugangspasswort stimmt nicht/),
      );
      expect(passphraseField()).toHaveAttribute('aria-invalid', 'true');
      expect(window.localStorage.getItem(UNLOCK_KEY)).toBeNull();
      expect(screen.queryByRole('heading', { name: 'Räume' })).not.toBeInTheDocument();

      await user.clear(passphraseField());
      await user.type(passphraseField(), ' Test-Gruppe ');
      await user.click(screen.getByRole('button', { name: 'Als Lena anmelden' }));

      expect(await screen.findByRole('heading', { name: 'Räume' })).toBeInTheDocument();
      expect(window.localStorage.getItem(UNLOCK_KEY)).toBe(isoDate(new Date()));
    });

    it('fragt am selben Tag nicht noch einmal', async () => {
      window.localStorage.setItem(UNLOCK_KEY, isoDate(new Date()));
      const user = userEvent.setup();
      renderLogin();

      await user.click(lenaButton());

      expect(await screen.findByRole('heading', { name: 'Räume' })).toBeInTheDocument();
      expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    });

    it('fragt am nächsten Tag wieder', async () => {
      const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000);
      window.localStorage.setItem(UNLOCK_KEY, isoDate(yesterday));
      const user = userEvent.setup();
      renderLogin();

      await user.click(lenaButton());

      expect(screen.getByRole('alertdialog', { name: 'Zugangspasswort' })).toBeInTheDocument();
    });

    it('verlangt eine Eingabe und schließt mit „Abbrechen“ ohne Anmeldung', async () => {
      const user = userEvent.setup();
      renderLogin();

      await user.click(lenaButton());
      await user.click(screen.getByRole('button', { name: 'Als Lena anmelden' }));
      expect(passphraseField()).toHaveAccessibleDescription(/Gib das Zugangspasswort ein/);

      await user.click(screen.getByRole('button', { name: 'Abbrechen' }));
      await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
      expect(lenaButton()).toHaveFocus();
      expect(screen.queryByRole('heading', { name: 'Räume' })).not.toBeInTheDocument();
    });
  });
});
