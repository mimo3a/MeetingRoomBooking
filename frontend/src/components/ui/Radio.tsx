import { forwardRef, useId, type InputHTMLAttributes, type ReactNode } from 'react';
import { cn } from '@/lib/cn';

export interface RadioProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label: ReactNode;
  /** Kurzer Satz unter der Beschriftung, etwa was die Wahl bewirkt; hängt per `aria-describedby` am Feld. */
  hint?: ReactNode;
}

/**
 * Eine Wahl aus einer Gruppe (`name` gleich, in einem `fieldset` mit `legend`): natives
 * `<input type="radio">`, daneben Beschriftung und Hinweis. Pfeiltasten, Leertaste, Formulare und
 * Screenreader funktionieren ohne Zutun. Wie beim `Checkbox` liegt der Fokusrahmen um die ganze
 * Zeile, die Fläche ist mindestens 44 px hoch, und ein Tipp auf den Text wählt.
 *
 * Wie beim `Checkbox` liegt das unsichtbare Feld deckungsgleich über der ganzen Zeile (`absolute
 * inset-0` in der `relative` Beschriftung), der Kreis daneben ist nur gezeichnet. Bekommt das Feld
 * den Fokus (Tab, Pfeiltasten), scrollt der Browser so die ganze Zeile samt Hinweis und Fokusrahmen
 * ins Bild. Als sichtbarer kleiner Kreis scrollte nur er: In einem Sheet am Handy (320 px) blieben
 * Hinweis und Rahmen der letzten Wahl unter der Fußzeile (wie Bug INT-67, WCAG 2.4.11).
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
        'group/radio relative flex min-h-11 cursor-pointer items-start gap-3 rounded-control py-2.5 select-none',
        'has-[:focus-visible]:outline-[3px] has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-focus',
        className,
      )}
    >
      {/* Der Rahmen gehört der Zeile (oben), nicht dem Feld; `scroll-m-2` lässt ihm Platz */}
      <input
        ref={ref}
        id={inputId}
        type="radio"
        // Der Name ist nur die Beschriftung; die Zeile umschließt auch den Hinweis (ein Tipp darauf
        // wählt ebenfalls), der soll aber Beschreibung bleiben und nicht im Namen landen
        aria-labelledby={labelId}
        aria-describedby={hint ? hintId : undefined}
        className="peer absolute inset-0 size-full cursor-pointer scroll-m-2 opacity-0"
        {...rest}
      />
      {/* Der Kreis: gewählt Rand und Punkt in MCI-Blau. Im Kontrastmodus setzt der Browser den
          Rand in Systemfarben; der Punkt behält seine Fläche in `CanvasText`, sonst wäre er weg */}
      <span
        aria-hidden="true"
        className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full border-2 border-line-strong bg-surface transition-[border-color] duration-fast ease-out-strong peer-checked:border-accent"
      >
        <span className="size-2.5 rounded-full bg-accent opacity-0 transition-opacity duration-fast ease-out-strong group-has-[:checked]/radio:opacity-100 forced-colors:bg-[CanvasText] forced-colors:forced-color-adjust-none" />
      </span>
      <span className="flex min-w-0 flex-col gap-0.5">
        <span id={labelId} className="text-base text-ink wrap-anywhere">
          {label}
        </span>
        {/* Der Hinweis nennt oft einen Namen aus den Daten (Gebäude): lange brechen um */}
        {hint && (
          <span id={hintId} className="tnum text-meta text-ink-2 wrap-anywhere">
            {hint}
          </span>
        )}
      </span>
    </label>
  );
});
