import { cn } from '@/lib/cn';

export type RoomStatus = 'FREE' | 'RESERVED' | 'OCCUPIED';

export type Glyph = 'ring' | 'half' | 'full';

const statusConfig: Record<RoomStatus, { label: string; glyph: Glyph; tone: string }> = {
  FREE: { label: 'Frei', glyph: 'ring', tone: 'text-free' },
  RESERVED: { label: 'Reserviert', glyph: 'half', tone: 'text-reserved' },
  OCCUPIED: { label: 'Belegt', glyph: 'full', tone: 'text-occupied' },
};

const glyphSizes = { sm: 12, md: 14, lg: 20 };

/**
 * Statuszeichen: frei ist ein Ring, reserviert zur Hälfte gefüllt, belegt ganz gefüllt. Als SVG in
 * der Textfarbe, damit die drei Formen auch im Kontrastmodus (forced-colors) unterscheidbar bleiben.
 * Einzeln nur für große Anzeigen (Türanzeige); dort setzt `className` die Größe, etwa in `em`.
 */
export function StatusGlyph({
  glyph,
  size,
  className,
}: {
  glyph: Glyph;
  size: number;
  className?: string;
}) {
  return (
    <svg
      className={cn('shrink-0', className)}
      width={size}
      height={size}
      viewBox="0 0 14 14"
      aria-hidden="true"
      data-glyph={glyph}
    >
      <circle
        cx="7"
        cy="7"
        r="6"
        fill={glyph === 'full' ? 'currentColor' : 'none'}
        stroke="currentColor"
        strokeWidth="2"
      />
      {glyph === 'half' && <path d="M7 1a6 6 0 0 0 0 12z" fill="currentColor" />}
    </svg>
  );
}

/**
 * Raumstatus wie auf einem Wegweiser: Zeichen, Wort und, wenn bekannt, eine Zeit (`detail`, z. B.
 * „bis 11:00“). Farbe ist nie das einzige Merkmal: die Form des Zeichens und das Wort sagen
 * dasselbe (WCAG 1.4.1). Keine getönte Pille; das Wort steht auf Weiß oder der ruhigen Fläche.
 * `md` ist die Größe in Listen (Zeit unter dem Wort), `sm` die kompakte in einer Zeile, `lg` der
 * große Status auf der Raumseite (Wort in der Schildstimme).
 */
export function StatusBadge({
  status,
  size = 'md',
  detail,
  className,
}: {
  status: RoomStatus;
  size?: 'sm' | 'md' | 'lg';
  /** Zeitangabe zum Status, z. B. „bis 11:00“ oder „Check-in bis 10:45“. */
  detail?: string;
  className?: string;
}) {
  const { label, glyph, tone } = statusConfig[status];
  return (
    <span
      className={cn(
        'inline-flex items-center',
        size === 'sm' && 'gap-2',
        size === 'md' && 'gap-2.5',
        size === 'lg' && 'gap-3',
        className,
      )}
    >
      <span className={cn('inline-flex shrink-0', tone)}>
        <StatusGlyph glyph={glyph} size={glyphSizes[size]} />
      </span>
      <span
        className={cn(
          'flex',
          size === 'sm' && 'items-baseline gap-1.5',
          size === 'md' && 'flex-col',
          size === 'lg' && 'flex-wrap items-baseline gap-x-2.5 gap-y-1',
        )}
      >
        <span
          className={cn(
            tone,
            size === 'sm' && 'text-sm font-semibold',
            size === 'md' && 'text-label font-semibold',
            size === 'lg' && 'schild text-2xl',
          )}
        >
          {label}
        </span>
        {/* Das Leerzeichen trennt Wort und Zeit im vorgelesenen Namen; als Flex-Kind nimmt es keinen Platz ein */}
        {detail && ' '}
        {detail && (
          <span className={cn('tnum text-ink-2', size === 'lg' ? 'text-base' : 'text-meta')}>
            {detail}
          </span>
        )}
      </span>
    </span>
  );
}
