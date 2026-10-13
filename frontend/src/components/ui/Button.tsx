import { Slot } from '@radix-ui/react-slot';
import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { Spinner } from '@/components/ui/Spinner';
import { cn } from '@/lib/cn';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonBaseProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Zeigt einen Spinner, blockiert Klicks und hält Breite und Aussehen der Variante stabil. */
  loading?: boolean;
  /** Text, der während des Ladens für Screenreader gilt, z. B. „Anmeldung läuft“. */
  loadingLabel?: string;
  fullWidth?: boolean;
  /** Rendert das Kind als Button (z. B. ein `<Link>`), statt ein eigenes `<button>` zu erzeugen. */
  asChild?: boolean;
  leadingIcon?: ReactNode;
}

/**
 * Ein Union-Typ, weil `iconOnly` einen `aria-label` verlangt. Eigene Komponenten bauen darauf mit
 * `ComponentProps<typeof Button>` oder `&` auf, nicht mit `interface … extends ButtonProps`.
 */
export type ButtonProps = ButtonBaseProps &
  (
    | { iconOnly?: false }
    | {
        /** Quadratisch, nur ein Icon (Schließen, Passwort anzeigen). Braucht immer einen Namen. */
        iconOnly: true;
        'aria-label': string;
      }
  );

// Gedrückt (`active:`) zeigt dieselbe Farbe wie Hover. Am Handy gibt es kein Hover, dort ist das die
// einzige Farbrückmeldung. Bei reduzierter Bewegung ersetzt eine leichte Transparenz die Skalierung
// (index.css), damit der Druck auch unter dem Mauszeiger sichtbar bleibt.
const variantClasses: Record<ButtonVariant, string> = {
  primary: 'bg-accent text-on-accent hover:bg-accent-hover active:bg-accent-hover',
  secondary: 'bg-surface text-ink border border-line-strong hover:bg-surface-2 active:bg-surface-2',
  ghost: 'bg-transparent text-ink hover:bg-surface-2 active:bg-surface-2',
  danger: 'bg-danger text-on-danger hover:bg-danger-hover active:bg-danger-hover',
};

// `sm` bleibt sichtbar 36 px hoch; `hit-44` vergrößert auf Touch-Geräten nur die Trefferfläche.
const sizeClasses: Record<ButtonSize, string> = {
  sm: 'hit-44 h-9 px-3 text-sm gap-1.5',
  md: 'h-11 px-4 text-base gap-2',
  lg: 'h-13 px-5 text-lg gap-2.5',
};

// Eigene Liste ohne Innenabstand: ein `px-0` über className gewinnt nicht gegen `px-3`.
const iconOnlySizeClasses: Record<ButtonSize, string> = {
  sm: 'hit-44 size-9 text-sm',
  md: 'size-11 text-base',
  lg: 'size-13 text-lg',
};

/**
 * Schaltfläche. Reagiert auf pointer-down (`:active` skaliert auf 0,97 und wechselt die Farbe),
 * nicht erst beim Loslassen. Die Übergänge dafür gehören allein `pressable`.
 * Im Ladezustand bleiben Breite und Aussehen der Variante stabil: Inhalt und Spinner liegen im
 * selben Grid-Feld, der Inhalt wird unsichtbar und behält seinen Platz, damit der Spinner frei
 * steht statt über lesbarem Text. Grau wird die Schaltfläche nur, wenn sie deaktiviert ist und
 * nicht lädt.
 */
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  {
    variant = 'primary',
    size = 'md',
    loading = false,
    loadingLabel,
    fullWidth = false,
    asChild = false,
    iconOnly = false,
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
    loading
      ? 'disabled:cursor-progress'
      : 'disabled:cursor-not-allowed disabled:border-transparent disabled:bg-surface-2 disabled:text-ink-3',
    'aria-disabled:cursor-not-allowed',
    variantClasses[variant],
    iconOnly ? iconOnlySizeClasses[size] : sizeClasses[size],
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
          'transition-opacity duration-base ease-out-strong',
          loading && 'opacity-0',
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
