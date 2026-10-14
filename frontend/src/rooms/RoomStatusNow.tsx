import { Lock } from 'lucide-react';
import { StatusBadge, type RoomStatus } from '@/components/ui/StatusBadge';
import { timeFormat } from '@/lib/time';
import { nextOpening, openingText, type DayHours } from '@/rooms/openingHours';
import { isClosedNow, type RoomNow } from '@/timeline/roomNow';

/**
 * Der Status des Raums groß, wie auf der Zeichenfläche: Zeichen, Wort in der Schildstimme und bis
 * wann er gilt; ist der Raum nicht frei, darunter, ab wann er wieder frei ist. Den Status selbst
 * liefert der Server (`status`), die Zeiten kommen aus der Belegung von heute (`state`, `null`
 * solange sie lädt). Live-Region: ändert sich der Status beim Neuladen, hören Screenreader es.
 */
export function RoomStatusNow({
  status,
  state,
  week,
  now,
}: {
  status: RoomStatus;
  state: RoomNow | null;
  week: (DayHours | null)[] | null;
  now: Date;
}) {
  if (isClosedNow(status, state)) {
    const opens = week ? nextOpening(week, now) : null;
    return (
      <div role="status" className="flex items-center gap-3">
        <Lock className="size-5 shrink-0 text-ink-2" aria-hidden />
        <p className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
          <span className="schild text-2xl text-ink-2">Geschlossen</span>
          {opens && (
            <>
              {' '}
              <span className="tnum text-ink-2">öffnet {openingText(opens, now)}</span>
            </>
          )}
        </p>
      </div>
    );
  }

  const current = state?.current ?? null;
  const until = current?.end ?? (status === 'FREE' ? state?.freeUntil : null);
  // Nicht frei: ab wann wieder? Gerechnet wird nur heute, die Woche steht im Zeitplan darunter
  const again =
    status !== 'FREE' && state
      ? state.nextFree
        ? `frei ab ${timeFormat.format(state.nextFree.start)}`
        : 'heute nicht mehr frei'
      : null;
  const line =
    current?.kind === 'mine' ? ['Deine Buchung', again].filter(Boolean).join(', ') : again;

  return (
    <div role="status" className="flex flex-col gap-2">
      <StatusBadge
        status={status}
        size="lg"
        detail={until ? `bis ${timeFormat.format(until)}` : undefined}
      />
      {line && (
        <p className="tnum text-label text-ink-2">{line.charAt(0).toUpperCase() + line.slice(1)}</p>
      )}
    </div>
  );
}
