import { cn } from '@/lib/cn';

/** Platzhalter beim Laden. Pulsiert sanft; bei reduzierter Bewegung statisch. */
export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn('animate-pulse-soft rounded-control bg-surface-2', className)}
    />
  );
}
