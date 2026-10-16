import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

/**
 * Leerer Zustand: sagt, was hier fehlt und was man tun kann. Keine Stimmung, eine Richtung.
 * Linksbündig wie der Rest der Seite: ein schlichtes Strich-Icon, Titel, Text, eine Handlung.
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
    <div className={cn('flex flex-col items-start gap-4 py-10 text-left', className)}>
      {icon && (
        <div className="text-ink-2" aria-hidden="true">
          {icon}
        </div>
      )}
      {/* Der Text nennt manchmal einen Namen (Gebäude): lange brechen um */}
      <div className="max-w-md wrap-anywhere">
        <h2 className="text-lg font-semibold text-ink">{title}</h2>
        {description && <p className="mt-1 text-ink-2">{description}</p>}
      </div>
      {action}
    </div>
  );
}
