import { cn } from '@/lib/cn';

/**
 * Platzhalter beim Laden. Pulsiert sanft; bei reduzierter Bewegung statisch. In der Farbe der
 * Haarlinie: die ruhige Fläche wäre auf dem weißen Grund kaum zu sehen. Nie breiter als sein Platz:
 * Breiten in rem wachsen mit der Schrift (`w-40` sind bei 200 % 320 px, im Sheet „Buchung bestätigt“
 * bei 320 px ragte der Platzhalter des Zugangs 20 px hinaus, INT-46).
 */
export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn('max-w-full animate-pulse-soft rounded-control bg-line', className)}
    />
  );
}
