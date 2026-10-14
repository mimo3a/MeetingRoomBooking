import { UserRound } from 'lucide-react';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { cn } from '@/lib/cn';
import { kindWord } from '@/timeline/labels';
import type { BlockKind } from '@/timeline/slots';

/**
 * Zeichen im Block, damit die Art nicht nur an der Farbe hängt: belegt ganz gefüllt, reserviert
 * halb (wie `StatusBadge`), die eigene Buchung eine Person. Vorbei bleibt ohne Zeichen; grau ist
 * deutlich heller als die anderen Blöcke.
 */
export function KindGlyph({ kind }: { kind: BlockKind }) {
  if (kind === 'past') return null;
  if (kind === 'mine') {
    return <UserRound className="size-3.5 shrink-0" strokeWidth={2.25} aria-hidden />;
  }
  return (
    <svg
      className="size-3 shrink-0"
      viewBox="0 0 14 14"
      aria-hidden="true"
      data-glyph={kind === 'occupied' ? 'full' : 'half'}
    >
      <circle
        cx="7"
        cy="7"
        r="6"
        fill={kind === 'occupied' ? 'currentColor' : 'none'}
        stroke="currentColor"
        strokeWidth="2"
      />
      {kind === 'reserved' && <path d="M7 1a6 6 0 0 0 0 12z" fill="currentColor" />}
    </svg>
  );
}

/**
 * Status einer Zeile in der Liste: frei, reserviert und belegt wie überall mit `StatusBadge`
 * (Zeichen und Wort), die eigene Buchung blau, Vergangenes gedämpft.
 */
export function EntryStatus({ kind }: { kind: BlockKind | 'free' }) {
  if (kind === 'free') return <StatusBadge status="FREE" size="sm" />;
  if (kind === 'reserved') return <StatusBadge status="RESERVED" size="sm" />;
  if (kind === 'occupied') return <StatusBadge status="OCCUPIED" size="sm" />;
  return (
    <span className="inline-flex items-center gap-2">
      <span
        aria-hidden="true"
        className={cn(
          'size-3 shrink-0 rounded-block forced-color-adjust-none',
          kind === 'mine' ? 'bg-accent' : 'bg-past',
        )}
      />
      <span className={cn('text-sm font-semibold', kind === 'mine' ? 'text-accent' : 'text-ink-2')}>
        {kindWord[kind]}
      </span>
    </span>
  );
}

const legend: { label: string; swatch: string }[] = [
  { label: 'Frei', swatch: 'border border-line bg-surface-2' },
  { label: 'Reserviert', swatch: 'hatch' },
  { label: 'Belegt', swatch: 'bg-occupied-solid' },
  { label: 'Deine Buchung', swatch: 'bg-accent' },
  { label: 'Vorbei', swatch: 'bg-past' },
];

/** Sichtbare Legende zum Raster: was Fläche, Schraffur, Farbe und Linie bedeuten. */
export function TimelineLegend({ showNow, showClosed }: { showNow: boolean; showClosed: boolean }) {
  return (
    <ul
      aria-label="Legende"
      className="flex flex-wrap items-center gap-x-5 gap-y-2 text-meta text-ink-2"
    >
      {legend.map(({ label, swatch }) => (
        <li key={label} className="flex items-center gap-2">
          <span
            aria-hidden="true"
            className={cn('h-3 w-7 rounded-block forced-color-adjust-none', swatch)}
          />
          {label}
        </li>
      ))}
      {showClosed && (
        <li className="flex items-center gap-2">
          <span
            aria-hidden="true"
            className="h-3 w-7 rounded-block border border-line bg-surface"
          />
          Geschlossen
        </li>
      )}
      {showNow && (
        <li className="flex items-center gap-2">
          <span aria-hidden="true" className="h-4 w-0.5 bg-accent forced-color-adjust-none" />
          Jetzt
        </li>
      )}
    </ul>
  );
}
