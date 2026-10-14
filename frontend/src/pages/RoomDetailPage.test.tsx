import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { RoomDetailPage } from '@/pages/RoomDetailPage';
import { installFakeApi } from '@/test/fakeApi';

// Bisher nur Kontextzeile und Timeline (INT-23); der Rest der Seite kommt mit INT-22.

function renderAt(path: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="raeume/:roomId" element={<RoomDetailPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('RoomDetailPage', () => {
  beforeEach(() => {
    // Mittwoch, 14. Oktober 2026, 10:42
    vi.useFakeTimers({ shouldAdvanceTime: true, now: new Date(2026, 9, 14, 10, 42) });
    installFakeApi();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('sagt in der Kontextzeile, welcher Raum zu sehen ist, und zeigt seine Woche', async () => {
    renderAt('/raeume/11');

    expect(await screen.findByText('I-1.04 Meeting, MCI I')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Raumdetails' })).toBeInTheDocument();
    expect(
      await screen.findByRole('grid', { name: 'Wochenplan I-1.04 Meeting, 12. bis 18. Oktober' }),
    ).toBeInTheDocument();
  });

  it('sagt es, wenn es den Raum nicht gibt, ohne Hinweis auf kommende Inhalte', async () => {
    renderAt('/raeume/999');

    expect(
      await screen.findByText('Vielleicht wurde er entfernt, oder du darfst ihn nicht buchen.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Diesen Raum gibt es nicht' })).toBeInTheDocument();
    expect(screen.queryByText(/stehen bald hier/)).not.toBeInTheDocument();
    expect(screen.queryByRole('grid')).not.toBeInTheDocument();
  });

  it('erkennt einen unvollständigen Link', () => {
    renderAt('/raeume/abc');

    expect(
      screen.getByText('Der Link ist unvollständig. Wähle den Raum in der Raumliste.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Zur Raumliste' })).toHaveAttribute('href', '/');
  });
});
