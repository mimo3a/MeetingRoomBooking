import { forwardRef, useId, type InputHTMLAttributes, type ReactNode } from 'react';
import { cn } from '@/lib/cn';

export interface RadioProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label: ReactNode;
  /** Kurzer Satz unter der Beschriftung, etwa was die Wahl bewirkt; hängt per `aria-describedby` am Feld. */
  hint?: ReactNode;
}

/**
 * Eine Wahl aus einer Gruppe (`name` gleich, in einem `fieldset` mit `legend`): natives
 * `<input type="radio">` in MCI-Blau (`accent-color`), daneben Beschriftung und Hinweis. Pfeiltasten,
 * Leertaste, Formulare und Screenreader funktionieren ohne Zutun; im Kontrastmodus zeichnet der
 * Browser das Feld in Systemfarben. Wie beim `Checkbox` liegt der Fokusrahmen um die ganze Zeile,
 * die Fläche ist mindestens 44 px hoch, und ein Tipp auf den Text wählt.
 */
export const Radio = forwardRef<HTMLInputElement, RadioProps>(function Radio(
  { label, hint, className, id, ...rest },
  ref,
) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const labelId = `${inputId}-label`;
  const hintId = `${inputId}-hint`;
  return (
    <label
      htmlFor={inputId}
      className={cn(
        'relative flex min-h-11 cursor-pointer items-start gap-3 rounded-control py-2.5 select-none',
        'has-[:focus-visible]:outline-[3px] has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-focus',
        className,
      )}
    >
      {/* Der Rahmen gehört der Zeile (oben), nicht dem kleinen Kreis; `scroll-m-2` lässt ihm Platz */}
      <input
        ref={ref}
        id={inputId}
        type="radio"
        // Der Name ist nur die Beschriftung; die Zeile umschließt auch den Hinweis (ein Tipp darauf
        // wählt ebenfalls), der soll aber Beschreibung bleiben und nicht im Namen landen
        aria-labelledby={labelId}
        aria-describedby={hint ? hintId : undefined}
        className="mt-0.5 size-5 shrink-0 cursor-pointer scroll-m-2 focus-visible:outline-none"
        {...rest}
      />
      <span className="flex min-w-0 flex-col gap-0.5">
        <span id={labelId} className="text-base text-ink wrap-anywhere">
          {label}
        </span>
        {hint && (
          <span id={hintId} className="tnum text-meta text-ink-2">
            {hint}
          </span>
        )}
      </span>
    </label>
  );
});
