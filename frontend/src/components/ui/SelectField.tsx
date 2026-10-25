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
      <div className="relative">
        <select
          ref={ref}
          id={id}
          className={cn(
            'h-12 w-full cursor-pointer appearance-none rounded-control border border-line-strong bg-surface pr-10 pl-3 text-base text-ink md:h-11',
            // Fokus über den gemeinsamen Fokusrahmen (index.css), wie bei TextField
            'transition-[border-color] duration-fast ease-out-strong hover:border-ink-3 focus-visible:border-focus',
          )}
          {...rest}
        >
          {children}
        </select>
        <ChevronDown
          className="pointer-events-none absolute top-1/2 right-3 size-5 -translate-y-1/2 text-ink-2"
          aria-hidden
        />
      </div>
    </div>
  );
});
