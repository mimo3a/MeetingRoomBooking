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
 * („jede Woche, Termin 3 von 16“). Hat der Freigabe-Job die Serie nach zwei verpassten Check-ins
 * storniert, sagt ein eigener Absatz darunter „Serie storniert: zweimal kein Check-in“, bei jedem
 * Termin der Serie (docs/serienbuchungen.md 6.4): Die API sagt nicht, welchen Termin das Auto-Storno
 * storniert hat, der Satz beschreibt die Serie. Ein eigener Absatz, damit der Screenreader nicht
 * „Termin 4 von 4 Serie storniert“ in einem Zug liest. Ohne Serie nichts.
 */
export function SeriesLine({ booking, className }: { booking: MyBooking; className?: string }) {
  const { series } = booking;
  if (!series) return null;
  return (
    <>
      <p
        className={cn(
          'flex flex-wrap items-center gap-x-2 gap-y-1 text-meta text-ink-2',
          className,
        )}
      >
        <SeriesBadge /> <span className="tnum">{seriesPosition(series)}</span>
      </p>
      {series.status === 'AUTO_CANCELLED' && (
        <p className="mt-1 text-meta text-ink-2">Serie storniert: zweimal kein Check-in</p>
      )}
    </>
  );
}

/**
 * Hinweis auf das Auto-Storno im Reiter „Kommend“, sobald dort ein Termin einer Serie steht (Linear
 * INT-94). „hintereinander“ hat einen weichen Trennstrich (`&shy;`, U+00AD) an der Fuge: Bei 320 px
 * und 200 % Schrift passt das Wort im Hinweis nicht in eine Zeile und brach sonst mitten im Wort um
 * („hinterein|ander“, nach dem Merge mit INT-46 „hintereinande|r“).
 */
export function SeriesRuleNotice({ className }: { className?: string }) {
  return (
    <Notice className={className}>
      Bei Serien gilt: Checkst du an zwei Terminen hinter&shy;einander nicht ein, storniert die App
      die übrigen Termine, damit der Raum für andere frei wird.
    </Notice>
  );
}
