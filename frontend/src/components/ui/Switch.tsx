import { forwardRef, type ButtonHTMLAttributes, type MouseEvent } from 'react';
import { cn } from '@/lib/cn';

export interface SwitchProps extends Omit<
  ButtonHTMLAttributes<HTMLButtonElement>,
  'role' | 'aria-checked' | 'onChange' | 'type' | 'disabled'
> {
  /** An oder aus; steht als `aria-checked` am Element. */
  checked: boolean;
  /** Neuer Wert nach einem Klick (Maus, Leertaste, Enter). Nicht bei `disabled` oder `busy`. */
  onCheckedChange: (checked: boolean) => void;
  /** Sichtbarer Zustand neben dem Schieber; Standard „An“ und „Aus“. */
  labels?: { on: string; off: string };
  /**
   * Gerade nicht schaltbar: bleibt erreichbar und vorlesbar (`aria-disabled` statt `disabled`),
   * sieht gedämpft aus und reagiert nicht. Den Grund nennt die aufrufende Stelle daneben.
   */
  disabled?: boolean;
  /** Eine Änderung ist unterwegs: Klicks werden ignoriert, das Aussehen bleibt (`aria-busy`). */
  busy?: boolean;
}

/**
 * Schalter für einen Zustand, der sofort gilt (Lüftung an oder aus), nach dem Muster „Switch“ der
 * WAI-ARIA Authoring Practices: eine Schaltfläche mit `role="switch"` und `aria-checked`, bedient
 * mit Klick, Leertaste oder Enter. Den Namen gibt die aufrufende Stelle mit `aria-labelledby` (die
 * sichtbare Beschriftung daneben) oder `aria-label`; das Wort „An“/„Aus“ im Schalter ist nur
 * sichtbar, vorgelesen wird der Zustand über `aria-checked`. Farbe ist nie das einzige Merkmal:
 * Wort und Lage des Schiebers sagen dasselbe.
 *
 * Gestaltet wie die übrigen Umschalter im Leitsystem: an ist die Fläche in `ink` mit hellem
 * Schieber, aus ein weißes Feld mit Rahmen in `line-strong`. Eckig mit 4 px Radius wie alle
 * Bedienelemente (keine Pille: rund ist nur das Statuszeichen). Der Schieber gleitet in 160 ms,
 * bei reduzierter Bewegung springt er. Trefferfläche mindestens 44 px hoch.
 */
export const Switch = forwardRef<HTMLButtonElement, SwitchProps>(function Switch(
  {
    checked,
    onCheckedChange,
    labels = { on: 'An', off: 'Aus' },
    disabled = false,
    busy = false,
    className,
    onClick,
    ...rest
  },
  ref,
) {
  function click(event: MouseEvent<HTMLButtonElement>) {
    onClick?.(event);
    if (event.defaultPrevented || disabled || busy) return;
    onCheckedChange(!checked);
  }

  return (
    <button
      ref={ref}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-disabled={disabled || undefined}
      aria-busy={busy || undefined}
      onClick={click}
      className={cn(
        'pressable group inline-flex min-h-11 shrink-0 cursor-pointer items-center gap-2.5 rounded-control px-1 text-label font-semibold text-ink select-none',
        'aria-disabled:cursor-not-allowed aria-disabled:text-ink-3',
        className,
      )}
      {...rest}
    >
      <span
        aria-hidden="true"
        className={cn(
          'relative inline-flex h-6 w-10.5 shrink-0 items-center rounded-control border transition-[background-color,border-color] duration-fast ease-out-strong',
          checked ? 'border-ink bg-ink' : 'border-line-strong bg-surface',
          // Gesperrt: Haarlinie auf Weiß, wie eine gesperrte Schaltfläche (`line-strong` auf
          // `surface-2` gibt tokens.md nicht frei)
          'group-aria-disabled:border-line group-aria-disabled:bg-surface',
          // Im Kontrastmodus ersetzt der Browser Fläche und Rahmen: an und aus sähen gleich aus.
          // Beide nehmen deshalb ausdrücklich Farben des Systems, an die Auswahlfarben
          'forced-colors:forced-color-adjust-none',
          checked
            ? 'forced-colors:border-[color:Highlight] forced-colors:bg-[color:Highlight]'
            : 'forced-colors:border-[color:CanvasText] forced-colors:bg-[color:Canvas]',
          'forced-colors:group-aria-disabled:border-[color:GrayText] forced-colors:group-aria-disabled:bg-[color:Canvas]',
        )}
      >
        <span
          className={cn(
            'absolute top-[3px] left-[3px] size-4 rounded-block transition-transform duration-fast ease-out-strong motion-reduce:transition-none',
            checked ? 'translate-x-4.5 bg-surface' : 'translate-x-0 bg-ink-2',
            'group-aria-disabled:bg-line-strong',
            'forced-colors:forced-color-adjust-none',
            checked
              ? 'forced-colors:bg-[color:HighlightText]'
              : 'forced-colors:bg-[color:CanvasText]',
            'forced-colors:group-aria-disabled:bg-[color:GrayText]',
          )}
        />
      </span>
      <span aria-hidden="true" className="tnum min-w-7 text-left">
        {checked ? labels.on : labels.off}
      </span>
    </button>
  );
});
