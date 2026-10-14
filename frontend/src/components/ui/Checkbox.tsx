import { Check } from 'lucide-react';
import { forwardRef, type InputHTMLAttributes, type ReactNode } from 'react';
import { cn } from '@/lib/cn';

export interface CheckboxProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label: ReactNode;
  /**
   * `row`: Kästchen mit Text daneben. `chip`: kompakte Auswahl für Mehrfachfilter (Tags); der
   * Haken zeigt die Auswahl zusätzlich zur Farbe.
   */
  variant?: 'row' | 'chip';
}

/**
 * Ankreuzfeld auf Basis des nativen `<input type="checkbox">`: Leertaste, Formulare und
 * Screenreader funktionieren ohne Zutun. Das Eingabefeld selbst ist unsichtbar, der Fokusring
 * liegt auf der ganzen Beschriftung. Fläche mindestens 44 px hoch.
 */
export const Checkbox = forwardRef<HTMLInputElement, CheckboxProps>(function Checkbox(
  { label, variant = 'row', className, ...rest },
  ref,
) {
  return (
    <label
      className={cn(
        'pressable inline-flex min-h-11 cursor-pointer items-center select-none',
        'has-[:focus-visible]:outline-[3px] has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-focus',
        variant === 'row' && 'group gap-3 rounded-control text-base text-ink',
        variant === 'chip' &&
          'group gap-1.5 rounded-control border border-line-strong bg-surface px-3 text-sm font-medium text-ink transition-[border-color] duration-fast ease-out-strong hover:border-ink-3 has-[:checked]:border-accent has-[:checked]:bg-accent-soft has-[:checked]:text-accent',
        className,
      )}
    >
      <input ref={ref} type="checkbox" className="peer sr-only" {...rest} />
      {variant === 'row' ? (
        <span
          className="grid size-6 shrink-0 place-items-center rounded-block border border-line-strong bg-surface text-on-accent transition-[background-color,border-color] duration-fast ease-out-strong peer-checked:border-accent peer-checked:bg-accent"
          aria-hidden="true"
        >
          <Check className="size-4 opacity-0 group-has-[:checked]:opacity-100" strokeWidth={3} />
        </span>
      ) : (
        <Check className="hidden size-4 shrink-0 group-has-[:checked]:block" aria-hidden />
      )}
      {label}
    </label>
  );
});
