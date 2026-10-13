import { Check, Clock, X, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/cn';

export type RoomStatus = 'FREE' | 'RESERVED' | 'OCCUPIED';

const statusConfig: Record<
  RoomStatus,
  { label: string; Icon: LucideIcon; tone: string; dot: string }
> = {
  FREE: { label: 'Frei', Icon: Check, tone: 'bg-free-soft text-free', dot: 'bg-free-solid' },
  RESERVED: {
    label: 'Reserviert',
    Icon: Clock,
    tone: 'bg-reserved-soft text-reserved',
    dot: 'bg-reserved-solid',
  },
  OCCUPIED: {
    label: 'Belegt',
    Icon: X,
    tone: 'bg-occupied-soft text-occupied',
    dot: 'bg-occupied-solid',
  },
};

/**
 * Raumstatus als Ampel. Farbe ist nie das einzige Merkmal: immer Icon und Text (WCAG 1.4.1).
 * `md` ist die Standardgröße in Listen, `lg` die große Statusfläche auf der Raumseite.
 */
export function StatusBadge({
  status,
  size = 'md',
  className,
}: {
  status: RoomStatus;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}) {
  const { label, Icon, tone } = statusConfig[status];
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full font-medium tnum',
        tone,
        size === 'sm' && 'h-6 gap-1 px-2 text-xs',
        size === 'md' && 'h-7 gap-1.5 px-2.5 text-sm',
        size === 'lg' && 'h-9 gap-2 px-3.5 text-base',
        className,
      )}
    >
      <Icon className={cn('shrink-0', size === 'lg' ? 'size-5' : 'size-4')} aria-hidden />
      {label}
    </span>
  );
}
