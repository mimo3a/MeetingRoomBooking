import type { AdminBooking, CheckinSource } from '@/api/bookings';
import { BookingStatusBadge } from '@/booking/BookingStatusBadge';
import { cancelButtonLabel, checkinOpen, isActive, shownStatus } from '@/booking/bookingState';
import { BookingWhen } from '@/booking/MyBookingItems';
import { bookingActionId } from '@/booking/useBookingActions';
import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';
import { cn } from '@/lib/cn';
import { timeFormat } from '@/lib/time';
import { splitRoomName } from '@/timeline/labels';

/**
 * Spalten einer Zeile der Admin-Liste, wie die eigenen Buchungen (`bookingRowGrid`) mit der Person
 * statt des Gebäudes: am Handy gestapelt (Tag und Zeit, Raum, Person, dann Status und Aktion),
 * am Tablet links Tag, Raum und Person, rechts Status und Aktion, ab 1280 px eine Zeile. Bei großer
 * Schrift am Handy (Zeile schmaler als 15 rem) Status und Aktion untereinander, wie bei den eigenen
 * Buchungen (INT-46).
 */
const rowGrid =
  '@container grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1.5 md:grid-cols-[minmax(0,1fr)_minmax(10rem,auto)_7rem] md:gap-x-6 xl:grid-cols-[minmax(0,19.5rem)_minmax(0,1fr)_minmax(0,15rem)_13rem_7rem]';

const cells = {
  when: 'col-span-2 md:col-span-1 md:col-start-1 md:row-start-1 xl:col-start-1',
  room: 'col-span-2 md:col-span-1 md:col-start-1 md:row-start-2 xl:col-start-2 xl:row-start-1',
  person: 'col-span-2 md:col-span-1 md:col-start-1 md:row-start-3 xl:col-start-3 xl:row-start-1',
  status:
    'col-start-1 md:col-start-2 md:row-span-3 md:row-start-1 xl:col-start-4 xl:row-span-1 @max-[15rem]:col-[1/-1]',
  action:
    'col-start-2 justify-self-end md:col-start-3 md:row-span-3 md:row-start-1 md:w-full xl:col-start-5 xl:row-span-1 @max-[15rem]:col-[1/-1] @max-[15rem]:justify-self-start @max-[15rem]:empty:hidden',
};

const sourceWord: Record<CheckinSource, string> = {
  APP: 'in der App',
  DOOR_SYSTEM: 'an der Tür',
};

/**
 * Eine Buchung in der Admin-Liste: Tag und Zeit, Raum mit Gebäude, wann und wo eingecheckt wurde,
 * die Person mit E-Mail und der Status. Der Name der Person filtert die Liste auf ihre Buchungen
 * (`onPerson`; die API filtert `user` per ID, eine Nutzerliste für die Auswahl gibt es noch nicht).
 * „Stornieren“, solange die Buchung aktiv ist; Auschecken darf ein Admin fremde Buchungen nicht.
 */
export function AdminBookingRow({
  booking,
  now,
  onCancel,
  onPerson,
}: {
  booking: AdminBooking;
  now: Date;
  onCancel: (booking: AdminBooking) => void;
  /** Fehlt, wenn die Liste schon auf diese Person gefiltert ist. */
  onPerson?: (booking: AdminBooking) => void;
}) {
  const start = new Date(booking.start);
  const end = new Date(booking.end);
  const status = shownStatus(booking, now);
  const active = isActive(booking, now);
  const { code, label } = splitRoomName(booking.roomName);
  const checkedIn = booking.checkedInAt
    ? `Eingecheckt um ${timeFormat.format(new Date(booking.checkedInAt))}${booking.checkinSource ? ` ${sourceWord[booking.checkinSource]}` : ''}`
    : null;

  return (
    <li className={cn('border-t border-line py-3 wrap-anywhere', rowGrid)}>
      <BookingWhen start={start} end={end} now={now} muted={!active} className={cells.when} />
      <div className={cn('min-w-0', cells.room)}>
        <h3 className="text-ink">
          {code ? (
            <>
              <span className="mr-2.5 schild text-xl">{code}</span>
              {label && ' '}
              {label && <span className="text-base font-medium">{label}</span>}
            </>
          ) : (
            <span className="text-base font-medium">{label}</span>
          )}
        </h3>
        <p className="tnum text-meta text-ink-2">
          <bdi>{booking.buildingName}</bdi>
          {checkedIn && ` · ${checkedIn}`}
        </p>
      </div>
      <div className={cn('min-w-0', cells.person)}>
        {booking.userName === null ? (
          <p className="text-label text-ink-2">Anonymisiert</p>
        ) : onPerson ? (
          // Sieht aus wie ein Link (blau, unterstrichen): er führt zu einer anderen Liste
          <button
            type="button"
            aria-label={`Nur Buchungen von ${booking.userName} zeigen`}
            title={`Nur Buchungen von ${booking.userName} zeigen`}
            onClick={() => onPerson(booking)}
            className="hit-44 cursor-pointer text-left text-label font-medium text-accent underline underline-offset-[0.15em] hover:text-accent-hover"
          >
            <bdi>{booking.userName}</bdi>
          </button>
        ) : (
          <p className="text-label font-medium text-ink">
            <bdi>{booking.userName}</bdi>
          </p>
        )}
        {booking.userEmail && (
          <p className="text-meta text-ink-2">
            <bdi>{booking.userEmail}</bdi>
          </p>
        )}
      </div>
      <BookingStatusBadge
        status={status}
        detail={
          checkinOpen(booking, now)
            ? `Check-in bis ${timeFormat.format(new Date(booking.checkinDeadline))}`
            : undefined
        }
        className={cells.status}
      />
      <div className={cn('flex', cells.action)}>
        {active && (
          <Button
            id={bookingActionId(booking.id, 'cancel')}
            variant="danger"
            aria-label={cancelButtonLabel({ ...booking, owner: booking.userName }, now)}
            className="w-28 md:w-full"
            onClick={() => onCancel(booking)}
          >
            Stornieren
          </Button>
        )}
      </div>
    </li>
  );
}

/** Platzhalter in der Form einer Zeile, solange die Liste zum ersten Mal lädt. */
export function AdminBookingRowSkeleton() {
  return (
    <li aria-hidden="true" className={cn('border-t border-line py-3', rowGrid)}>
      <div className={cn('flex gap-4', cells.when)}>
        <Skeleton className="h-5 w-20" />
        <Skeleton className="h-5 w-32" />
      </div>
      <div className={cn('flex flex-col gap-2', cells.room)}>
        <Skeleton className="h-5 w-44" />
        <Skeleton className="h-3.5 w-20" />
      </div>
      <div className={cn('flex flex-col gap-2', cells.person)}>
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-3.5 w-40" />
      </div>
      <Skeleton className={cn('h-5 w-24', cells.status)} />
    </li>
  );
}
