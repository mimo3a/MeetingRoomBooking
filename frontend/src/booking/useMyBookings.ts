import { useQuery } from '@tanstack/react-query';
import { bookingKeys, fetchMyBookings } from '@/api/bookings';
import { addDays } from '@/lib/zone';

/** So oft wie Raumliste, Raumseite und Belegung (CLAUDE.md: Polling 10–30 s). */
const POLL_INTERVAL_MS = 15_000;

/**
 * Vergangene Buchungen reichen so weit zurück (ab Mitternacht in Wien). Ältere braucht niemand zum
 * Handeln; die Liste bleibt kurz, und die künftigen begrenzt ohnehin `booking.max-advance-days`.
 */
export const PAST_DAYS = 30;

/**
 * Eigene Buchungen (`GET /bookings/me`) für „Meine Buchungen“ und den Check-in-Hinweis auf der
 * Startseite. Beide nehmen denselben Zeitraum und damit denselben Schlüssel: eine Abfrage, ein
 * Polling, und ein Check-in auf der einen Seite steht sofort auf der anderen.
 */
export function useMyBookings(now: Date) {
  // Mitternacht vor 30 Tagen: am selben Tag derselbe Schlüssel, also eine Abfrage
  const from = addDays(now, -PAST_DAYS);
  return useQuery({
    queryKey: bookingKeys.mine({ from }),
    queryFn: () => fetchMyBookings({ from }),
    refetchInterval: POLL_INTERVAL_MS,
    refetchOnWindowFocus: 'always',
    // Um Mitternacht wechselt `from` und damit der Schlüssel: Die Liste bleibt stehen, bis der
    // neue Stand da ist, statt kurz als Platzhalter zu blinken
    placeholderData: (previous) => previous,
  });
}
