import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { App } from '@/App';
import { AuthProvider } from '@/auth/AuthContext';
import { tokenStore } from '@/auth/tokenStore';
import { clearNetworkChoice, saveNetworkChoice } from '@/booking/network';
import { installFakeApi, users } from '@/test/fakeApi';

// Nach einem Update gibt es die alte Datei der Raumseite nicht mehr: das Nachladen scheitert mit
// der Meldung des Browsers (hier beim Zugriff auf die Seite im nachgeladenen Modul)
vi.mock('@/pages/RoomDetailPage', () => ({
  get RoomDetailPage(): never {
    throw new TypeError(
      'Failed to fetch dynamically imported module: https://raum.mci.at/assets/RoomDetailPage-C8pL2lGv.js',
    );
  },
}));

describe('App nach einem Update', () => {
  beforeEach(() => {
    tokenStore.clear();
    // Standort schon gewählt, sonst verdeckt der Standort-Dialog (INT-29) die Seite
    saveNetworkChoice('none');
    installFakeApi();
    vi.stubGlobal('scrollTo', vi.fn());
    // React meldet den abgefangenen Fehler selbst noch einmal
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    clearNetworkChoice();
  });

  it('zeigt statt einer weißen Seite „Neue Version verfügbar“ im Rahmen, die Navigation bleibt', async () => {
    tokenStore.set(`token-${users.USER.id}`);
    render(
      <QueryClientProvider client={new QueryClient()}>
        <AuthProvider>
          <MemoryRouter initialEntries={['/raeume/11']}>
            <App />
          </MemoryRouter>
        </AuthProvider>
      </QueryClientProvider>,
    );

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Neue Version verfügbar' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Neu laden' })).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'Hauptnavigation' })).toBeInTheDocument();
  });
});
