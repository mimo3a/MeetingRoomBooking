import { describe, expect, it } from 'vitest';
import type { BookingStatus } from '@/api/bookings';
import {
  bookingDay,
  bookingPhase,
  bookingSummary,
  checkoutButtonLabel,
  cancelButtonLabel,
  cancelConflictText,
  canCheckout,
  checkinOpen,
  checkoutConflictText,
  groupByPhase,
  isActive,
  remainingText,
  shownStatus,
} from '@/booking/bookingState';
import { viennaTime } from '@/lib/zone';

/** Mittwoch, 14. Oktober 2026, 10:42 in Wien. */
const NOW = viennaTime(2026, 10, 14, 10, 42);
const at = (hour: number, minute = 0, day = 14) => viennaTime(2026, 10, day, hour, minute);

/** Buchung mit Frist fünf Minuten nach Beginn, wie `booking.checkin-window-minutes`. */
function booking(start: Date, end: Date, status: BookingStatus = 'RESERVED', id = 1) {
  return {
    id,
    status,
    start: start.toISOString(),
    end: end.toISOString(),
    checkinDeadline: new Date(start.getTime() + 5 * 60_000).toISOString(),
  };
}

describe('bookingState', () => {
  describe('Phase und angezeigter Status', () => {
    it('zählt eine künftige Reservierung zu „Kommend“', () => {
      const upcoming = booking(at(13), at(14));
      expect(bookingPhase(upcoming, NOW)).toBe('upcoming');
      expect(shownStatus(upcoming, NOW)).toBe('RESERVED');
      expect(isActive(upcoming, NOW)).toBe(true);
      expect(checkinOpen(upcoming, NOW)).toBe(false);
    });

    it('zählt eine begonnene Reservierung mit laufender Frist zu „Aktuell“, Check-in-Fenster offen', () => {
      const started = booking(at(10, 40), at(11, 40));
      expect(bookingPhase(started, NOW)).toBe('current');
      expect(checkinOpen(started, NOW)).toBe(true);
      expect(canCheckout(started, NOW)).toBe(false);
    });

    it('zeigt eine Reservierung nach Ablauf der Frist als freigegeben unter „Vergangen“, auch wenn der Server noch RESERVED sagt', () => {
      const expired = booking(at(10, 30), at(11, 30));
      expect(bookingPhase(expired, NOW)).toBe('past');
      expect(shownStatus(expired, NOW)).toBe('RELEASED');
      expect(isActive(expired, NOW)).toBe(false);
      // Genau an der Frist ist sie schon vorbei (`checkinDeadline.isAfter(now)` im Backend)
      expect(isActive(booking(at(10, 37), at(11)), NOW)).toBe(false);
    });

    it('zählt eine eingecheckte Buchung bis zu ihrem Ende zu „Aktuell“, danach als abgeschlossen', () => {
      const running = booking(at(10), at(11), 'CHECKED_IN');
      expect(bookingPhase(running, NOW)).toBe('current');
      expect(canCheckout(running, NOW)).toBe(true);
      const over = booking(at(9), at(10, 42), 'CHECKED_IN');
      expect(bookingPhase(over, NOW)).toBe('past');
      expect(shownStatus(over, NOW)).toBe('COMPLETED');
      expect(canCheckout(over, NOW)).toBe(false);
    });

    it('legt stornierte, freigegebene und abgeschlossene Buchungen nach „Vergangen“, auch eine stornierte von morgen', () => {
      for (const status of ['CANCELLED', 'RELEASED', 'COMPLETED'] as const) {
        expect(bookingPhase(booking(at(9, 0, 15), at(10, 0, 15), status), NOW)).toBe('past');
      }
    });

    it('teilt die Liste auf: aktuell und kommend aufsteigend, vergangen absteigend', () => {
      const groups = groupByPhase(
        [
          booking(at(16), at(17), 'RESERVED', 1),
          booking(at(9), at(10), 'COMPLETED', 2),
          booking(at(13), at(14), 'RESERVED', 3),
          booking(at(10, 40), at(11), 'RESERVED', 4),
          booking(at(8), at(9), 'CANCELLED', 5),
          booking(at(10), at(12), 'CHECKED_IN', 6),
        ],
        NOW,
      );
      expect(groups.current.map((entry) => entry.id)).toEqual([6, 4]);
      expect(groups.upcoming.map((entry) => entry.id)).toEqual([3, 1]);
      expect(groups.past.map((entry) => entry.id)).toEqual([2, 5]);
    });
  });

  describe('Texte', () => {
    it('nennt den Tag „Heute“, „Morgen“, „Gestern“ oder kurz mit Datum, im anderen Jahr mit Jahr', () => {
      expect(bookingDay(at(23, 30), NOW)).toBe('Heute');
      expect(bookingDay(at(0, 15, 15), NOW)).toBe('Morgen');
      expect(bookingDay(at(9, 0, 13), NOW)).toBe('Gestern');
      expect(bookingDay(at(9, 0, 16), NOW)).toBe('Fr., 16. Okt.');
      expect(bookingDay(viennaTime(2027, 1, 5, 9), NOW)).toBe('Di., 5. Jän. 2027');
    });

    it('rundet die Restzeit auf volle Minuten auf', () => {
      expect(remainingText(at(11, 27), NOW)).toBe('45 Min');
      expect(remainingText(at(11, 42), NOW)).toBe('1 Std');
      expect(remainingText(at(13), NOW)).toBe('2 Std 18 Min');
      expect(remainingText(new Date(NOW.getTime() + 1_000), NOW)).toBe('1 Min');
      expect(remainingText(at(10), NOW)).toBe('0 Min');
    });

    it('fasst eine Buchung in einem Satz zusammen und benennt „Stornieren“ mit Raum, Tag und Zeit', () => {
      const entry = { ...booking(at(9, 0, 16), at(10, 30, 16)), roomName: 'I-0.15 Projektraum' };
      expect(bookingSummary(entry, NOW)).toBe(
        'I-0.15 Projektraum am Fr., 16. Okt. von 09:00 bis 10:30',
      );
      // Mitten im Satz klein: „heute“, nicht „Heute“
      expect(bookingSummary({ ...booking(at(13), at(14)), roomName: 'I-1.04 Meeting' }, NOW)).toBe(
        'I-1.04 Meeting heute von 13:00 bis 14:00',
      );
      expect(checkoutButtonLabel(entry)).toBe('Aus I-0.15 Projektraum auschecken');
      expect(cancelButtonLabel(entry, NOW)).toBe(
        'Buchung I-0.15 Projektraum am Fr., 16. Okt. von 09:00 bis 10:30 stornieren',
      );
      expect(
        cancelButtonLabel(
          { ...booking(at(13), at(14)), roomName: 'I-1.04 Meeting', owner: 'Lena Lehrende' },
          NOW,
        ),
      ).toBe('Buchung von Lena Lehrende in I-1.04 Meeting heute von 13:00 bis 14:00 stornieren');
    });

    it('erklärt ein abgelehntes Stornieren je nach Lage statt mit dem Statuscode des Servers', () => {
      expect(cancelConflictText(booking(at(9), at(10)), NOW)).toMatch(/schon vorbei/);
      expect(cancelConflictText(booking(at(10, 30), at(11, 30)), NOW)).toMatch(
        /Check-in-Frist ist abgelaufen/,
      );
      expect(cancelConflictText(booking(at(13), at(14)), NOW)).toMatch(/inzwischen storniert/);
      expect(checkoutConflictText(booking(at(10), at(11), 'RESERVED'), NOW)).toMatch(
        /nur nach dem Check-in/,
      );
      expect(checkoutConflictText(booking(at(9), at(10), 'CHECKED_IN'), NOW)).toMatch(/zu Ende/);
    });
  });
});
