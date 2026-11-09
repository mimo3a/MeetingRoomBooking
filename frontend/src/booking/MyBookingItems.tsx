import { lazy, Suspense, useId } from 'react';
import { Link } from 'react-router-dom';
import type { MyBooking } from '@/api/bookings';
import { AccessLine, AccessPanel } from '@/booking/AccessInfo';
import { AddToCalendarButton } from '@/booking/AddToCalendarButton';
import { CheckInControls } from '@/booking/CheckIn';
import type { BookingAction } from '@/booking/BookingActionDialog';
import { BookingStatusBadge } from '@/booking/BookingStatusBadge';
import { SeriesLine } from '@/booking/SeriesBadge';
import {
  bookingDay,
  bookingPhase,
  cancelButtonLabel,
  canCheckout,
  checkinOpen,
  checkoutButtonLabel,
  isActive,
  remainingText,
  shownStatus,
} from '@/booking/bookingState';
import { addToCalendarLabel } from '@/booking/calendarExport';
import { bookingActionId } from '@/booking/useBookingActions';
import { JoinedValues } from '@/components/JoinedValues';
import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';
import { Surface } from '@/components/ui/Surface';
import { cn } from '@/lib/cn';
import { timeFormat } from '@/lib/time';
import { walkShortLabel } from '@/rooms/roomFacts';
import { splitRoomName, timeRange } from '@/timeline/labels';

// Das Gerätepanel braucht nur eine eingecheckte Buchung: es lädt dann nach, „Meine Buchungen“ liegt
// im Startpaket und bleibt schlank (wie die Belegung der Raumliste)
const BookingDevices = lazy(() =>
  import('@/booking/DevicePanel').then((module) => ({ default: module.BookingDevices })),
);

/** Platzhalter, bis das Gerätepanel geladen ist: Linie und Höhe wie das Panel. */
const devicesLoading = (
  <div aria-hidden="true" className="flex flex-col gap-2 border-t border-line pt-4">
    <Skeleton className="h-5 w-32" />
    <Skeleton className="h-11 w-full" />
  </div>
);

/** Ein Klick auf „Stornieren“ oder „Auschecken“ einer Buchung. */
export type OnBookingAction = (action: BookingAction, booking: MyBooking) => void;

/** Einchecken (`useCheckIn`): die Aktion und die Buchung, deren Check-in gerade läuft. */
export interface CheckInHandler {
  checkIn: (booking: MyBooking) => void;
  pendingId: number | undefined;
}

/** Raumcode in der Schildstimme, Name in der Lesestimme (wie in der Raumliste). */
function RoomName({
  name,
  codeClass,
  labelClass,
}: {
  name: string;
  codeClass: string;
  labelClass: string;
}) {
  const { code, label } = splitRoomName(name);
  if (!code) return <span className={labelClass}>{label}</span>;
  return (
    <>
      {/* Abstand rechts am Code: bricht der Name um, steht er nicht eingerückt unter dem Code */}
      <span className={cn('mr-2.5 schild', codeClass)}>{code}</span>
      {label && ' '}
      {label && <span className={labelClass}>{label}</span>}
    </>
  );
}

/** Aktionen der Fläche „Aktuell“: zwei je Zeile, bei großer Schrift jede in einer eigenen Zeile. */
const cardAction = 'sm:min-w-36 @max-[15rem]:col-span-2 @max-[15rem]:px-2';

/**
 * Was gerade läuft, als die eine umrandete Fläche der Seite (Zeichenfläche „Meine Buchungen“, „Als
 * Nächstes“): die Zeit groß, darunter Raum und Zutritt (Code als Schild), dann Check-in und die
 * Aktionen. Im offenen Check-in-Fenster steht der Check-in als Hauptaktion: große Schaltfläche und
 * Countdown bis zur Freigabe (`CheckInControls`, INT-32). Eine eingecheckte Buchung bekommt
 * „Auschecken“; stornieren ließe sie sich laut Backend auch, die Seite bietet dort aber nur
 * Auschecken an (beides gibt den Raum sofort frei, Auschecken verbucht die Nutzung richtig).
 * Einchecken geht erst ab Beginn (INT-31), Auschecken also immer, sobald eingecheckt ist.
 */
export function CurrentBookingCard({
  booking,
  now,
  onAction,
  checkIn,
}: {
  booking: MyBooking;
  now: Date;
  onAction: OnBookingAction;
  checkIn: CheckInHandler;
}) {
  const headingId = useId();
  const start = new Date(booking.start);
  const end = new Date(booking.end);
  const deadline = new Date(booking.checkinDeadline);
  const status = shownStatus(booking, now);
  const windowOpen = checkinOpen(booking, now);
  const checkout = canCheckout(booking, now);
  const cancel = isActive(booking, now) && !checkout;
  const checkedInAt = booking.checkedInAt ? new Date(booking.checkedInAt) : null;

  return (
    <li>
      <article aria-labelledby={headingId}>
        <Surface padding="lg" className="flex flex-col gap-6 wrap-anywhere md:gap-8">
          <div className="flex flex-wrap items-start justify-between gap-x-8 gap-y-3">
            <div className="flex min-w-0 flex-col gap-2">
              <p className="schild text-4xl md:text-5xl lg:text-display">{timeRange(start, end)}</p>
              <p className="tnum text-ink-2">
                <span className="font-semibold text-ink">{bookingDay(start, now)}</span> · endet in{' '}
                {remainingText(end, now)}
              </p>
            </div>
            <BookingStatusBadge
              status={status}
              detail={
                windowOpen
                  ? `Check-in bis ${timeFormat.format(deadline)}`
                  : checkedInAt
                    ? `seit ${timeFormat.format(checkedInAt)}`
                    : undefined
              }
            />
          </div>

          <div className="flex flex-wrap items-end gap-x-8 gap-y-6">
            <div className="min-w-0 flex-[1_1_18rem]">
              <h3 id={headingId} className="text-ink">
                <RoomName
                  name={booking.roomName}
                  codeClass="text-2xl md:text-[1.75rem]"
                  labelClass="text-lg font-medium"
                />
              </h3>
              <p className="tnum mt-2 text-sm text-ink-2">
                <JoinedValues
                  values={[
                    booking.buildingName,
                    booking.floorName,
                    walkShortLabel(booking.walkMinutes),
                  ]}
                  separator=" · "
                />
              </p>
              {/* Termin einer Serie (INT-94): Schild, Rhythmus und Stelle im Plan */}
              <SeriesLine booking={booking} className="mt-2" />
            </div>
            <AccessPanel
              access={booking.access}
              start={start}
              className="min-w-0 flex-[1_1_15rem]"
            />
          </div>

          {/* Eingecheckt: Tür, Licht und Lüftung (DIGITAL) bzw. Hinweis zur Zugangsart (INT-38) */}
          {checkout && (
            <Suspense fallback={devicesLoading}>
              <BookingDevices booking={booking} />
            </Suspense>
          )}

          <div className="flex flex-col gap-4 border-t border-line pt-4">
            {windowOpen && (
              <CheckInControls
                booking={booking}
                onCheckIn={checkIn.checkIn}
                pending={checkIn.pendingId === booking.id}
              />
            )}
            {checkout && (
              <p className="tnum text-sm text-ink-2">
                {checkedInAt
                  ? `Eingecheckt um ${timeFormat.format(checkedInAt)}. `
                  : 'Eingecheckt. '}
                Gehst du früher, checke aus: Dann ist der Raum gleich wieder frei.
              </p>
            )}
            {/* Bei großer Schrift (schmaler als 15 rem) untereinander und mit weniger Innenabstand:
                In zwei Spalten wurden „Auschecken“ und „Zum Raum“ abgeschnitten (INT-46) */}
            <div className="@container grid grid-cols-2 gap-3 sm:flex sm:flex-wrap">
              {checkout && (
                <Button
                  id={bookingActionId(booking.id, 'checkout')}
                  variant="secondary"
                  aria-label={checkoutButtonLabel(booking)}
                  className={cardAction}
                  onClick={() => onAction('checkout', booking)}
                >
                  Auschecken
                </Button>
              )}
              <Button variant="secondary" asChild className={cardAction}>
                <Link to={`/raeume/${booking.roomId}`}>Zum Raum</Link>
              </Button>
              {cancel && (
                <Button
                  id={bookingActionId(booking.id, 'cancel')}
                  variant="danger"
                  aria-label={cancelButtonLabel(booking, now)}
                  className={cardAction}
                  onClick={() => onAction('cancel', booking)}
                >
                  Stornieren
                </Button>
              )}
            </div>
          </div>
        </Surface>
      </article>
    </li>
  );
}

/**
 * Spalten einer Zeile, wie auf den Zeichenflächen: am Handy gestapelt (Tag und Zeit, Raum, dann
 * Status und Aktion in einer Zeile), am Tablet Tag, Zeit und Raum links, Status und Aktion rechts,
 * ab 1280 px eine Zeile (Tag und Zeit, Raum, Gebäude, Status, Aktion). Die Admin-Liste nimmt
 * dieselben Spalten mit der Person statt des Gebäudes.
 *
 * Große Schrift am Handy (INT-46): Ist die Zeile schmaler als 15 rem (320 px ab 125 %, 414 px ab
 * 175 %), stehen Status und „Stornieren“ untereinander. Daneben blieben dem Status sonst 51 px
 * (150 %) bzw. 19 px (200 %), und „Reserviert“ brach Buchstabe für Buchstabe um. Die Zeile ist dafür
 * ein Container; die Schwelle in rem wächst mit der Schrift, egal ob Seite oder Browser sie
 * vergrößert.
 */
const bookingRowGrid =
  '@container grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1.5 md:grid-cols-[minmax(0,1fr)_minmax(10rem,auto)_7rem] md:gap-x-6 xl:grid-cols-[minmax(0,19.5rem)_minmax(0,1fr)_minmax(0,9rem)_13rem_7rem]';

/** Platzierung der Zellen in `bookingRowGrid`. */
const bookingRowCells = {
  when: 'col-span-2 md:col-span-1 md:col-start-1 md:row-start-1 xl:col-start-1',
  main: 'col-span-2 md:col-span-1 md:col-start-1 md:row-start-2 xl:col-start-2 xl:row-start-1',
  side: 'hidden xl:col-start-3 xl:row-start-1 xl:block',
  status:
    'col-start-1 md:col-start-2 md:row-span-2 md:row-start-1 xl:col-start-4 xl:row-span-1 @max-[15rem]:col-[1/-1]',
  action:
    'col-start-2 justify-self-end md:col-start-3 md:row-span-2 md:row-start-1 md:w-full xl:col-start-5 xl:row-span-1 @max-[15rem]:col-[1/-1] @max-[15rem]:justify-self-start @max-[15rem]:empty:hidden',
};

/**
 * „MCI I · Erdgeschoss · 2 Min Gehzeit“. Das Gebäude steht ab 1280 px in einer eigenen Spalte und
 * fällt hier dann weg (ausgeblendet, also auch nicht doppelt vorgelesen). Ein Stockwerk ohne Namen
 * fehlt: `MyBookingResponse` liefert nur den Namen, nicht die Ebene (Notiz bei INT-26).
 */
function MetaLine({ booking }: { booking: MyBooking }) {
  return (
    <>
      <p className="tnum text-meta text-ink-2">
        <span className="xl:hidden">
          <bdi>{booking.buildingName}</bdi>
          {' · '}
        </span>
        <JoinedValues
          values={[booking.floorName, walkShortLabel(booking.walkMinutes)]}
          separator=" · "
        />
      </p>
      {/* Termin einer Serie (INT-94): eigene Zeile mit Schild „Serie“ und „Termin 3 von 16“ */}
      <SeriesLine booking={booking} className="mt-1" />
    </>
  );
}

/** Tag und Zeitspanne: „Do., 15. Okt.“ und „09:00 bis 10:30“ in der Schildstimme. */
export function BookingWhen({
  start,
  end,
  now,
  muted = false,
  className,
}: {
  start: Date;
  end: Date;
  now: Date;
  muted?: boolean;
  className?: string;
}) {
  return (
    <p
      className={cn(
        'flex flex-wrap items-baseline gap-x-4 gap-y-0.5',
        muted && 'text-ink-2',
        className,
      )}
    >
      <span className="tnum w-26 shrink-0 text-label font-medium xl:w-34">
        {bookingDay(start, now)}
      </span>{' '}
      <span className="schild text-xl">{timeRange(start, end)}</span>
    </p>
  );
}

/**
 * Eine eigene Buchung als Zeile (Reiter „Kommend“ und „Vergangen“): Tag und Zeit, Raum mit Link zur
 * Raumseite, Stockwerk und Gehzeit, bei kommenden der Zutritt und „Zum Kalender hinzufügen“
 * (INT-41); Status mit Check-in-Fenster und „Stornieren“, solange sie aktiv ist. Vergangene stehen
 * gedämpft und ohne Zutritt (den Code liefert das Backend nach dem Ende nicht mehr).
 */
export function MyBookingRow({
  booking,
  now,
  onAction,
}: {
  booking: MyBooking;
  now: Date;
  onAction: OnBookingAction;
}) {
  const headingId = useId();
  const start = new Date(booking.start);
  const end = new Date(booking.end);
  const status = shownStatus(booking, now);
  const upcoming = bookingPhase(booking, now) === 'upcoming';
  const past = !isActive(booking, now);
  const deadline = new Date(booking.checkinDeadline);

  return (
    <li className={cn('border-t border-line py-3 wrap-anywhere', bookingRowGrid)}>
      <BookingWhen
        start={start}
        end={end}
        now={now}
        muted={past}
        className={bookingRowCells.when}
      />
      <div className={cn('min-w-0', bookingRowCells.main)}>
        <h3 id={headingId} className="text-ink">
          {/* Wie auf der Zeichenfläche in `ink` ohne Unterstrich: Der Link ist die Überschrift der
              Zeile, nicht Teil eines Satzes. Am Handy mit größerer Trefferfläche */}
          <Link
            to={`/raeume/${booking.roomId}`}
            className="hit-44 inline-flex flex-wrap items-baseline text-ink no-underline underline-offset-[0.15em] hover:underline"
          >
            <RoomName
              name={booking.roomName}
              codeClass="text-xl"
              labelClass="text-base font-medium"
            />
          </Link>
        </h3>
        <MetaLine booking={booking} />
        {upcoming && <AccessLine access={booking.access} className="mt-1" />}
        {/* Kalenderdatei nur für kommende Buchungen; Abo für alle unter der Liste (INT-41) */}
        {upcoming && (
          <AddToCalendarButton
            booking={booking}
            label={addToCalendarLabel(booking, now)}
            className="mt-2.5"
          />
        )}
      </div>
      <p className={cn('text-label text-ink-2', bookingRowCells.side)}>
        <bdi>{booking.buildingName}</bdi>
      </p>
      <BookingStatusBadge
        status={status}
        detail={
          upcoming
            ? `Check-in ${timeFormat.format(start)} bis ${timeFormat.format(deadline)}`
            : undefined
        }
        className={bookingRowCells.status}
      />
      <div className={cn('flex', bookingRowCells.action)}>
        {booking.status === 'RESERVED' && isActive(booking, now) && (
          <Button
            id={bookingActionId(booking.id, 'cancel')}
            variant="danger"
            aria-label={cancelButtonLabel(booking, now)}
            className="w-28 md:w-full"
            onClick={() => onAction('cancel', booking)}
          >
            Stornieren
          </Button>
        )}
      </div>
    </li>
  );
}

/** Platzhalter in der Form einer Zeile, solange die Liste zum ersten Mal lädt. */
export function BookingRowSkeleton() {
  return (
    <li aria-hidden="true" className={cn('border-t border-line py-3', bookingRowGrid)}>
      <div className={cn('flex gap-4', bookingRowCells.when)}>
        <Skeleton className="h-5 w-20" />
        <Skeleton className="h-5 w-32" />
      </div>
      <div className={cn('flex flex-col gap-2', bookingRowCells.main)}>
        <Skeleton className="h-5 w-48" />
        <Skeleton className="h-3.5 w-36" />
      </div>
      <Skeleton className={cn('h-5 w-24', bookingRowCells.status)} />
    </li>
  );
}
