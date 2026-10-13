import { forwardRef, type ButtonHTMLAttributes } from 'react';
import { cn } from '@/lib/cn';

export interface ToggleButtonProps extends Omit<
  ButtonHTMLAttributes<HTMLButtonElement>,
  'aria-pressed'
> {
  /** Ob die Schaltfläche gewählt ist; steht als aria-pressed am Element. */
  pressed: boolean;
  fullWidth?: boolean;
  /**
   * Für eine Reihe gleich breiter Umschalter, die sich den Platz teilen (Dauer): fast ohne
   * Innenabstand und ohne Mindestbreite; die Reihe gibt jedem `flex-1`. Eigene Klassen, denn ein
   * `px-0.5` über className gewinnt nicht gegen `px-4`.
   */
  compact?: boolean;
}

/**
 * Umschalter für eine Auswahl aus wenigen Werten (Gebäude, Dauer): gewählt ist die Fläche in `ink`
 * mit heller Schrift, nicht gewählt sieht sie aus wie eine sekundäre Schaltfläche. Der Zustand
 * steht als aria-pressed am Element, die Farbe sagt ihn nur zusätzlich. Mehrere Umschalter stehen
 * in einem Element mit `role="group"` und einem Namen.
 * Eine Wahl, die gerade nicht geht, bekommt `aria-disabled` statt `disabled`: sie bleibt erreichbar
 * und vorlesbar, ist durchgestrichen und reagiert nicht; den Klick fängt die aufrufende Stelle ab.
 */
export const ToggleButton = forwardRef<HTMLButtonElement, ToggleButtonProps>(function ToggleButton(
  { pressed, fullWidth = false, compact = false, className, type, children, ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type ?? 'button'}
      aria-pressed={pressed}
      className={cn(
        'pressable inline-flex h-11 shrink-0 cursor-pointer items-center justify-center rounded-control border text-label font-semibold whitespace-nowrap tnum select-none',
        compact ? 'min-w-0 px-0.5' : 'min-w-11 px-4',
        // Im Kontrastmodus (forced-colors) ersetzt der Browser Füllung und Schrift: gewählt und
        // nicht gewählt sähen gleich aus. Die gewählte Fläche nimmt deshalb die Auswahlfarben des
        // Systems.
        pressed
          ? 'border-ink bg-ink text-surface forced-colors:forced-color-adjust-none forced-colors:border-[color:Highlight] forced-colors:bg-[color:Highlight] forced-colors:text-[color:HighlightText]'
          : 'border-line-strong bg-surface text-ink hover:border-ink-3 hover:bg-surface-2 active:border-ink-3 active:bg-surface-2',
        'disabled:cursor-not-allowed disabled:border-line disabled:bg-surface disabled:text-ink-3 disabled:line-through',
        'aria-disabled:cursor-not-allowed aria-disabled:border-line aria-disabled:bg-surface aria-disabled:text-ink-3 aria-disabled:line-through',
        fullWidth && 'w-full',
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  );
});
