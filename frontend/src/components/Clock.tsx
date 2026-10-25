import { cn } from '@/lib/cn';
import { timeFormat } from '@/lib/time';
import { useMinuteClock } from '@/lib/useMinuteClock';

/**
 * Aktuelle Uhrzeit in der Schildstimme, minutengenau: im Header am Handy und im Titelblock der
 * Räume. Die Größe kommt über `className` (`text-xl`, `text-display`). Eigene Komponente, damit der
 * Minutentakt nur sie neu zeichnet. Für Screenreader ausgeblendet: die Uhr des Geräts sagt dasselbe.
 */
export function Clock({ className }: { className?: string }) {
  const now = useMinuteClock();
  return (
    <p aria-hidden="true" className={cn('schild', className)}>
      {timeFormat.format(now)}
    </p>
  );
}
