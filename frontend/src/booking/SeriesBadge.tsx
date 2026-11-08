import { Repeat } from 'lucide-react';
import type { MyBooking } from '@/api/bookings';
import { seriesPosition } from '@/booking/series';
import { Notice } from '@/components/ui/Notice';
import { cn } from '@/lib/cn';

/**
 * Schild „Serie“ (INT-94) wie `SimulationBadge`: umrandet in `line-strong`, 13 px halbfett in
 * `ink-2`, Radius 4 px, Zeichen und Wort; keine Farbe, keine Pille.
 */
export function SeriesBadge({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex h-6 shrink-0 items-center gap-1 rounded-control border border-line-strong px-1.5 text-meta font-semibold text-ink-2',
        className,
      )}
    >
      <Repeat className="size-3.5" aria-hidden />
      Serie
    </span>
  );
}

/**
 * Zeile zu einem Termin einer Serie unter „Meine Buchungen“: Schild, Rhythmus und Stelle im Plan
 * („jede Woche, Termin 3 von 16“); hat der Freigabe-Job die Serie nach zwei verpassten Check-ins
 * storniert, sagt ein Satz, warum dieser Termin storniert ist. Ohne Serie nichts.
 */
export function SeriesLine({ booking, className }: { booking: MyBooking; className?: string }) {
  const { series } = booking;
  if (!series) return null;
  return (
    <p
      className={cn('flex flex-wrap items-center gap-x-2 gap-y-1 text-meta text-ink-2', className)}
    >
      <SeriesBadge /> <span className="tnum">{seriesPosition(series)}</span>
      {series.status === 'AUTO_CANCELLED' && booking.status === 'CANCELLED' && (
        <span className="basis-full">Serie storniert: zweimal kein Check-in</span>
      )}
    </p>
  );
}

/**
 * Hinweis auf das Auto-Storno im Reiter „Kommend“, sobald dort ein Termin einer Serie steht (Linear
 * INT-94).
 */
export function SeriesRuleNotice({ className }: { className?: string }) {
  return (
    <Notice className={className}>
      Bei Serien gilt: Checkst du an zwei Terminen hintereinander nicht ein, storniert die App die
      übrigen Termine, damit der Raum für andere frei wird.
    </Notice>
  );
}
