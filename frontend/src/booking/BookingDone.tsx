import { useQuery } from '@tanstack/react-query';
import { useId } from 'react';
import { bookingKeys, fetchMyBookings, type Booking, type BookingAccess } from '@/api/bookings';
import type { RoomDetails } from '@/api/rooms';
import { usePinHandoverNotice } from '@/booking/pinHandover';
import { Skeleton } from '@/components/ui/Skeleton';
import { PushOffer } from '@/notifications/PushSettings';
import { dateFormat, timeFormat } from '@/lib/time';
import { splitRoomName, timeRange } from '@/timeline/labels';
import { AddToCalendarButton } from '@/booking/AddToCalendarButton';
import { addToCalendarLabel } from '@/booking/calendarExport';
import { useMinuteClock } from '@/lib/useMinuteClock';

/** Ziffern eines Codes einzeln, groß in der Schildstimme (Zeichenfläche „Meine Buchungen“). */
function CodeDigits({ code }: { code: string }) {
  return (
    <p className="schild flex flex-wrap gap-4 text-5xl">
      {[...code].map((digit, index) => (
        <span key={index}>{digit}</span>
      ))}
    </p>
  );
}

/**
 * Zutritt je Zugangsart (CLAUDE.md, „Zugangsarten pro Raum“): Tür-PIN (DIGITAL), Boxcode und
 * Abholhinweis (KEYBOX) oder offen (OPEN). Den Code liefert nur `GET /bookings/me` bzw.
 * `GET /bookings/{id}`; den Tür-PIN bekommt seit INT-35 jede neue Buchung in einem DIGITAL-Raum.
 * Fehlt er trotzdem (Buchung von vorher), verweist der Text auf „Meine Buchungen“.
 */
function AccessInfo({
  access,
  loading,
  start,
}: {
  access: BookingAccess | null;
  loading: boolean;
  start: Date;
}) {
  if (!access) {
    return loading ? (
      <Skeleton className="h-10 w-40" />
    ) : (
      <p>Den Zugang siehst du unter „Meine Buchungen“.</p>
    );
  }
  if (access.type === 'OPEN') return <p>Der Raum ist offen zugänglich.</p>;
  if (access.type === 'KEYBOX') {
    return (
      <div className="flex flex-col gap-2">
        {access.code ? (
          <div>
            <CodeDigits code={access.code} />
            <p className="tnum mt-2 text-meta text-ink-2">
              Code der Schlüsselbox, gilt während deiner Buchung
            </p>
          </div>
        ) : loading ? (
          <Skeleton className="h-10 w-40" />
        ) : (
          <p>
            Den Code der Schlüsselbox hat die Verwaltung für diesen Raum noch nicht hinterlegt. Frag
            dort nach.
          </p>
        )}
        {access.keyPickupInfo && <p>{access.keyPickupInfo}</p>}
      </div>
    );
  }
  // DIGITAL
  if (access.code) {
    return (
      <div>
        <CodeDigits code={access.code} />
        <p className="tnum mt-2 text-meta text-ink-2">
          PIN für die Tür, gilt ab {timeFormat.format(start)}
        </p>
      </div>
    );
  }
  return loading ? (
    <Skeleton className="h-10 w-40" />
  ) : (
    <p>Die Tür öffnet ein Türsystem mit PIN. Den PIN siehst du unter „Meine Buchungen“.</p>
  );
}

/**
 * Bestätigung nach dem Buchen: Raum, Tag und Zeit, Zutritt je Zugangsart und die Check-in-Frist.
 * `POST /bookings` liefert keinen Zutritt (Frage an Josef, TASKS.md INT-24); der kommt aus
 * `GET /bookings/me` für genau diese Zeit. Bis er da ist (oder wenn das scheitert), gilt die
 * Zugangsart des Raums ohne Code. Kommt ein Tür-PIN, meldet ein Toast die Übergabe ans Türsystem
 * (Simulation, INT-36); die Bestätigung selbst bleibt ohne Toast.
 */
export function BookingDone({
  booking,
  room,
}: {
  booking: Booking;
  room: RoomDetails | undefined;
}) {
  const accessId = useId();
  const checkinId = useId();
  // Für den Namen von „Zum Kalender hinzufügen“ („… heute von 11:00 bis 12:00“)
  const now = useMinuteClock();
  const start = new Date(booking.start);
  const end = new Date(booking.end);
  const deadline = new Date(booking.checkinDeadline);
  const range = { from: start, to: end };
  const mine = useQuery({
    queryKey: bookingKeys.mine(range),
    queryFn: () => fetchMyBookings(range),
  });
  const entry = mine.data?.find((candidate) => candidate.id === booking.id);
  // Toast „PIN … an Tür-System übergeben (Simulation)“, sobald der PIN da ist (INT-36)
  const handover = usePinHandoverNotice(booking.id, booking.roomName, entry?.access);
  const access: BookingAccess | null =
    entry?.access ??
    (room
      ? {
          type: room.accessType,
          ...(room.accessType === 'KEYBOX' && room.keyPickupInfo
            ? { keyPickupInfo: room.keyPickupInfo }
            : {}),
        }
      : null);
  const { code, label } = splitRoomName(booking.roomName);
  const atDoor = access?.type === 'DIGITAL' && access.code;

  return (
    <div className="flex flex-col gap-6 pt-1 pb-2">
      <div className="flex flex-col gap-2">
        <p className="text-label text-ink-2">{dateFormat.format(start)}</p>
        <p className="schild text-4xl">{timeRange(start, end)}</p>
        <p className="flex flex-wrap items-baseline gap-x-2 wrap-anywhere">
          {code && <span className="schild text-xl">{code}</span>}
          <span className="font-medium">
            {label || booking.roomName}
            {room && (
              <span className="font-normal text-ink-2">
                , <bdi>{room.buildingName}</bdi>
              </span>
            )}
          </span>
        </p>
        {/* Gleich in den eigenen Kalender übernehmen (INT-41); ohne Code, den gibt es nur hier.
            Der Name nennt die Buchung wie in „Meine Buchungen“: Wer mit dem Screenreader von
            Schaltfläche zu Schaltfläche springt, hört, welche Buchung in den Kalender kommt */}
        <AddToCalendarButton
          booking={booking}
          label={addToCalendarLabel(booking, now)}
          className="mt-2"
        />
      </div>

      <section aria-labelledby={accessId} className="flex flex-col gap-2">
        <h3 id={accessId} className="schild text-xl">
          Zugang
        </h3>
        <AccessInfo access={access} loading={mine.isPending} start={start} />
      </section>

      <section aria-labelledby={checkinId} className="flex flex-col gap-2">
        <h3 id={checkinId} className="schild text-xl">
          Check-in
        </h3>
        <p className="tnum">
          Check-in von {timeFormat.format(start)} bis {timeFormat.format(deadline)}
          {atDoor ? ' an der Tür oder' : ''} unter „Meine Buchungen“. Ohne Check-in wird der Raum um{' '}
          {timeFormat.format(deadline)} wieder frei.
        </p>
      </section>
      {/* Der Toast liegt hinter dem Dialog und ist für Screenreader ausgeblendet: hier vorlesen.
          Die Region steht von Anfang an da, damit die Änderung angesagt wird */}
      <p role="status" className="sr-only">
        {handover}
      </p>

      {/* Der Moment, in dem eine Erinnerung zählt: Angebot, sie einzuschalten (INT-34) */}
      <PushOffer />
    </div>
  );
}
