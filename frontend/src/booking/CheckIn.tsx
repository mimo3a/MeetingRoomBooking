import { useId } from 'react';
import { Link } from 'react-router-dom';
import type { MyBooking } from '@/api/bookings';
import {
  CHECKIN_URGENT_MS,
  checkInButtonLabel,
  countdownSpoken,
  countdownText,
  msUntilDeadline,
} from '@/booking/bookingState';
import { bookingActionId } from '@/booking/useBookingActions';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/cn';
import { timeFormat } from '@/lib/time';
import { useSecondClock } from '@/lib/useSecondClock';

/**
 * Restzeit bis zur Freigabe, groß und sekundengenau: „4:32“, darunter, bis wann. Unter zwei
 * Minuten wechselt die Farbe auf `danger`, und der Text sagt es auch (Farbe nie allein). Die
 * sichtbare Uhr ist für Screenreader ausgeblendet; vorgelesen wird eine Live-Region, die sich nur
 * minütlich und in der letzten Minute einmal ändert, sonst würde sie jede Sekunde ansagen.
 */
export function CheckinCountdown({
  booking,
  className,
}: {
  booking: MyBooking;
  className?: string;
}) {
  const now = useSecondClock(true);
  const left = msUntilDeadline(booking, now);
  // Nach der angezeigten Sekunde, damit „2:00“ nie schon rot steht
  const urgent = Math.ceil(left / 1000) * 1000 < CHECKIN_URGENT_MS;
  const deadline = new Date(booking.checkinDeadline);

  return (
    <div className={cn('flex flex-col gap-1', className)}>
      <p aria-hidden="true" className="flex flex-wrap items-baseline gap-x-3">
        <span
          className={cn(
            'schild tnum text-4xl md:text-5xl',
            urgent ? 'text-danger' : 'text-reserved',
          )}
        >
          {countdownText(left)}
        </span>
        <span className="text-sm text-ink-2">
          {urgent ? 'Gleich wird der Raum freigegeben' : 'bis zur Freigabe'}
        </span>
      </p>
      <p className="tnum text-sm text-ink-2">
        Ohne Check-in ist der Raum ab {timeFormat.format(deadline)} wieder frei.
      </p>
      <p role="status" aria-live="polite" className="sr-only">
        {countdownSpoken(left)}
      </p>
    </div>
  );
}

/**
 * Der Check-in in der Karte „Aktuell“ und im Hinweis auf der Startseite: die große Schaltfläche
 * und der Countdown. Bei DIGITAL steht dabei, dass der PIN an der Tür genauso eincheckt; die
 * Schaltfläche bleibt dann der Weg, falls die Tür nicht reagiert.
 */
export function CheckInControls({
  booking,
  onCheckIn,
  pending,
}: {
  booking: MyBooking;
  onCheckIn: (booking: MyBooking) => void;
  pending: boolean;
}) {
  const hintId = useId();
  return (
    <div className="flex flex-col gap-4">
      <CheckinCountdown booking={booking} />
      {/* Container: Ist die Fläche schmaler als 11 rem (große Schrift am Handy), bekommt „Einchecken“
          weniger Innenabstand und die Schrift der mittleren Größe; sonst ragte es bei 320 px und
          200 % 16 px über seinen Rahmen (INT-46) */}
      <div className="@container flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-4">
        <Button
          id={bookingActionId(booking.id, 'checkin')}
          size="lg"
          aria-label={checkInButtonLabel(booking)}
          aria-describedby={booking.access.type === 'DIGITAL' ? hintId : undefined}
          aria-busy={pending || undefined}
          className="w-full sm:w-auto sm:min-w-56 @max-[11rem]:px-2 @max-[11rem]:text-label"
          onClick={() => onCheckIn(booking)}
        >
          {pending ? 'Checke ein …' : 'Einchecken'}
        </Button>
        {booking.access.type === 'DIGITAL' && (
          <p id={hintId} className="text-sm text-ink-2">
            Oder gib den PIN an der Tür ein, das checkt genauso ein.
          </p>
        )}
      </div>
    </div>
  );
}

/** Eine Buchung, die während des Besuchs ohne Check-in freigegeben wurde. */
export interface ReleasedNotice {
  id: number;
  roomId: number;
  roomName: string;
}

/**
 * Hinweis nach der Freigabe, mit dem Weg zum Neubuchen (Raumseite). Steht als Statusmeldung da,
 * damit Screenreader ihn ansagen, und lässt sich schließen.
 */
export function ReleasedNotices({
  notices,
  onDismiss,
  className,
}: {
  notices: readonly ReleasedNotice[];
  onDismiss: (id: number) => void;
  className?: string;
}) {
  return (
    <div role="status" className={cn('flex flex-col gap-3 empty:hidden', className)}>
      {notices.map((notice) => (
        <div
          key={notice.id}
          className="flex flex-col gap-3 rounded-card border border-line-strong bg-surface p-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <p className="text-ink">
            <span className="font-semibold">Buchung freigegeben.</span> Für {notice.roomName} kam
            kein Check-in, der Raum ist wieder frei.
          </p>
          <div className="flex gap-3">
            <Button variant="secondary" asChild>
              <Link to={`/raeume/${notice.roomId}`}>Neu buchen</Link>
            </Button>
            <Button
              variant="ghost"
              aria-label={`Hinweis zu ${notice.roomName} schließen`}
              onClick={() => onDismiss(notice.id)}
            >
              Schließen
            </Button>
          </div>
        </div>
      ))}
    </div>
  );
}
