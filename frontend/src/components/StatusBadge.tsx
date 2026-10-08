export type RoomStatus = 'FREE' | 'RESERVED' | 'OCCUPIED';

const config: Record<RoomStatus, { label: string; icon: string; className: string }> = {
  FREE: {
    label: 'Frei',
    icon: '✓',
    className: 'bg-status-free-bg text-status-free border-status-free',
  },
  RESERVED: {
    label: 'Reserviert',
    icon: '◷',
    className: 'bg-status-reserved-bg text-status-reserved border-status-reserved',
  },
  OCCUPIED: {
    label: 'Belegt',
    icon: '✕',
    className: 'bg-status-occupied-bg text-status-occupied border-status-occupied',
  },
};

/** Raumstatus als Ampel mit Icon und Text, damit Farbe nie das einzige Merkmal ist (WCAG 1.4.1). */
export function StatusBadge({ status }: { status: RoomStatus }) {
  const { label, icon, className } = config[status];
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-sm font-medium ${className}`}
    >
      <span aria-hidden="true">{icon}</span>
      {label}
    </span>
  );
}
