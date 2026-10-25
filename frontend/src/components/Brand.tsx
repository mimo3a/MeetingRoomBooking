import { cn } from '@/lib/cn';

interface BrandProps {
  /** Für dunklen Grund (MCI-Blau): weißes Zeichen, weiße Schrift. Der Punkt bleibt orange. */
  inverted?: boolean;
  /** Nur das Zeichen, ohne Schriftzug. */
  compact?: boolean;
  /**
   * Der Schriftzug wächst mit der Breite, wie im Header: unter 768 px nur das Zeichen, ab 768 px
   * „MCI“, ab 1024 px „MCI Raumbuchung“. Wer die Marke so einsetzt, gibt dem umgebenden Link
   * selbst einen Namen, denn ausgeblendeter Text zählt nicht dazu.
   */
  responsive?: boolean;
  className?: string;
}

/**
 * Marke: Zeichen und Schriftzug. Das Zeichen ist ein M als durchgezogene Linie; der Punkt zwischen
 * den Beinen steht für „jetzt“ und trägt das MCI-Orange, das sonst nur die Linie am oberen Seitenrand
 * zeigt. Rein dekorativ: den Namen liefert der Schriftzug oder die Stelle, die die Marke einsetzt.
 */
export function Brand({
  inverted = false,
  compact = false,
  responsive = false,
  className,
}: BrandProps) {
  const line = inverted ? 'stroke-on-accent' : 'stroke-accent';

  return (
    <span
      className={cn(
        // Bricht um, bevor die Seite seitlich scrollt (stark vergrößerte Schrift am Handy)
        'inline-flex flex-wrap items-center gap-x-2.5 gap-y-1',
        inverted ? 'text-on-accent' : 'text-ink',
        className,
      )}
    >
      <svg
        className="block shrink-0"
        width="28"
        height="28"
        viewBox="0 0 28 28"
        aria-hidden="true"
        focusable="false"
      >
        <path
          d="M4.5 25V6L14 16.5L23.5 6V25"
          fill="none"
          className={line}
          strokeWidth="3.5"
          strokeLinejoin="bevel"
        />
        <circle cx="14" cy="23.5" r="2.75" className="fill-brand" />
      </svg>
      {!compact && (
        <>
          <span className={cn('schild text-xl', responsive && 'hidden md:inline')}>MCI</span>{' '}
          <span
            className={cn(
              'text-[1.0625rem] leading-none font-medium',
              responsive && 'hidden lg:inline',
            )}
          >
            Raumbuchung
          </span>
        </>
      )}
    </span>
  );
}

/** Markenlinie ganz oben auf jeder Seite: neben dem Zeichen die einzige Stelle mit dem MCI-Orange. */
export function BrandLine() {
  return <div aria-hidden="true" className="h-[var(--brand-line)] shrink-0 bg-brand" />;
}
