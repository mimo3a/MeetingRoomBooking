import { CircleAlert, Info } from 'lucide-react';
import { type HTMLAttributes, type ReactNode } from 'react';
import { cn } from '@/lib/cn';

export interface NoticeProps extends HTMLAttributes<HTMLParagraphElement> {
  /** `info`: ruhiger Hinweis. `danger`: etwas hat nicht geklappt. */
  variant?: 'info' | 'danger';
  /** Ersetzt das Standard-Icon der Variante. */
  icon?: ReactNode;
}

const variantClasses = {
  info: 'bg-surface-2 text-ink',
  danger: 'bg-danger-soft font-medium text-danger',
};

/**
 * Hinweis innerhalb einer Seite oder eines Formulars, der nicht an einem einzelnen Feld hängt.
 * Icon und Text tragen die Bedeutung, die Farbe nur zusätzlich. Die Rolle setzt die aufrufende
 * Stelle: `role="alert"` für Fehler, `role="status"` für ruhige Hinweise.
 */
export function Notice({ variant = 'info', icon, className, children, ...rest }: NoticeProps) {
  const Icon = variant === 'danger' ? CircleAlert : Info;
  return (
    <p
      className={cn(
        'flex items-start gap-2 rounded-card p-3 text-sm',
        variantClasses[variant],
        className,
      )}
      {...rest}
    >
      <span className="mt-0.5 shrink-0" aria-hidden="true">
        {icon ?? <Icon className="size-4" />}
      </span>
      <span>{children}</span>
    </p>
  );
}
