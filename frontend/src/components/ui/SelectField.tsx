import * as Label from '@radix-ui/react-label';
import { ChevronDown } from 'lucide-react';
import { forwardRef, useId, type SelectHTMLAttributes } from 'react';
import { cn } from '@/lib/cn';

export interface SelectFieldProps extends Omit<SelectHTMLAttributes<HTMLSelectElement>, 'id'> {
  label: string;
  id?: string;
}

/**
 * Auswahlfeld mit sichtbarer Beschriftung, gleiche Maße wie `TextField`. Bewusst ein natives
 * `<select>`: am Handy öffnet es das Auswahlrad des Systems, Tastatur und Screenreader kennen es.
 *
 * Ein natives Auswahlfeld bricht nicht um, es schneidet den gewählten Text am Innenabstand ab. Bei
 * großer Schrift am Handy wachsen deshalb Innenabstand und Pfeil nicht mit (höchstens 3,75 % bzw.
 * 12,5 % der Fensterbreite, bei 320 px 12 und 40 px wie bei Standardschrift; wie die Ränder von
 * Sheet und Dialog), und ist das Feld schmaler als 9 rem (bei 320 px ab rund 182 % Schrift), steht
 * sein Text eine Stufe kleiner, nie unter 16 px (iOS vergrößert sonst beim Antippen). Vorher stand
 * bei 320 px und 200 % „Mitarbeiten“ statt „Mitarbeitende“ (INT-14). Bei Standardschrift ist kein
 * Auswahlfeld der App schmaler als 9 rem; dort ändert sich nichts.
 */
export const SelectField = forwardRef<HTMLSelectElement, SelectFieldProps>(function SelectField(
  { label, id: idProp, className, children, ...rest },
  ref,
) {
  const autoId = useId();
  const id = idProp ?? autoId;

  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <Label.Root htmlFor={id} className="text-sm font-medium text-ink">
        {label}
      </Label.Root>
      {/* Container `select`: misst die Breite des Felds in rem, damit vergrößerte Schrift mitzählt */}
      <div className="relative @container/select">
        <select
          ref={ref}
          id={id}
          className={cn(
            'h-12 w-full cursor-pointer appearance-none rounded-control border border-line-strong bg-surface pr-[min(2.5rem,12.5vw)] pl-[min(0.75rem,3.75vw)] text-base text-ink md:h-11',
            '@max-[9rem]/select:text-[length:max(0.875rem,16px)]',
            // Fokus über den gemeinsamen Fokusrahmen (index.css), wie bei TextField
            'transition-[border-color] duration-fast ease-out-strong hover:border-ink-3 focus-visible:border-focus',
          )}
          {...rest}
        >
          {children}
        </select>
        <ChevronDown
          className="pointer-events-none absolute top-1/2 right-[min(0.75rem,3.75vw)] size-[min(1.25rem,6.25vw)] -translate-y-1/2 text-ink-2"
          aria-hidden
        />
      </div>
    </div>
  );
});
