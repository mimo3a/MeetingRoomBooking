import { cn } from '@/lib/cn';

/**
 * Platzhalter beim Laden. Pulsiert sanft; bei reduzierter Bewegung statisch. In der Farbe der
 * Haarlinie: die ruhige Fläche wäre auf dem weißen Grund kaum zu sehen.
 */
export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn('animate-pulse-soft rounded-control bg-line', className)}
    />
  );
}
