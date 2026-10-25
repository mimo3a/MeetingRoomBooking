import * as Label from '@radix-ui/react-label';
import { forwardRef, useId, type ReactNode, type TextareaHTMLAttributes } from 'react';
import { cn } from '@/lib/cn';

export interface TextAreaFieldProps extends Omit<
  TextareaHTMLAttributes<HTMLTextAreaElement>,
  'id'
> {
  label: string;
  /** Hängt ein gedämpftes „(optional)“ an die Beschriftung. */
  optional?: boolean;
  /** Erläuterung unter dem Feld, per aria-describedby verknüpft. */
  hint?: ReactNode;
  /** Fehlertext; setzt aria-invalid und wird per aria-describedby vorgelesen (wie `TextField`). */
  error?: ReactNode;
  id?: string;
}

/**
 * Mehrzeiliges Textfeld für längere Hinweise (Abholhinweis zum Schlüssel). Gebaut wie `TextField`:
 * Beschriftung darüber, Hinweis und Fehler darunter, Rahmen in `line-strong`, Schrift 16 px. Drei
 * Zeilen hoch, wächst nur nach unten, wenn man es zieht.
 */
export const TextAreaField = forwardRef<HTMLTextAreaElement, TextAreaFieldProps>(
  function TextAreaField(
    { label, optional = false, hint, error, id: idProp, className, required, rows = 3, ...rest },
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
          {optional && !required && <span className="font-normal text-ink-2"> (optional)</span>}
        </Label.Root>
        <textarea
          ref={ref}
          id={id}
          rows={rows}
          required={required}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy || undefined}
          className={cn(
            'min-h-24 w-full resize-y rounded-control border bg-surface px-3 py-2.5 text-base text-ink placeholder:text-ink-3',
            'transition-[border-color] duration-fast ease-out-strong',
            error
              ? 'border-danger'
              : 'border-line-strong hover:border-ink-3 focus-visible:border-focus',
          )}
          {...rest}
        />
        {hint && (
          <p id={hintId} className="text-meta text-ink-2">
            {hint}
          </p>
        )}
        {error && (
          <p id={errorId} className="text-sm font-medium text-danger">
            {error}
          </p>
        )}
      </div>
    );
  },
);
