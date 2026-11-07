import { FlaskConical } from 'lucide-react';
import { cn } from '@/lib/cn';

/**
 * Kleines Schild „Simulation“ für Teile des Prototyps, die im Betrieb ein anderes System erledigt
 * (Standort aus dem MCI-Intranet, INT-29). Wie ein Hinweisschild im Leitsystem: umrandet in
 * `line-strong`, Text in `ink-2`, keine Farbe, keine Pille, keine Großbuchstaben. Zeichen und Wort
 * tragen die Bedeutung; im Kontrastmodus bleibt der Rahmen.
 */
export function SimulationBadge({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex h-6 shrink-0 items-center gap-1 rounded-control border border-line-strong px-1.5 text-meta font-semibold text-ink-2',
        className,
      )}
    >
      <FlaskConical className="size-3.5" aria-hidden />
      Simulation
    </span>
  );
}
