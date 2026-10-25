import { CircleAlert, Info } from 'lucide-react';
import { type HTMLAttributes, type ReactNode } from 'react';
import { cn } from '@/lib/cn';

export interface NoticeProps extends HTMLAttributes<HTMLParagraphElement> {
  /** `info`: ruhiger Hinweis. `danger`: etwas hat nicht geklappt. */
  variant?: 'info' | 'danger';
  /** Ersetzt das Standard-Icon der Variante. */
  icon?: ReactNode;
}

// Der Text steht in beiden Varianten in `ink`: die Fläche und das Icon zeigen, worum es geht.
const variantClasses = {
  info: { panel: 'bg-surface-2', icon: 'text-ink-2' },
  danger: { panel: 'bg-danger-soft font-medium', icon: 'text-danger' },
};

/**
 * Hinweis innerhalb einer Seite oder eines Formulars, der nicht an einem einzelnen Feld hängt:
 * eine ruhige Fläche mit Icon und Text, ohne Rahmen. Icon und Text tragen die Bedeutung, die Farbe
 * nur zusätzlich. Die Rolle setzt die aufrufende Stelle: `role="alert"` für Fehler,
 * `role="status"` für ruhige Hinweise.
 */
export function Notice({ variant = 'info', icon, className, children, ...rest }: NoticeProps) {
  const Icon = variant === 'danger' ? CircleAlert : Info;
  const classes = variantClasses[variant];
  return (
    <p
      className={cn(
        // Hinweise nennen oft Namen (Gebäude, Raum): lange ohne Leerzeichen brechen um
        'flex items-start gap-2.5 rounded-card p-3.5 text-label text-ink wrap-anywhere',
        classes.panel,
        className,
      )}
      {...rest}
    >
      <span className={cn('mt-px shrink-0', classes.icon)} aria-hidden="true">
        {icon ?? <Icon className="size-4.5" />}
      </span>
      <span>{children}</span>
    </p>
  );
}
