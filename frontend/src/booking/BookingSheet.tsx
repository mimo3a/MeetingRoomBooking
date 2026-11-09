import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useContext, useEffect, useId, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { bookRoom, refreshAfterBookingChange, type Booking, type NewBooking } from '@/api/bookings';
import { fetchRoom } from '@/api/rooms';
import { createSeries, type SeriesCreated, type SeriesRequest } from '@/api/series';
import { AuthContext } from '@/auth/useAuth';
import { BookingDone } from '@/booking/BookingDone';
import { BookingForm } from '@/booking/BookingForm';
import { bookButtonLabel, bookedAnnouncement, bookedOccurrences } from '@/booking/series';
import { SeriesDone } from '@/booking/SeriesDone';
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
  /**
   * Entstanden aus „Andere Möglichkeiten“ (INT-25): gewechselt in diesen Raum oder zurück in den
   * vorigen. Das Formular sagt es einmal an und setzt den Fokus.
   */
  arrival?: 'switched' | 'back';
  /** Der Raum, aus dem gewechselt wurde, zur Zeit des Wechsels: dorthin führt „Zurück zu …“. */
  instead?: BookingDraft;
  /**
   * Zeit, die der Server in diesem Raum mit 409 abgelehnt hat (zurück aus einem Wechsel): gilt im
   * Formular gleich als belegt, auch wenn die Belegung des Raums es noch nicht weiß.
   */
  taken?: { start: Date; end: Date };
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
 *
 * Wählt jemand unter „Andere Möglichkeiten“ einen anderen Raum (INT-25), wechselt der Dialog
 * dorthin: gleiche Zeit, neues Formular mit Belegung, Vorlauf und Gehzeit des neuen Raums, der
 * Fokus auf „Buchen“ und eine Ansage, welcher Raum es jetzt ist (die des Formulars, nur sie spricht,
 * Prüfung G7). Unter dem Raum steht, woher, mit „Zurück zu …“: das führt in den vorigen Raum zur
 * Zeit des Wechsels zurück (Prüfung G10).
 *
 * Serie (INT-94): Mitarbeitende und Admins (Rolle aus der Anmeldung; ohne bekannte Rolle nie)
 * können im Formular „Wiederholen“ wählen. Dann heißt die Hauptaktion „3 Termine buchen“, und nach
 * dem Anlegen zeigt derselbe Dialog „Serie gebucht“ (`SeriesDone`) mit den gebuchten und den
 * übersprungenen Terminen; die Live-Region sagt beides in einem Satz.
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
  // Ein anderer Raum aus „Andere Möglichkeiten“ (INT-25) gilt für den Entwurf, aus dem er gewählt
  // wurde; ein neuer Entwurf von außen beginnt wieder bei seinem Raum
  const [switched, setSwitched] = useState<{ from: BookingDraft; to: BookingDraft } | null>(null);
  const current = switched && switched.from === shown ? switched.to : shown;
  const [booked, setBooked] = useState<{ draft: BookingDraft; booking: Booking } | null>(null);
  // Serie (INT-94): nur Mitarbeitende und Admins; Studierende sehen „Wiederholen“ nicht
  const role = useContext(AuthContext)?.user?.role;
  const seriesAllowed = role === 'USER' || role === 'ADMIN';
  // Was das Formular zur Serie meldet, mit dem Entwurf, zu dem es gehört: ein neuer Entwurf beginnt
  // wieder bei „Buchen“, auch bevor sein Formular sich gemeldet hat
  const [seriesReport, setSeriesReport] = useState<{
    draft: BookingDraft | null;
    active: boolean;
    free: number | null;
  }>({ draft: null, active: false, free: null });
  const series =
    seriesReport.draft === current ? seriesReport : { active: false, free: null as number | null };
  const reportSeries = useCallback(
    (next: { active: boolean; free: number | null }) =>
      setSeriesReport({ ...next, draft: current }),
    [current],
  );
  const [seriesBooked, setSeriesBooked] = useState<{
    draft: BookingDraft;
    created: SeriesCreated;
    at: Date;
  } | null>(null);
  const [announcement, setAnnouncement] = useState('');
  // Entwurf, dessen Zeit oder MCI-Netz jemand geändert hat: „so früh wie möglich“ stimmt dann nicht
  // mehr
  const [edited, setEdited] = useState<BookingDraft | null>(null);
  // Sperre gegen Doppelklick und Enter während des Sendens: `isPending` kommt erst mit dem
  // nächsten Zeichnen an, ein zweiter Klick davor schickte eine zweite Buchung (Prüfung INT-27)
  const sending = useRef(false);

  const roomId = current?.roomId;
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
  const seriesMutation = useMutation({
    // Kein Nachsehen bei fehlender Antwort (anders als `bookRoom`): das Formular sagt, dass es offen ist
    mutationFn: ({ request }: { request: SeriesRequest; draft: BookingDraft }) =>
      createSeries(request),
    onSettled: () => {
      sending.current = false;
    },
    onSuccess: (created, { draft: from }) => {
      refreshAfterBookingChange(queryClient);
      const at = new Date();
      setSeriesBooked({ draft: from, created, at });
      setAnnouncement(
        bookedAnnouncement({
          booked: bookedOccurrences(created).length,
          skipped: created.skipped,
          roomName: created.series.roomName,
          rhythm: created.series.rhythm,
          start: new Date(created.series.start),
          end: new Date(created.series.end),
          now: at,
        }),
      );
    },
  });
  const pending = mutation.isPending || seriesMutation.isPending;
  // Neuer Entwurf, neues Formular: die Bestätigung gehört zu dem Entwurf, für den gebucht wurde
  const done = booked && current && booked.draft === current ? booked.booking : null;
  const seriesDone =
    seriesBooked && current && seriesBooked.draft === current ? seriesBooked : null;
  const finished = done !== null || seriesDone !== null;

  // Nach dem Buchen verschwindet „Buchen“: der Fokus geht auf „Fertig“ an derselben Stelle
  useEffect(() => {
    if (finished) doneRef.current?.focus();
  }, [finished]);

  /** In einen anderen Raum aus „Andere Möglichkeiten“; den Fokus setzt das neue Formular. */
  function switchRoom(next: BookingDraft, taken: { start: Date; end: Date } | null) {
    if (!shown || !current) return;
    // Der Raum von eben zur Zeit des Wechsels, mit der Zeit, die der Server dort ablehnte: dorthin
    // führt „Zurück zu …“ (auch über mehrere Wechsel)
    const previous: BookingDraft = {
      ...current,
      start: next.start,
      end: next.end,
      spontaneous: false,
      arrival: undefined,
      taken: taken ?? undefined,
    };
    setSwitched({ from: shown, to: { ...next, arrival: 'switched', instead: previous } });
  }

  /** Zurück in den Raum, aus dem gewechselt wurde, zur Zeit des Wechsels. */
  function switchBack() {
    if (!shown || !current?.instead) return;
    setSwitched({ from: shown, to: { ...current.instead, arrival: 'back' } });
  }

  function close() {
    if (!pending) onClose();
  }

  return (
    <Sheet
      open={draft !== null}
      onOpenChange={(open) => {
        if (!open) close();
      }}
      title={done ? 'Buchung bestätigt' : seriesDone ? 'Serie gebucht' : 'Raum buchen'}
      description={
        !finished && current?.spontaneous && edited !== current
          ? 'Spontan, so früh wie möglich. Prüf die Zeit und bestätige mit „Buchen“.'
          : undefined
      }
      className="md:max-w-lg!"
      footer={
        finished ? (
          <>
            {/* Bricht bei großer Schrift um, statt über den Rand zu ragen (INT-46) */}
            <Button variant="secondary" asChild wrap>
              <Link to={seriesDone ? '/buchungen?ansicht=kommend' : '/buchungen'} onClick={onClose}>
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
              loadingLabel={series.active ? 'Termine werden gebucht' : 'Wird gebucht'}
              // „3 Termine buchen“ ist länger als „Buchen“: bei 320 px und 200 % Schrift bricht es
              // um, statt über den Rand zu ragen (Schaltflächen sind sonst einzeilig)
              className={
                series.active ? 'h-auto! min-h-11 py-2 text-center whitespace-normal!' : undefined
              }
            >
              {series.active ? bookButtonLabel(series.free) : 'Buchen'}
            </Button>
          </>
        )
      }
    >
      {done && <BookingDone booking={done} room={room.data} />}
      {seriesDone && <SeriesDone created={seriesDone.created} now={seriesDone.at} />}
      {/* Neue Auswahl, neues Formular: die Felder beginnen wieder bei der Vorauswahl */}
      {!finished && current && (
        <BookingForm
          key={`${current.roomId}-${current.start.getTime()}-${current.end.getTime()}`}
          draft={current}
          formId={formId}
          pending={pending}
          submitRef={submitRef}
          onSubmit={(request, onError) => {
            if (sending.current) return;
            sending.current = true;
            mutation.mutate({ request, draft: current }, { onError });
          }}
          onEdit={() => setEdited(current)}
          onSwitchRoom={switchRoom}
          onBack={switchBack}
          onLeave={onClose}
          seriesAllowed={seriesAllowed}
          onSeriesChange={reportSeries}
          onSubmitSeries={(request, onError) => {
            if (sending.current) return;
            sending.current = true;
            seriesMutation.mutate({ request, draft: current }, { onError });
          }}
        />
      )}
      {/* Nach dem Buchen steht der Fokus auf „Fertig“; was gebucht ist, sagt diese Region. Den
        Wechsel des Raums sagt das Formular selbst an, in einem Satz mit seiner Vorschau */}
      <p role="status" className="sr-only">
        {finished ? announcement : ''}
      </p>
    </Sheet>
  );
}
