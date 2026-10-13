import { Slot } from '@radix-ui/react-slot';
import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { Spinner } from '@/components/ui/Spinner';
import { cn } from '@/lib/cn';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Zeigt einen Spinner, blockiert Klicks und hält die Breite stabil. */
  loading?: boolean;
  /** Text, der während des Ladens für Screenreader gilt, z. B. „Wird angemeldet“. */
  loadingLabel?: string;
  fullWidth?: boolean;
  /** Rendert das Kind als Button (z. B. ein `<Link>`), statt ein eigenes `<button>` zu erzeugen. */
  asChild?: boolean;
  leadingIcon?: ReactNode;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary: 'bg-accent text-on-accent hover:bg-accent-hover',
  secondary: 'bg-surface text-ink border border-line-strong hover:bg-surface-2',
  ghost: 'bg-transparent text-ink hover:bg-surface-2',
  danger: 'bg-danger text-on-danger hover:brightness-95',
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: 'h-9 px-3 text-sm gap-1.5',
  md: 'h-11 px-4 text-base gap-2',
  lg: 'h-13 px-5 text-lg gap-2.5',
};

/**
 * Schaltfläche. Reagiert auf pointer-down (`:active` skaliert auf 0,97), nicht erst beim Loslassen.
 * Im Ladezustand bleibt die Breite stabil: Inhalt und Spinner liegen im selben Grid-Feld,
 * der Inhalt wird leicht unscharf und blass statt zu verschwinden.
 */
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  {
    variant = 'primary',
    size = 'md',
    loading = false,
    loadingLabel,
    fullWidth = false,
    asChild = false,
    leadingIcon,
    className,
    children,
    disabled,
    type,
    ...rest
  },
  ref,
) {
  const isDisabled = disabled || loading;
  const classes = cn(
    'pressable relative inline-grid shrink-0 cursor-pointer select-none place-items-center rounded-control font-medium whitespace-nowrap',
    'transition-[background-color,color,transform,filter] duration-fast ease-out-strong',
    'disabled:cursor-not-allowed disabled:border-transparent disabled:bg-surface-2 disabled:text-ink-3 aria-disabled:cursor-not-allowed',
    variantClasses[variant],
    sizeClasses[size],
    fullWidth && 'w-full',
    className,
  );

  // Als Kind (z. B. Link): nur Aussehen übernehmen, kein Ladezustand.
  if (asChild) {
    return (
      <Slot ref={ref} className={classes} aria-disabled={isDisabled || undefined} {...rest}>
        {children}
      </Slot>
    );
  }

  return (
    <button
      ref={ref}
      type={type ?? 'button'}
      aria-busy={loading || undefined}
      disabled={isDisabled}
      data-loading={loading || undefined}
      className={classes}
      {...rest}
    >
      <span
        className={cn(
          'col-start-1 row-start-1 inline-flex items-center justify-center gap-[inherit]',
          'transition-[opacity,filter] duration-base ease-out-strong',
          loading && 'opacity-40 blur-[2px]',
        )}
        aria-hidden={loading || undefined}
      >
        {leadingIcon}
        {children}
      </span>
      {loading && (
        <span className="col-start-1 row-start-1 inline-flex items-center">
          <Spinner label={loadingLabel ?? 'Wird geladen'} size={size === 'sm' ? 14 : 18} />
        </span>
      )}
    </button>
  );
});
