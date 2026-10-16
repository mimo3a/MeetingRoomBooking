import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

/**
 * Leerer Zustand: sagt, was hier fehlt und was man tun kann. Keine Stimmung, eine Richtung.
 * Linksbündig wie der Rest der Seite: ein schlichtes Strich-Icon, Titel, Text, eine Handlung.
 * Der Titel ist eine Überschrift eine Ebene unter dem Abschnitt, in dem der Zustand steht: direkt
 * unter dem Seitentitel (h1) ist das h2, in einem Abschnitt mit h2 (Tags, Belegung) h3
 * (`headingLevel`). Die Größe bleibt gleich.
 */
export function EmptyState({
  icon,
  title,
  description,
  action,
  headingLevel = 2,
  className,
}: {
  icon?: ReactNode;
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}) {
  const Heading = `h${headingLevel}` as const;
  return (
    <div className={cn('flex flex-col items-start gap-4 py-10 text-left', className)}>
      {icon && (
        <div className="text-ink-2" aria-hidden="true">
          {icon}
        </div>
      )}
      {/* Der Text nennt manchmal einen Namen (Gebäude): lange brechen um */}
      <div className="max-w-md wrap-anywhere">
        <Heading className="text-lg font-semibold text-ink">{title}</Heading>
        {description && <p className="mt-1 text-ink-2">{description}</p>}
      </div>
      {action}
    </div>
  );
}
