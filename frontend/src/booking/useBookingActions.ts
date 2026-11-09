import { useMutation, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { toast } from 'sonner';
import {
  bookingKeys,
  cancelBooking,
  checkoutBooking,
  refreshAfterBookingChange,
  type AdminBookingPage,
  type Booking,
  type BookingStatus,
  type MyBooking,
} from '@/api/bookings';
import { ApiError } from '@/api/client';
import { cancelSeries, type SeriesCancelResult } from '@/api/series';
import type {
  BookingActionDialogProps,
  BookingAction,
  BookingRequest,
  ActionBooking,
  CancelScope,
} from '@/booking/BookingActionDialog';
import { bookingSummary, cancelConflictText, checkoutConflictText } from '@/booking/bookingState';
import { seriesDay } from '@/booking/series';
import { loadErrorText } from '@/lib/loadError';

/** ID der Schaltfläche, die den Dialog für diese Buchung öffnet; dorthin kehrt der Fokus zurück. */
export function bookingActionId(bookingId: number, action: BookingAction | 'checkin'): string {
  return `booking-${bookingId}-${action}`;
}

/**
 * Trägt das Ergebnis sofort in alle geladenen Listen ein (eigene und Admin-Listen), damit die
 * Buchung gleich im richtigen Reiter steht und die Schaltfläche verschwindet; das Neuladen danach
 * holt den Stand des Servers.
 */
export function patchCachedBooking(
  client: QueryClient,
  id: number,
  patch: { status: BookingStatus; end?: string; checkedInAt?: string },
) {
  client.setQueriesData<MyBooking[]>({ queryKey: bookingKeys.all }, (list) =>
    Array.isArray(list)
      ? list.map((booking) => (booking.id === id ? { ...booking, ...patch } : booking))
      : list,
  );
  client.setQueriesData<AdminBookingPage>({ queryKey: bookingKeys.adminAll }, (page) =>
    page && Array.isArray(page.content)
      ? {
          ...page,
          content: page.content.map((booking) =>
            booking.id === id ? { ...booking, ...patch } : booking,
          ),
        }
      : page,
  );
}

/** Fehler, nach denen ein neuer Versuch nichts ändert: Dialog zu, Grund als Toast, Liste neu. */
function finalFailure(
  action: BookingAction,
  error: unknown,
  booking: ActionBooking,
): { title: string; description: string } | null {
  if (!(error instanceof ApiError)) return null;
  const now = new Date();
  const verb = action === 'cancel' ? 'Stornieren' : 'Auschecken';
  // 409 `INVALID_STATUS` (Status passt nicht mehr); ein anderer Code kommt hier nicht vor
  if (error.status === 409) {
    return {
      title: `${verb} geht nicht mehr`,
      description:
        action === 'cancel' ? cancelConflictText(booking, now) : checkoutConflictText(booking, now),
    };
  }
  if (error.status === 404) {
    return {
      title: 'Buchung nicht gefunden',
      description: 'Diese Buchung gibt es nicht mehr. Die Liste ist jetzt wieder aktuell.',
    };
  }
  if (error.status === 403) {
    return {
      title: `${verb} nicht erlaubt`,
      description:
        action === 'cancel'
          ? 'Du kannst nur deine eigenen Buchungen stornieren.'
          : 'Auschecken kann nur, wer gebucht hat.',
    };
  }
  return null;
}

/**
 * Stornieren und Auschecken mit Rückfrage, für „Meine Buchungen“ und die Admin-Liste. `ask` öffnet
 * den Dialog, `dialog` sind seine Eigenschaften. Nach Erfolg: Toast mit Raum und Zeit (die Buchung
 * wechselt den Reiter bzw. verliert ihre Schaltfläche, man sieht es also nicht mehr vor sich), alle
 * Buchungsansichten neu laden (Raumsuche, Raumseiten, Timelines, Türanzeigen, Listen). Der Fokus
 * geht zurück auf die Schaltfläche, die den Dialog geöffnet hat; gibt es sie nicht mehr, an
 * `fallbackFocus` (Reiter bzw. Überschrift der Liste).
 *
 * Termin einer Serie (INT-94): „Nur diesen Termin“ storniert wie jede Buchung, „Diesen und alle
 * folgenden“ über `DELETE /booking-series/{id}?from=` mit dem Beginn des Termins; jede stornierte
 * ID steht danach sofort als storniert in den Listen.
 */
export function useBookingActions({
  now,
  fallbackFocus,
}: {
  now: Date;
  fallbackFocus: () => HTMLElement | null;
}): {
  ask: (action: BookingAction, booking: ActionBooking) => void;
  dialog: BookingActionDialogProps;
} {
  const client = useQueryClient();
  const [open, setOpen] = useState(false);
  const [request, setRequest] = useState<BookingRequest | null>(null);
  const [error, setError] = useState<string>();
  const [scope, setScope] = useState<CancelScope>('one');
  // Ob der Fokus nach dem Schließen auf die Schaltfläche zurück soll (abgebrochen) oder nicht
  // (erledigt: die Schaltfläche verschwindet, auch wenn das Neuladen noch läuft)
  const done = useRef(false);

  const mutation = useMutation({
    mutationFn: ({
      action,
      booking,
      scope: chosen,
    }: BookingRequest & { scope: CancelScope }): Promise<Booking | SeriesCancelResult | void> =>
      action === 'checkout'
        ? checkoutBooking(booking.id)
        : chosen === 'following' && booking.following
          ? cancelSeries(booking.following.seriesId, new Date(booking.start))
          : cancelBooking(booking.id),
    onSuccess: (result, { action, booking, scope: chosen }) => {
      done.current = true;
      if (action === 'cancel' && result && 'cancelledBookingIds' in result) {
        // Die Termine ab diesem (INT-94); nichts mehr zu tun ist kein Fehler
        const ids = result.cancelledBookingIds;
        for (const id of ids) patchCachedBooking(client, id, { status: 'CANCELLED' });
        if (ids.length === 0) {
          toast('Nichts mehr zu stornieren', {
            description: 'Die Termine sind schon storniert, beendet oder freigegeben.',
          });
        } else {
          toast.success(ids.length === 1 ? 'Termin storniert' : `${ids.length} Termine storniert`, {
            description: `${booking.roomName} ab ${seriesDay(new Date(booking.start), new Date())}`,
          });
        }
      } else if (action === 'cancel') {
        patchCachedBooking(client, booking.id, { status: 'CANCELLED' });
        toast.success(
          booking.following && chosen === 'one' ? 'Termin storniert' : 'Buchung storniert',
          { description: bookingSummary(booking, new Date()) },
        );
      } else {
        patchCachedBooking(client, booking.id, {
          status: 'COMPLETED',
          end: result && 'end' in result ? result.end : new Date().toISOString(),
        });
        toast.success('Ausgecheckt', {
          description:
            booking.accessType === 'KEYBOX'
              ? `${booking.roomName} ist wieder frei. Leg den Schlüssel zurück in die Box.`
              : `${booking.roomName} ist wieder frei.`,
        });
      }
      refreshAfterBookingChange(client);
      setOpen(false);
    },
    onError: (failure, { action, booking }) => {
      const final = finalFailure(action, failure, booking);
      if (!final) {
        setError(
          `${action === 'cancel' ? 'Stornieren' : 'Auschecken'} hat nicht geklappt. ${loadErrorText(failure)}`,
        );
        return;
      }
      done.current = true;
      toast.error(final.title, { description: final.description });
      refreshAfterBookingChange(client);
      setOpen(false);
    },
  });

  function ask(action: BookingAction, booking: ActionBooking) {
    done.current = false;
    mutation.reset();
    setError(undefined);
    setScope('one');
    setRequest({ action, booking });
    setOpen(true);
  }

  // Läuft die Anfrage schon, schließen weder „Behalten“ noch Escape: sie ginge trotzdem durch
  function onOpenChange(next: boolean) {
    if (!next && mutation.isPending) return;
    setOpen(next);
  }

  function onCloseAutoFocus(event: Event) {
    event.preventDefault();
    const trigger =
      !done.current && request
        ? document.getElementById(bookingActionId(request.booking.id, request.action))
        : null;
    (trigger ?? fallbackFocus())?.focus();
  }

  return {
    ask,
    dialog: {
      open,
      onOpenChange,
      request,
      pending: mutation.isPending,
      error,
      onConfirm: () => {
        if (request && !mutation.isPending) mutation.mutate({ ...request, scope });
      },
      onCloseAutoFocus,
      now,
      scope,
      onScopeChange: setScope,
    },
  };
}
