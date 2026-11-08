import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useId, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { bookRoom, refreshAfterBookingChange, type Booking, type NewBooking } from '@/api/bookings';
import { fetchRoom } from '@/api/rooms';
import { BookingDone } from '@/booking/BookingDone';
import { BookingForm } from '@/booking/BookingForm';
import { Button } from '@/components/ui/Button';
import { Sheet } from '@/components/ui/Sheet';
import { dateFormat } from '@/lib/time';
import { timeRange } from '@/timeline/labels';

/** Womit der Buchungsdialog öffnet: der Raum und eine vorgeschlagene Zeit. */
export interface BookingDraft {
  roomId: number;
  roomName: string;
  /** Gebäude, wenn die Seite es kennt; sonst kommt es mit dem Raum. */
  buildingName?: string;
  start: Date;
  end: Date;
  /** Aus „Jetzt buchen“: der Dialog sagt dazu, dass er so früh wie möglich bucht. */
  spontaneous?: boolean;
}

/**
 * Buchungsdialog „Raum buchen“ (INT-27): Raum → Zeit → Bestätigen in einem Dialog. Geöffnet aus
 * der Timeline (gewählte Zeit), von „Jetzt buchen“ auf der Raumseite und von „Buchen“ in der
 * Raumliste; offen, solange `draft` gesetzt ist.
 *
 * Ein `Sheet`, also ein Radix-Dialog mit Fokusfalle, Escape und Rückgabe des Fokus: am Handy von
 * unten, ab 768 px mittig (Regel in docs/design/README.md: Aufgaben mit Formular sind Sheets).
 * Nach dem Buchen zeigt derselbe Dialog die Bestätigung mit Zutritt und Check-in-Frist; kein
 * Toast, denn die Bestätigung steht schon vor einem. Solange gesendet wird, schließt er nicht,
 * sonst wäre unklar, ob die Buchung gilt.
 */
export function BookingSheet({
  draft,
  onClose,
}: {
  draft: BookingDraft | null;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const formId = useId();
  const submitRef = useRef<HTMLButtonElement>(null);
  const doneRef = useRef<HTMLButtonElement>(null);
  // Der zuletzt gezeigte Entwurf bleibt beim Hinausgleiten stehen, damit der Inhalt nicht vorher
  // verschwindet (abgeleiteter Zustand aus den Props, ohne Effekt)
  const [shown, setShown] = useState<BookingDraft | null>(draft);
  if (draft && draft !== shown) setShown(draft);
  const [booked, setBooked] = useState<{ draft: BookingDraft; booking: Booking } | null>(null);
  const [announcement, setAnnouncement] = useState('');
  // Entwurf, dessen Zeit oder MCI-Netz jemand geändert hat: „so früh wie möglich“ stimmt dann nicht
  // mehr
  const [edited, setEdited] = useState<BookingDraft | null>(null);
  // Sperre gegen Doppelklick und Enter während des Sendens: `isPending` kommt erst mit dem
  // nächsten Zeichnen an, ein zweiter Klick davor schickte eine zweite Buchung (Prüfung INT-27)
  const sending = useRef(false);

  const roomId = shown?.roomId;
  const room = useQuery({
    queryKey: ['room', roomId],
    queryFn: () => fetchRoom(roomId!),
    enabled: roomId !== undefined,
  });
  const mutation = useMutation({
    // Geht die Antwort verloren, sieht `bookRoom` nach, ob die Buchung trotzdem gilt
    mutationFn: ({ request }: { request: NewBooking; draft: BookingDraft }) => bookRoom(request),
    onSettled: () => {
      sending.current = false;
    },
    onSuccess: (booking, { draft: from }) => {
      refreshAfterBookingChange(queryClient);
      setBooked({ draft: from, booking });
      setAnnouncement(
        `Buchung bestätigt: ${booking.roomName}, ${dateFormat.format(new Date(booking.start))}, ${timeRange(new Date(booking.start), new Date(booking.end))}.`,
      );
    },
  });
  const pending = mutation.isPending;
  // Neuer Entwurf, neues Formular: die Bestätigung gehört zu dem Entwurf, für den gebucht wurde
  const done = booked && shown && booked.draft === shown ? booked.booking : null;

  // Nach dem Buchen verschwindet „Buchen“: der Fokus geht auf „Fertig“ an derselben Stelle
  useEffect(() => {
    if (done) doneRef.current?.focus();
  }, [done]);

  function close() {
    if (!pending) onClose();
  }

  return (
    <Sheet
      open={draft !== null}
      onOpenChange={(open) => {
        if (!open) close();
      }}
      title={done ? 'Buchung bestätigt' : 'Raum buchen'}
      description={
        !done && shown?.spontaneous && edited !== shown
          ? 'Spontan, so früh wie möglich. Prüf die Zeit und bestätige mit „Buchen“.'
          : undefined
      }
      className="md:max-w-lg!"
      footer={
        done ? (
          <>
            {/* Bricht bei großer Schrift um, statt über den Rand zu ragen (INT-46) */}
            <Button variant="secondary" asChild wrap>
              <Link to="/buchungen" onClick={onClose}>
                Zu meinen Buchungen
              </Link>
            </Button>
            <Button ref={doneRef} onClick={onClose}>
              Fertig
            </Button>
          </>
        ) : (
          <>
            <Button variant="secondary" disabled={pending} onClick={close}>
              Abbrechen
            </Button>
            <Button
              ref={submitRef}
              type="submit"
              form={formId}
              loading={pending}
              loadingLabel="Wird gebucht"
            >
              Buchen
            </Button>
          </>
        )
      }
    >
      {done && <BookingDone booking={done} room={room.data} />}
      {/* Neue Auswahl, neues Formular: die Felder beginnen wieder bei der Vorauswahl */}
      {!done && shown && (
        <BookingForm
          key={`${shown.roomId}-${shown.start.getTime()}-${shown.end.getTime()}`}
          draft={shown}
          formId={formId}
          pending={pending}
          submitRef={submitRef}
          onSubmit={(request, onError) => {
            if (sending.current) return;
            sending.current = true;
            mutation.mutate({ request, draft: shown }, { onError });
          }}
          onEdit={() => setEdited(shown)}
          onLeave={onClose}
        />
      )}
      {/* Nach dem Buchen steht der Fokus auf „Fertig“; was gebucht ist, sagt diese Region */}
      <p role="status" className="sr-only">
        {done ? announcement : ''}
      </p>
    </Sheet>
  );
}
