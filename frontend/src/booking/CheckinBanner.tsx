import { useId } from 'react';
import { Link } from 'react-router-dom';
import type { MyBooking } from '@/api/bookings';
import { checkinOpen } from '@/booking/bookingState';
import { CheckInControls, ReleasedNotices } from '@/booking/CheckIn';
import { useCheckIn } from '@/booking/useCheckIn';
import { useMyBookings } from '@/booking/useMyBookings';
import { useReleasedNotices } from '@/booking/useReleasedNotices';
import { Surface } from '@/components/ui/Surface';
import { cn } from '@/lib/cn';
import { timeRange } from '@/timeline/labels';

/** Eine eigene Buchung im offenen Check-in-Fenster, oben auf der Startseite. */
function OpenCheckin({
  booking,
  onCheckIn,
  pending,
}: {
  booking: MyBooking;
  onCheckIn: (booking: MyBooking) => void;
  pending: boolean;
}) {
  const headingId = useId();
  return (
    <Surface
      padding="lg"
      role="region"
      aria-labelledby={headingId}
      className="flex flex-col gap-5 border-reserved wrap-anywhere"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <h2 id={headingId} className="text-lg font-semibold text-ink">
          Check-in für {booking.roomName}
        </h2>
        <p className="tnum text-sm text-ink-2">
          Heute {timeRange(new Date(booking.start), new Date(booking.end))} ·{' '}
          <Link to="/buchungen" className="text-ink-2">
            Meine Buchungen
          </Link>
        </p>
      </div>
      <CheckInControls booking={booking} onCheckIn={onCheckIn} pending={pending} />
    </Surface>
  );
}

/**
 * Hinweis oben auf der Startseite (INT-32): Hat die angemeldete Person eine Buchung im offenen
 * Check-in-Fenster, steht der Check-in mit Countdown hier, damit er nicht vergessen wird, auch
 * wenn sie nur nach einem anderen Raum schaut. Läuft die Frist auf der Seite ab, bleibt der Weg zum
 * Neubuchen. Teilt die Abfrage mit „Meine Buchungen“ (`useMyBookings`). Ohne offenes Fenster und
 * ohne Hinweis rendert er nichts. Nach dem Check-in verschwindet er samt Schaltfläche; der Fokus
 * geht dann an `fallbackFocus` (die Überschrift der Seite).
 */
export function CheckinBanner({
  now,
  fallbackFocus,
  className,
}: {
  now: Date;
  fallbackFocus: () => HTMLElement | null;
  className?: string;
}) {
  const bookings = useMyBookings(now);
  const checkIn = useCheckIn({ fallbackFocus });
  const released = useReleasedNotices(bookings.data, now);
  const open = (bookings.data ?? [])
    .filter((booking) => checkinOpen(booking, now))
    .sort((a, b) => a.checkinDeadline.localeCompare(b.checkinDeadline));

  if (open.length === 0 && released.notices.length === 0) return null;
  return (
    <div className={cn('flex flex-col gap-4', className)}>
      {open.map((booking) => (
        <OpenCheckin
          key={booking.id}
          booking={booking}
          onCheckIn={checkIn.checkIn}
          pending={checkIn.pendingId === booking.id}
        />
      ))}
      <ReleasedNotices notices={released.notices} onDismiss={released.dismiss} />
    </div>
  );
}
