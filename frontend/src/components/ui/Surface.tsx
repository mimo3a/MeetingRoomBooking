import { forwardRef, type HTMLAttributes } from 'react';
import { cn } from '@/lib/cn';

export interface SurfaceProps extends HTMLAttributes<HTMLDivElement> {
  /** `card`: weiße Fläche mit Haarlinie für das eine Objekt im Fokus. `inset`: ruhige Fläche ohne Rand. */
  variant?: 'card' | 'inset';
  padding?: 'none' | 'sm' | 'md' | 'lg';
}

const paddings = { none: '', sm: 'p-3', md: 'p-4', lg: 'p-5 sm:p-6' };

/**
 * Fläche. Listen sind Zeilen mit Haarlinien, keine Karten: eine umrandete Fläche bekommt nur das
 * eine Objekt, um das es auf einem Bildschirm geht (die nächste Buchung, das Buchungsformular).
 * Kein Schatten; Schatten bleiben schwebenden Ebenen (Sheet, Dialog, Toast) vorbehalten.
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
