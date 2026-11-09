import { Clock, UserRound } from 'lucide-react';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { cn } from '@/lib/cn';
import { blockClasses, blockTextClasses } from '@/timeline/kindStyles';
import { kindWord, noLongerText, soonText, soonWord } from '@/timeline/labels';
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
 * Zeichen für freie Zeit, die der Mindestvorlauf noch sperrt (INT-29): eine Uhr, im Raster auf den
 * Punkten (`lead-dots`), in Liste und Legende neben dem Wort.
 */
export function SoonGlyph({ className }: { className?: string }) {
  return <Clock className={cn('size-3.5 shrink-0', className)} strokeWidth={2.25} aria-hidden />;
}

/**
 * Status einer Zeile in der Liste: frei, reserviert und belegt wie überall mit `StatusBadge`
 * (Zeichen und Wort), die eigene Buchung blau, Vergangenes gedämpft. Freie Zeit vor dem frühesten
 * Beginn (`tooSoon`) nennt mit einer Uhr, ab wann sie buchbar ist („Erst ab 11:00 buchbar“), oder
 * dass an diesem Tag nichts mehr geht.
 */
export function EntryStatus({
  kind,
  bookableFrom,
  on,
}: {
  kind: BlockKind | 'free' | 'tooSoon';
  /** Bei `tooSoon`: ab wann gebucht werden kann, und der Tag der Zeile (`on`). */
  bookableFrom?: Date;
  on?: Date;
}) {
  if (kind === 'tooSoon') {
    // Ohne frühesten Beginn kommt an diesem Tag nichts Buchbares mehr („An diesem Tag nicht mehr buchbar“)
    const text = bookableFrom ? soonText(bookableFrom, on ?? bookableFrom) : noLongerText;
    return (
      <span className="inline-flex items-center gap-2 text-sm font-semibold text-ink-2">
        <SoonGlyph />
        {/* „Erst ab 11:00 buchbar“: groß am Satzanfang */}
        {text.charAt(0).toUpperCase() + text.slice(1)}
      </span>
    );
  }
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

const legendKinds: BlockKind[] = ['reserved', 'occupied', 'mine', 'past'];

/**
 * Sichtbare Legende zum Raster: was Fläche, Schraffur, Farbe, Zeichen und Linie bedeuten. Die
 * Muster sind kleine Blöcke mit demselben Zeichen wie im Raster; ein schmaler Block zeigt nur das
 * Zeichen, und erst die Legende sagt, welches Wort dazu gehört. Nur, was im Raster vorkommt: eine
 * Legende mit sieben Einträgen brauchte am Handy drei Zeilen.
 */
export function TimelineLegend({
  kinds,
  showFree,
  showSoon = false,
  showNow,
  showClosed,
}: {
  /** Arten von Blöcken, die im Raster vorkommen. */
  kinds: ReadonlySet<BlockKind>;
  showFree: boolean;
  /** Freie Zeit, die der Mindestvorlauf noch sperrt (INT-29). */
  showSoon?: boolean;
  showNow: boolean;
  showClosed: boolean;
}) {
  return (
    <ul
      aria-label="Legende"
      className="flex flex-wrap items-center gap-x-5 gap-y-2 text-meta text-ink-2"
    >
      {/* Rahmen in `line-strong` (3:1): mit der Haarlinie (1,3:1) war das helle Muster unsichtbar */}
      {showFree && (
        <li className="flex items-center gap-2">
          <span
            aria-hidden="true"
            className="h-4 w-7 rounded-block border border-line-strong bg-surface-2 forced-color-adjust-none"
          />
          {kindWord.free}
        </li>
      )}
      {/* Punkte mit Uhr wie im Raster: frei, aber erst nach dem Mindestvorlauf buchbar */}
      {showSoon && (
        <li className="flex items-center gap-2">
          <span
            aria-hidden="true"
            className="lead-dots flex h-4 w-7 items-center justify-center rounded-block border border-line-strong text-ink-2 forced-color-adjust-none"
          >
            <SoonGlyph className="size-3 rounded-block bg-surface-2" />
          </span>
          {soonWord}
        </li>
      )}
      {legendKinds
        .filter((kind) => kinds.has(kind))
        .map((kind) => (
          <li key={kind} className="flex items-center gap-2">
            <span
              aria-hidden="true"
              data-kind={kind}
              className={cn(
                'flex h-4 w-7 items-center rounded-block px-0.5 forced-color-adjust-none',
                blockClasses[kind],
              )}
            >
              <span className={cn('flex rounded-block', blockTextClasses[kind])}>
                <KindGlyph kind={kind} />
              </span>
            </span>
            {kindWord[kind]}
          </li>
        ))}
      {/* Gestrichelt: so unterscheidet sich „geschlossen“ (weiß) auch vom hellen „frei“ */}
      {showClosed && (
        <li className="flex items-center gap-2">
          <span
            aria-hidden="true"
            className="h-4 w-7 rounded-block border border-dashed border-line-strong bg-surface"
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
