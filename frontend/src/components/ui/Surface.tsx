import { forwardRef, type HTMLAttributes } from 'react';
import { cn } from '@/lib/cn';

export interface SurfaceProps extends HTMLAttributes<HTMLDivElement> {
  /** `card`: eigenständige Fläche mit Rand. `inset`: vertiefte Fläche ohne Rand, für Gruppen. */
  variant?: 'card' | 'inset';
  padding?: 'none' | 'sm' | 'md' | 'lg';
}

const paddings = { none: '', sm: 'p-3', md: 'p-4', lg: 'p-5 sm:p-6' };

/**
 * Fläche. Tiefe entsteht über Flächenstufen und eine 1-px-Linie, nicht über Schatten; Schatten
 * bleiben schwebenden Ebenen (Sheet, Dialog, Toast) vorbehalten.
 */
export const Surface = forwardRef<HTMLDivElement, SurfaceProps>(function Surface(
  { variant = 'card', padding = 'md', className, ...rest },
  ref,
) {
  return (
    <div
      ref={ref}
      className={cn(
        'rounded-card',
        variant === 'card' && 'border border-line bg-surface',
        variant === 'inset' && 'bg-surface-2',
        paddings[padding],
        className,
      )}
      {...rest}
    />
  );
});
