import type { BookingStatus } from '@/api/bookings';
import { StatusGlyph, type Glyph } from '@/components/ui/StatusBadge';
import { bookingStatusWord } from '@/booking/bookingState';
import { cn } from '@/lib/cn';

/**
 * Aktive Buchungen tragen das Zeichen des Raumstatus, den sie auslösen: reserviert halb gefüllt in
 * Gelb, eingecheckt (der Raum ist belegt) ganz gefüllt in Rot. Beendete, stornierte und
 * freigegebene stehen wie auf der Zeichenfläche „Meine Buchungen“ nur als Wort in `ink-2`: Sie
 * blockieren keinen Raum mehr, eine Statusfarbe hätte nichts zu sagen.
 */
const activeLook: Partial<Record<BookingStatus, { glyph: Glyph; tone: string }>> = {
  RESERVED: { glyph: 'half', tone: 'text-reserved' },
  CHECKED_IN: { glyph: 'full', tone: 'text-occupied' },
};

/**
 * Status einer Buchung als Zeichen und Wort, mit einer Zeit darunter (`detail`, z. B. „Check-in bis
 * 13:05“). Gebaut wie `StatusBadge` in der Listengröße: Farbe ist nie das einzige Merkmal, Form
 * und Wort sagen dasselbe. `status` ist der angezeigte Status (`shownStatus`), nicht der
 * gespeicherte.
 */
export function BookingStatusBadge({
  status,
  detail,
  className,
}: {
  status: BookingStatus;
  detail?: string;
  className?: string;
}) {
  const look = activeLook[status];
  return (
    <span className={cn('inline-flex items-center gap-2.5', className)}>
      {look && (
        <span className={cn('inline-flex shrink-0', look.tone)}>
          <StatusGlyph glyph={look.glyph} size={14} />
        </span>
      )}
      <span className="flex flex-col">
        <span
          className={cn('text-label', look ? cn(look.tone, 'font-semibold') : 'text-ink-2')}
          data-status={status}
        >
          {bookingStatusWord[status]}
        </span>
        {/* Das Leerzeichen trennt Wort und Zeit im vorgelesenen Namen */}
        {detail && ' '}
        {detail && <span className="tnum text-meta text-ink-2">{detail}</span>}
      </span>
    </span>
  );
}
