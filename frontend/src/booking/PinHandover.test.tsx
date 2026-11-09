import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { toast } from 'sonner';
import { tokenStore } from '@/auth/tokenStore';
import { BookingSheet, type BookingDraft } from '@/booking/BookingSheet';
import { clearNetworkChoice, saveNetworkChoice } from '@/booking/network';
import { Toaster } from '@/components/ui/Toaster';
import { viennaTime } from '@/lib/zone';
import { createFakeBookingApi, installFakeApi, seedFakeBookings, users } from '@/test/fakeApi';
import { createFakeDoorApi, type FakeDoorApi } from '@/test/fakeDoorApi';

/** Mittwoch, 14. Oktober 2026 in Wien. */
const at = (hours: number, minutes = 0) => viennaTime(2026, 10, 14, hours, minutes);
const NOW = at(10, 42);
const HANDOVER = 'PIN 482913 für Raum I-1.04 an Tür-System übergeben (Simulation)';

let door: FakeDoorApi;

function renderSheet(draft: BookingDraft) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <BookingSheet draft={draft} onClose={vi.fn()} />
      </MemoryRouter>
      <Toaster />
    </QueryClientProvider>,
  );
}

function user() {
  return userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
}

/** Bucht mit dem vorausgefüllten Dialog und liefert die Bestätigung. */
async function book(draft: BookingDraft) {
  renderSheet(draft);
  const dialog = within(await screen.findByRole('dialog', { name: 'Raum buchen' }));
  // Seit INT-29 steht der Standort als Zeile mit „Standort ändern“ im Dialog
  await dialog.findByRole('button', { name: 'Standort ändern' });
  await user().click(dialog.getByRole('button', { name: 'Buchen' }));
  return within(await screen.findByRole('dialog', { name: 'Buchung bestätigt' }));
}

/** Die Toasts (Sonner); hinter dem offenen Dialog für Screenreader ausgeblendet. */
function toasts() {
  return within(screen.getByRole('region', { name: /^Hinweise/, hidden: true }));
}

describe('PIN-Übergabe nach dem Buchen (Simulation)', () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true, now: NOW });
    const store = createFakeBookingApi({ bookings: seedFakeBookings(NOW) });
    door = createFakeDoorApi(store);
    installFakeApi({ bookings: door.bookings });
    tokenStore.set(`token-${users.USER.id}`);
    // Im Netz von MCI I (Simulation): die Gehzeit reicht als Vorlauf
    saveNetworkChoice(1);
  });

  afterEach(() => {
    toast.dismiss();
    cleanup();
    vi.runOnlyPendingTimers();
    vi.useRealTimers();
    vi.unstubAllGlobals();
    tokenStore.clear();
    clearNetworkChoice();
  });

  it('meldet nach der Buchung eines Raums mit Türsystem den PIN und den Raum als Toast', async () => {
    const done = await book({
      roomId: 11,
      roomName: 'I-1.04 Meeting',
      buildingName: 'MCI I',
      start: at(11),
      end: at(12),
    });

    // Der echte PIN der Buchung, wie unter „Zugang“
    const caption = await done.findByText('PIN für die Tür, gilt ab 11:00');
    expect(caption.previousElementSibling).toHaveTextContent('482913');
    expect(await toasts().findByText(HANDOVER)).toBeInTheDocument();
    // Hinter dem Dialog hört ein Screenreader den Toast nicht: der Dialog sagt es selbst
    expect(done.getAllByRole('status').some((region) => region.textContent === HANDOVER)).toBe(
      true,
    );
    // Das Türsystem hat ihn bekommen (Ereignislog des Ersatzes)
    expect(door.events.map((event) => event.action)).toEqual(['PIN_PROVISIONED']);

    // Neu laden der Buchungen (Polling, Fokus) zeigt ihn nicht ein zweites Mal
    await vi.advanceTimersByTimeAsync(1_000);
    expect(toasts().getAllByText(HANDOVER)).toHaveLength(1);
  });

  it('meldet ohne Türsystem nichts (Schlüsselbox)', async () => {
    const done = await book({
      roomId: 41,
      roomName: 'IV-0.01 Altbau Salon',
      start: at(12),
      end: at(13),
    });

    await done.findByText('Code der Schlüsselbox, gilt während deiner Buchung');
    await waitFor(() => expect(door.events).toEqual([]));
    expect(screen.queryByText(/an Tür-System übergeben/)).not.toBeInTheDocument();
  });
});
