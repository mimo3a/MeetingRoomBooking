import * as Label from '@radix-ui/react-label';
import { forwardRef, useId, type InputHTMLAttributes, type ReactNode } from 'react';
import { cn } from '@/lib/cn';

export interface TextFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'id'> {
  label: string;
  /** Erläuterung unter dem Feld, wird per aria-describedby verknüpft. */
  hint?: ReactNode;
  /** Fehlertext; setzt aria-invalid und wird per aria-describedby vorgelesen. */
  error?: ReactNode;
  /** Element rechts im Feld, z. B. Schalter „Passwort anzeigen“. */
  trailing?: ReactNode;
  id?: string;
}

/**
 * Eingabefeld mit Beschriftung, Hinweis und Fehler. Schriftgröße mindestens 16 px, damit iOS beim
 * Fokus nicht zoomt. Fehler stehen im Dokument nach dem Feld, Screenreader bekommen sie über
 * aria-describedby und role="alert" sofort mit.
 */
export const TextField = forwardRef<HTMLInputElement, TextFieldProps>(function TextField(
  { label, hint, error, trailing, id: idProp, className, required, ...rest },
  ref,
) {
  const autoId = useId();
  const id = idProp ?? autoId;
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const describedBy = [hint ? hintId : null, error ? errorId : null].filter(Boolean).join(' ');

  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <Label.Root htmlFor={id} className="text-sm font-medium text-ink">
        {label}
        {required && (
          <span className="text-ink-3" aria-hidden="true">
            {' '}
            *
          </span>
        )}
      </Label.Root>
      <div className="relative">
        <input
          ref={ref}
          id={id}
          required={required}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy || undefined}
          className={cn(
            'h-12 w-full rounded-control border bg-surface px-3.5 text-base text-ink placeholder:text-ink-3',
            'transition-[border-color,box-shadow] duration-fast ease-out-strong',
            'focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-focus/40 focus-visible:border-focus',
            error ? 'border-danger' : 'border-line-strong hover:border-ink-3',
            trailing && 'pr-12',
          )}
          {...rest}
        />
        {trailing && (
          <div className="absolute inset-y-0 right-1.5 flex items-center">{trailing}</div>
        )}
      </div>
      {hint && (
        <p id={hintId} className="text-sm text-ink-2">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} role="alert" className="text-sm font-medium text-danger">
          {error}
        </p>
      )}
    </div>
  );
});
