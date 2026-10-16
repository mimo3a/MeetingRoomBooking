import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { installFakeApi } from '@/test/fakeApi';
import { RoomSchedule } from '@/timeline/RoomSchedule';
import { viennaTime } from '@/lib/zone';

function renderSchedule(roomId = 11) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <RoomSchedule roomId={roomId} />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

function rowHeaders() {
  return screen.getAllByRole('rowheader').map((header) => header.getAttribute('aria-label'));
}

describe('RoomSchedule', () => {
  let fetchMock: ReturnType<typeof installFakeApi>;

  beforeEach(() => {
    // Mittwoch, 14. Oktober 2026, 10:42
    vi.useFakeTimers({ shouldAdvanceTime: true, now: viennaTime(2026, 10, 14, 10, 42) });
    fetchMock = installFakeApi();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  function lastRequest() {
    return fetchMock.mock.calls.map(([url]) => String(url)).at(-1);
  }

  it('zeigt die Woche des Raums von Montag bis Sonntag, eine Zeile je Tag', async () => {
    renderSchedule();

    expect(
      await screen.findByRole('grid', {
        name: 'Wochenplan I-1.04 Meeting, 12. bis 18. Oktober',
      }),
    ).toBeInTheDocument();
    expect(lastRequest()).toContain('/rooms/11/timeline?date=2026-10-12&days=7');
    expect(rowHeaders()).toEqual([
      'Montag, 12. Oktober, vorbei',
      'Dienstag, 13. Oktober, vorbei',
      'Mittwoch, 14. Oktober, heute',
      'Donnerstag, 15. Oktober',
      'Freitag, 16. Oktober',
      'Samstag, 17. Oktober',
      'Sonntag, 18. Oktober, geschlossen',
    ]);
    // Samstag öffnet erst um 08:00
    const saturday = screen
      .getByRole('rowheader', { name: 'Samstag, 17. Oktober' })
      .closest<HTMLElement>('[role="row"]')!;
    expect(
      within(saturday).getByRole('gridcell', { name: '07:45 bis 08:00, geschlossen' }),
    ).toBeInTheDocument();
    // Schon bei heute: „Heute“ ist aus, bleibt aber fokussierbar
    expect(screen.getByRole('button', { name: 'Heute' })).toHaveAttribute('aria-disabled', 'true');
  });

  it('blättert wochen- und tageweise und kommt mit „Heute“ zurück', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    renderSchedule();
    await screen.findByRole('grid');

    await user.click(screen.getByRole('button', { name: 'Nächste Woche' }));
    expect(
      await screen.findByRole('grid', {
        name: 'Wochenplan I-1.04 Meeting, 19. bis 25. Oktober',
      }),
    ).toBeInTheDocument();
    expect(lastRequest()).toContain('date=2026-10-19&days=7');

    const today = screen.getByRole('button', { name: 'Heute' });
    expect(today).not.toHaveAttribute('aria-disabled');
    await user.click(today);
    // Der Fokus bleibt auf „Heute“, auch wenn die Schaltfläche danach aus ist
    expect(today).toHaveFocus();
    expect(today).toHaveAttribute('aria-disabled', 'true');
    expect(lastRequest()).toContain('date=2026-10-12&days=7');
    await user.click(
      within(screen.getByRole('group', { name: 'Zeitraum' })).getByRole('button', { name: 'Tag' }),
    );
    expect(
      await screen.findByRole('grid', {
        name: 'Tagesplan I-1.04 Meeting, Mittwoch, 14. Oktober',
      }),
    ).toBeInTheDocument();
    expect(lastRequest()).toContain('date=2026-10-14&days=1');
    expect(rowHeaders()).toEqual(['Mittwoch, 14. Oktober, heute']);

    await user.click(screen.getByRole('button', { name: 'Voriger Tag' }));
    expect(
      await screen.findByRole('grid', {
        name: 'Tagesplan I-1.04 Meeting, Dienstag, 13. Oktober',
      }),
    ).toBeInTheDocument();
  });

  it('behält die Liste beim Blättern', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    renderSchedule();
    await screen.findByRole('grid');

    await user.click(screen.getByRole('button', { name: 'Liste' }));
    await user.click(screen.getByRole('button', { name: 'Nächste Woche' }));
    expect(await screen.findByRole('list', { name: 'Montag, 19. Oktober' })).toBeInTheDocument();
    expect(screen.queryByRole('grid')).not.toBeInTheDocument();
  });

  it('öffnet aus der Liste den Buchungsdialog für den Tag', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    renderSchedule();
    await screen.findByRole('grid');

    await user.click(screen.getByRole('button', { name: 'Liste' }));
    await user.click(
      screen.getByRole('button', { name: 'Buchen ab 14:00, Donnerstag, 15. Oktober' }),
    );

    const dialog = within(await screen.findByRole('dialog', { name: 'Raum buchen' }));
    expect(dialog.getByText('I-1.04 Meeting')).toBeInTheDocument();
    expect(dialog.getByText('Donnerstag, 15. Oktober')).toBeInTheDocument();
    expect(dialog.getByLabelText('Von')).toHaveValue('14:00');
    expect(dialog.getByLabelText('Bis')).toHaveValue('15:00');
  });

  it('sagt es, wenn es den Raum nicht gibt', async () => {
    renderSchedule(999);

    expect(
      await screen.findByRole('heading', { name: 'Diesen Raum gibt es nicht' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Zur Raumliste' })).toHaveAttribute('href', '/');
  });
});
