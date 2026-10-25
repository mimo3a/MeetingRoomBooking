import { Lock } from 'lucide-react';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { cn } from '@/lib/cn';
import type { ListStatus } from '@/rooms/roomStatus';

/**
 * Status eines Raums in der Liste: Zeichen, Wort und Zeit (`StatusBadge`, Größe `md`); außerhalb der
 * Öffnungszeit „Geschlossen“ mit Schloss in `ink-2`, wie auf der Raumseite.
 */
export function ListStatusBadge({ status, className }: { status: ListStatus; className?: string }) {
  if (status.kind !== 'CLOSED') {
    return (
      <StatusBadge status={status.kind} detail={status.detail ?? undefined} className={className} />
    );
  }
  return (
    <span className={cn('inline-flex items-center gap-2.5', className)}>
      <Lock className="size-3.5 shrink-0 text-ink-2" strokeWidth={2.5} aria-hidden />
      <span className="flex flex-col">
        <span className="text-label font-semibold text-ink-2">Geschlossen</span>
        {status.detail && ' '}
        {status.detail && <span className="tnum text-meta text-ink-2">{status.detail}</span>}
      </span>
    </span>
  );
}
