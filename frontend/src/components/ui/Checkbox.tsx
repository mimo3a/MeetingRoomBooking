import { Check } from 'lucide-react';
import { forwardRef, type InputHTMLAttributes, type ReactNode } from 'react';
import { cn } from '@/lib/cn';

export interface CheckboxProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label: ReactNode;
  /**
   * `row`: Kästchen mit Text daneben. `chip`: kompakte Auswahl für Mehrfachfilter (Tags); gewählt
   * wie jeder Umschalter eine Fläche in `ink`, dazu ein Haken als zweites Merkmal.
   */
  variant?: 'row' | 'chip';
}

/**
 * Ankreuzfeld auf Basis des nativen `<input type="checkbox">`: Leertaste, Formulare und
 * Screenreader funktionieren ohne Zutun. Das Eingabefeld selbst ist unsichtbar, der Fokusring
 * liegt auf der ganzen Beschriftung. Fläche mindestens 44 px hoch.
 *
 * Das unsichtbare Feld liegt deckungsgleich über der ganzen Beschriftung (`absolute inset-0` in
 * der `relative` Beschriftung), nicht als 1-px-Punkt (`sr-only`): Bekommt es den Fokus, scrollt
 * der Browser so die ganze Beschriftung samt Fokusring ins Bild. Als `sr-only` ohne `relative`
 * hing es am nächsten positionierten Vorfahren außerhalb des scrollenden Bereichs; in einem Sheet
 * scrollte dann nichts mit, und das Kästchen blieb unter der Fußzeile oder unter dem Rand des
 * Bildschirms (Bug INT-67, WCAG 2.4.11).
 */
export const Checkbox = forwardRef<HTMLInputElement, CheckboxProps>(function Checkbox(
  { label, variant = 'row', className, ...rest },
  ref,
) {
  return (
    <label
      className={cn(
        'pressable relative inline-flex min-h-11 cursor-pointer items-center select-none',
        'has-[:focus-visible]:outline-[3px] has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-focus',
        variant === 'row' && 'group gap-3 rounded-control text-base text-ink',
        // `wrap-anywhere` und `min-w-0`: Ein langer Tag ohne Leerzeichen bricht im Chip um, statt
        // ihn breiter als die Filterspalte oder das Sheet zu machen (Bug INT-77)
        variant === 'chip' &&
          'group max-w-full min-w-0 gap-1.5 rounded-control border border-line-strong bg-surface px-3 py-2 text-left text-sm font-medium wrap-anywhere text-ink transition-[border-color] duration-fast ease-out-strong hover:border-ink-3 has-[:checked]:border-ink has-[:checked]:bg-ink has-[:checked]:text-surface',
        // Gewählt im Kontrastmodus die Auswahlfarben des Systems wie beim `ToggleButton`, und zwar
        // ohne Anpassung durch den Browser: sonst legt er hinter den Text eine Fläche in `Canvas`,
        // und `HighlightText` darauf ist unsichtbar (schwarz auf schwarz). Der Fokusrahmen nimmt
        // dann `Highlight`, das Blau der App wäre auf dem dunklen Grund kaum zu sehen.
        variant === 'chip' &&
          'forced-colors:has-[:checked]:border-[color:Highlight] forced-colors:has-[:checked]:bg-[color:Highlight] forced-colors:has-[:checked]:text-[color:HighlightText] forced-colors:has-[:checked]:forced-color-adjust-none forced-colors:has-[:checked]:has-[:focus-visible]:outline-[color:Highlight]',
        className,
      )}
    >
      <input
        ref={ref}
        type="checkbox"
        // `scroll-m-2`: Platz für den Fokusring (3 px, 2 px Abstand), wenn der Browser scrollt
        className="peer absolute inset-0 size-full cursor-pointer scroll-m-2 opacity-0"
        {...rest}
      />
      {variant === 'row' ? (
        <span
          className="grid size-6 shrink-0 place-items-center rounded-block border border-line-strong bg-surface text-on-accent transition-[background-color,border-color] duration-fast ease-out-strong peer-checked:border-accent peer-checked:bg-accent"
          aria-hidden="true"
        >
          <Check className="size-4 opacity-0 group-has-[:checked]:opacity-100" strokeWidth={3} />
        </span>
      ) : (
        <Check
          className="hidden size-3 shrink-0 group-has-[:checked]:block"
          strokeWidth={3}
          aria-hidden
        />
      )}
      {label}
    </label>
  );
});
