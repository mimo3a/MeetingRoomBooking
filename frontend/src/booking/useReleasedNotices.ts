import { useState } from 'react';
import type { MyBooking } from '@/api/bookings';
import { checkinOpen, shownStatus } from '@/booking/bookingState';
import type { ReleasedNotice } from '@/booking/CheckIn';

interface Tracked {
  bookings: readonly MyBooking[] | undefined;
  now: Date | undefined;
  /** Buchungen, deren Check-in-Fenster auf dieser Seite offen war. */
  open: ReadonlySet<number>;
  notices: readonly ReleasedNotice[];
}

/**
 * Merkt sich die Buchungen, deren Check-in-Fenster auf dieser Seite offen war, und meldet die, die
 * danach freigegeben wurden (Frist abgelaufen, ohne Check-in). Freigaben von früher, die man nie
 * offen gesehen hat, meldet er nicht: Sie stehen ohnehin unter „Vergangen“. Nachgeführt wird beim
 * Rendern, sobald sich Liste oder Uhr ändern (wie der erste Reiter in `MyBookingsPage`).
 */
export function useReleasedNotices(bookings: readonly MyBooking[] | undefined, now: Date) {
  const [tracked, setTracked] = useState<Tracked>({
    bookings: undefined,
    now: undefined,
    open: new Set(),
    notices: [],
  });

  if (bookings && (tracked.bookings !== bookings || tracked.now !== now)) {
    const open = new Set<number>();
    const released: ReleasedNotice[] = [];
    for (const booking of bookings) {
      if (checkinOpen(booking, now)) {
        open.add(booking.id);
      } else if (tracked.open.has(booking.id) && shownStatus(booking, now) === 'RELEASED') {
        released.push({ id: booking.id, roomId: booking.roomId, roomName: booking.roomName });
      }
    }
    setTracked({ bookings, now, open, notices: [...tracked.notices, ...released] });
  }

  return {
    notices: tracked.notices,
    dismiss: (id: number) =>
      setTracked((current) => ({
        ...current,
        notices: current.notices.filter((notice) => notice.id !== id),
      })),
  };
}
