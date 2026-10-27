import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { toast } from 'sonner';
import { tokenStore } from '@/auth/tokenStore';
import { CheckinBanner } from '@/booking/CheckinBanner';
import { Toaster } from '@/components/ui/Toaster';
import { viennaTime } from '@/lib/zone';
import { createFakeBookingApi, fakeBooking, installFakeApi, users } from '@/test/fakeApi';

/** Mittwoch, 14. Oktober 2026, 10:42 in Wien. */
const NOW = viennaTime(2026, 10, 14, 10, 42);
const at = (hour: number, minute = 0) => viennaTime(2026, 10, 14, hour, minute);
const LENA = users.USER.id;

function renderBanner(...bookings: Parameters<typeof fakeBooking>[0][]) {
  const store = createFakeBookingApi({ bookings: bookings.map((entry) => fakeBooking(entry)) });
  const fetchMock = installFakeApi({ bookings: store.handle });
  tokenStore.set(`token-${LENA}`);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <CheckinBanner now={NOW} fallbackFocus={() => null} />
      </MemoryRouter>
      <Toaster />
    </QueryClientProvider>,
  );
  return { store, fetchMock };
}

describe('CheckinBanner (Startseite)', () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true, now: NOW });
  });

  afterEach(() => {
    toast.dismiss();
    cleanup();
    vi.runOnlyPendingTimers();
    vi.useRealTimers();
    vi.unstubAllGlobals();
    tokenStore.clear();
  });

  it('zeigt eine eigene Buchung im offenen Fenster mit Countdown und checkt ein', async () => {
    const ui = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const { store } = renderBanner(
      { id: 1, roomId: 41, userId: LENA, start: at(10, 40), end: at(11, 40) },
      // beginnt erst: kein Hinweis
      { id: 2, roomId: 11, userId: LENA, start: at(11, 0), end: at(12, 0) },
    );

    const region = await screen.findByRole('region', { name: 'Check-in für IV-0.01 Altbau Salon' });
    expect(region).toHaveTextContent('Heute 10:40 bis 11:40');
    expect(region).toHaveTextContent('3:00bis zur Freigabe');
    expect(within(region).getByRole('link', { name: 'Meine Buchungen' })).toHaveAttribute(
      'href',
      '/buchungen',
    );
    expect(screen.getAllByRole('region', { name: /^Check-in für/ })).toHaveLength(1);

    await ui.click(
      within(region).getByRole('button', { name: 'In IV-0.01 Altbau Salon einchecken' }),
    );

    expect(
      await screen.findByText(
        'IV-0.01 Altbau Salon gehört dir bis 11:40. Den Schlüssel holst du aus der Box.',
      ),
    ).toBeInTheDocument();
    expect(store.bookings[0]).toMatchObject({ status: 'CHECKED_IN' });
    // eingecheckt: der Hinweis verschwindet
    expect(region).not.toBeInTheDocument();
  });

  it('rendert ohne Buchung im Fenster nichts', async () => {
    const { fetchMock } = renderBanner({
      id: 1,
      roomId: 41,
      userId: LENA,
      start: at(11, 0),
      end: at(12, 0),
    });

    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalled());
    expect(screen.queryByRole('region', { name: /^Check-in für/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /einchecken/i })).not.toBeInTheDocument();
  });
});
