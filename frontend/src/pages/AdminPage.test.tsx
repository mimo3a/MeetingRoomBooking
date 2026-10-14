import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AdminPage } from '@/pages/AdminPage';
import { createFakeAdminApi } from '@/test/fakeAdminApi';
import { installFakeApi } from '@/test/fakeApi';

function renderAt(path: string) {
  installFakeApi({ other: createFakeAdminApi().handle });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="verwaltung/*" element={<AdminPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

function subNav() {
  return screen.getByRole('navigation', { name: 'Bereiche der Verwaltung' });
}

describe('AdminPage', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('zeigt auf /verwaltung Gebäude und Räume und markiert die Seite als aktuelle', async () => {
    renderAt('/verwaltung');

    expect(screen.getByRole('heading', { level: 1, name: 'Verwaltung' })).toBeInTheDocument();
    expect(
      await screen.findByRole('button', { name: /^MCI I, Universitätsstraße 15/ }),
    ).toBeInTheDocument();
    const nav = subNav();
    expect(within(nav).getByRole('link', { name: 'Gebäude & Räume' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(within(nav).getByRole('link', { name: 'Tags' })).not.toHaveAttribute('aria-current');
  });

  it('markiert auf /verwaltung/tags nur „Tags“ als aktuelle Seite', async () => {
    renderAt('/verwaltung/tags');

    expect(screen.getByRole('heading', { level: 1, name: 'Tags' })).toBeInTheDocument();
    const nav = subNav();
    expect(within(nav).getByRole('link', { name: 'Tags' })).toHaveAttribute('aria-current', 'page');
    expect(within(nav).getByRole('link', { name: 'Gebäude & Räume' })).not.toHaveAttribute(
      'aria-current',
    );
    expect(await screen.findByText('Flipchart')).toBeInTheDocument();
  });

  it('wechselt über die Unternavigation zwischen den Unterseiten', async () => {
    const user = userEvent.setup();
    renderAt('/verwaltung');

    await user.click(within(subNav()).getByRole('link', { name: 'Tags' }));
    expect(screen.getByRole('heading', { level: 1, name: 'Tags' })).toBeInTheDocument();

    await user.click(within(subNav()).getByRole('link', { name: 'Gebäude & Räume' }));
    expect(screen.getByRole('heading', { level: 1, name: 'Verwaltung' })).toBeInTheDocument();
  });

  it('zeigt unter einer unbekannten Adresse der Verwaltung „Seite nicht gefunden“', () => {
    renderAt('/verwaltung/gibt-es-nicht');

    expect(
      screen.getByRole('heading', { level: 1, name: 'Seite nicht gefunden' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('navigation', { name: 'Bereiche der Verwaltung' }),
    ).not.toBeInTheDocument();
  });
});
