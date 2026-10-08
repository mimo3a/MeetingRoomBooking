import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

/**
 * Leerer Zustand: sagt, was hier fehlt und was man tun kann. Keine Stimmung, eine Richtung.
 */
export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: {
  icon?: ReactNode;
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'flex flex-col items-start gap-3 py-10 text-left sm:items-center sm:text-center',
        className,
      )}
    >
      {icon && (
        <div
          className="grid size-12 place-items-center rounded-card bg-surface-2 text-ink-2"
          aria-hidden="true"
        >
          {icon}
        </div>
      )}
      <div className="max-w-sm">
        <h2 className="text-lg font-semibold text-ink">{title}</h2>
        {description && <p className="mt-1 text-ink-2">{description}</p>}
      </div>
      {action}
    </div>
  );
}
