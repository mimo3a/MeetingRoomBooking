import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import {
  bookingConflictCode,
  checkInBooking,
  isCheckinExpired,
  refreshAfterBookingChange,
  type MyBooking,
} from '@/api/bookings';
import { ApiError } from '@/api/client';
import { bookingActionId, patchCachedBooking } from '@/booking/useBookingActions';
import { loadErrorText } from '@/lib/loadError';
import { timeFormat } from '@/lib/time';

/** Was nach dem Check-in zu tun ist, je Zugangsart (CLAUDE.md, „Zugangsarten pro Raum“). */
function checkedInText(booking: MyBooking): string {
  const until = `bis ${timeFormat.format(new Date(booking.end))}`;
  if (booking.access.type === 'KEYBOX') {
    return `${booking.roomName} gehört dir ${until}. Den Schlüssel holst du aus der Box.`;
  }
  return `${booking.roomName} gehört dir ${until}.`;
}

/**
 * Einchecken über die App (`POST /bookings/{id}/checkin`), ohne Rückfrage: Der Check-in nimmt
 * niemandem etwas weg und lässt sich mit „Auschecken“ beenden. Nach Erfolg trägt er den Status
 * sofort in die Listen ein, lädt alle Buchungsansichten neu und setzt den Fokus auf „Auschecken“,
 * das an die Stelle von „Einchecken“ tritt; gibt es das dort nicht (Hinweis auf der Startseite, der
 * nach dem Check-in verschwindet), auf `fallbackFocus`. Eine abgelaufene Frist (410) meldet er mit
 * dem Weg zum Neubuchen; Fehler ohne Antwort lassen die Schaltfläche stehen, damit man es noch
 * einmal versucht.
 */
export function useCheckIn({ fallbackFocus }: { fallbackFocus?: () => HTMLElement | null } = {}) {
  const client = useQueryClient();
  const navigate = useNavigate();

  const mutation = useMutation({
    mutationFn: (booking: MyBooking) => checkInBooking(booking.id),
    onSuccess: (result, booking) => {
      patchCachedBooking(client, booking.id, {
        status: 'CHECKED_IN',
        checkedInAt: result.checkedInAt ?? new Date().toISOString(),
      });
      toast.success('Eingecheckt', { description: checkedInText(booking) });
      refreshAfterBookingChange(client);
      // Nach dem Rendern steht „Auschecken“ dort, wo „Einchecken“ war
      requestAnimationFrame(() =>
        (
          document.getElementById(bookingActionId(booking.id, 'checkout')) ?? fallbackFocus?.()
        )?.focus(),
      );
    },
    onError: (failure, booking) => {
      if (isCheckinExpired(failure)) {
        toast.error('Check-in-Frist abgelaufen', {
          description: `${booking.roomName} wurde freigegeben. Ist er noch frei, kannst du ihn neu buchen.`,
          action: { label: 'Neu buchen', onClick: () => navigate(`/raeume/${booking.roomId}`) },
        });
      } else if (bookingConflictCode(failure) === 'CHECKIN_NOT_OPEN') {
        toast.error('Noch zu früh', {
          description: `Einchecken geht ab ${timeFormat.format(new Date(booking.start))}.`,
        });
      } else if (failure instanceof ApiError && failure.status === 409) {
        toast.error('Einchecken geht nicht mehr', {
          description:
            'Die Buchung ist schon eingecheckt, storniert oder beendet. Die Liste ist jetzt wieder aktuell.',
        });
      } else if (failure instanceof ApiError && failure.status === 404) {
        toast.error('Buchung nicht gefunden', {
          description: 'Diese Buchung gibt es nicht mehr. Die Liste ist jetzt wieder aktuell.',
        });
      } else {
        toast.error('Einchecken hat nicht geklappt', { description: loadErrorText(failure) });
        return;
      }
      refreshAfterBookingChange(client);
    },
  });

  return {
    checkIn: (booking: MyBooking) => {
      if (!mutation.isPending) mutation.mutate(booking);
    },
    /** ID der Buchung, deren Check-in gerade läuft. */
    pendingId: mutation.isPending ? mutation.variables?.id : undefined,
  };
}
