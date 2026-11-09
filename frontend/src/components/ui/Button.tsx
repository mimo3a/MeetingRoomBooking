import { Slot } from '@radix-ui/react-slot';
import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { Spinner } from '@/components/ui/Spinner';
import { cn } from '@/lib/cn';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonBaseProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /**
   * Zeigt einen Spinner, blockiert Klicks und hält Breite und Aussehen der Variante stabil. Die
   * Schaltfläche bleibt dabei fokussierbar (`aria-disabled` statt `disabled`): sonst fiele der
   * Fokus beim Absenden auf die Seite, und Tastatur und Screenreader stünden wieder ganz oben.
   */
  loading?: boolean;
  /** Text, der während des Ladens für Screenreader gilt, z. B. „Anmeldung läuft“. */
  loadingLabel?: string;
  fullWidth?: boolean;
  /** Rendert das Kind als Button (z. B. ein `<Link>`), statt ein eigenes `<button>` zu erzeugen. */
  asChild?: boolean;
  leadingIcon?: ReactNode;
  /**
   * Lange Beschriftung, die bei großer Schrift oder schmaler Spalte umbrechen darf, statt über den
   * Rand zu ragen („Zum Kalender hinzufügen“ bei 150 % Schrift und 320 px): nie breiter als die
   * Zeile, mindestens so hoch wie sonst, mit dem Text wachsend. Wie `wrap` bei `ToggleButton`.
   */
  wrap?: boolean;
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
// Jede Variante hat einen 1-px-Rahmen (bei `ghost` durchsichtig), damit alle gleich groß sind.
// `danger` ist umrandet, nie rot gefüllt: Rot als Fläche gehört allein dem Status „belegt“.
// `secondary` bekommt mit der ruhigen Fläche einen dunkleren Rahmen: `line-strong` erreicht auf
// `surface-2` keine 3:1.
const variantClasses: Record<ButtonVariant, string> = {
  primary:
    'border-accent bg-accent text-on-accent hover:border-accent-hover hover:bg-accent-hover active:border-accent-hover active:bg-accent-hover',
  secondary:
    'border-line-strong bg-surface text-ink hover:border-ink-3 hover:bg-surface-2 active:border-ink-3 active:bg-surface-2',
  ghost: 'border-transparent bg-transparent text-ink hover:bg-surface-2 active:bg-surface-2',
  danger: 'border-danger bg-surface text-danger hover:bg-danger-soft active:bg-danger-soft',
};

// `sm` bleibt sichtbar 36 px hoch; `hit-44` vergrößert auf Touch-Geräten nur die Trefferfläche.
// `lg` ist die Hauptaktion einer Ansicht, wie gezeichnet: am Handy 56 px mit 17 px Schrift, ab
// 768 px 52 px mit 15 px.
const sizeClasses: Record<ButtonSize, string> = {
  sm: 'hit-44 h-9 px-3.5 text-sm font-medium gap-1.5',
  md: 'h-11 px-5 text-label font-semibold gap-2',
  lg: 'h-14 px-5 text-[1.0625rem] font-semibold gap-2.5 md:h-13 md:text-label',
};

// Umbrechend (`wrap`): dieselben Maße als Mindesthöhe, mit Innenabstand oben und unten für die
// zweite Zeile. Eine eigene Liste, weil `h-auto` über className nicht sicher gegen `h-9` gewinnt.
const wrapSizeClasses: Record<ButtonSize, string> = {
  sm: 'hit-44 min-h-9 px-3.5 py-1.5 text-sm font-medium gap-1.5',
  md: 'min-h-11 px-5 py-2 text-label font-semibold gap-2',
  lg: 'min-h-14 px-5 py-2.5 text-[1.0625rem] font-semibold gap-2.5 md:min-h-13 md:text-label',
};

// Eigene Liste ohne Innenabstand: ein `px-0` über className gewinnt nicht gegen `px-3.5`.
const iconOnlySizeClasses: Record<ButtonSize, string> = {
  sm: 'hit-44 size-9 text-sm',
  md: 'size-11 text-label',
  lg: 'size-14 text-[1.0625rem] md:size-13 md:text-label',
};

/**
 * Schaltfläche. Reagiert auf pointer-down (`:active` skaliert auf 0,97 und wechselt die Farbe),
 * nicht erst beim Loslassen. Die Übergänge dafür gehören allein `pressable`.
 * Im Ladezustand bleiben Breite und Aussehen der Variante stabil: Inhalt und Spinner liegen im
 * selben Grid-Feld, der Inhalt wird unsichtbar und behält seinen Platz, damit der Spinner frei
 * steht statt über lesbarem Text. Grau wird die Schaltfläche nur, wenn sie deaktiviert ist und
 * nicht lädt. Beim Laden bleibt sie fokussierbar und meldet `aria-disabled` und `aria-busy`.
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
    wrap = false,
    className,
    children,
    disabled,
    type,
    onClick,
    'aria-disabled': ariaDisabled,
    ...rest
  },
  ref,
) {
  const isDisabled = disabled || loading;
  const classes = cn(
    'pressable relative inline-grid shrink-0 select-none place-items-center rounded-control border',
    wrap && !iconOnly ? 'max-w-full text-left' : 'whitespace-nowrap',
    loading
      ? 'cursor-progress'
      : 'cursor-pointer disabled:cursor-not-allowed disabled:border-transparent disabled:text-ink-3 aria-disabled:cursor-not-allowed',
    // Deaktiviert grau ist nur eine Schaltfläche mit Fläche; eine Ghost-Schaltfläche bekäme sonst
    // gerade dann eine Fläche und läse sich wie ein gewähltes Segment
    !loading && (variant === 'ghost' ? 'disabled:bg-transparent' : 'disabled:bg-surface-2'),
    variantClasses[variant],
    iconOnly ? iconOnlySizeClasses[size] : wrap ? wrapSizeClasses[size] : sizeClasses[size],
    fullWidth && 'w-full',
    className,
  );

  // Als Kind (z. B. Link): nur Aussehen übernehmen, kein Ladezustand.
  if (asChild) {
    return (
      <Slot
        ref={ref}
        className={classes}
        aria-disabled={isDisabled || ariaDisabled || undefined}
        onClick={onClick}
        {...rest}
      >
        {children}
      </Slot>
    );
  }

  return (
    <button
      ref={ref}
      type={type ?? 'button'}
      aria-busy={loading || undefined}
      // Laden: gesperrt nur für Klicks, nicht für den Fokus (siehe `loading`)
      disabled={disabled && !loading}
      aria-disabled={loading || ariaDisabled || undefined}
      data-loading={loading || undefined}
      className={classes}
      onClick={(event) => {
        // Auch das Absenden eines Formulars (`type="submit"`, Enter im Feld) bleibt aus
        if (loading) {
          event.preventDefault();
          return;
        }
        onClick?.(event);
      }}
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
