import { Lock } from 'lucide-react';
import { StatusBadge, type RoomStatus } from '@/components/ui/StatusBadge';
import { timeFormat } from '@/lib/time';
import { laterText, openingText } from '@/rooms/openingHours';
import { isClosedNow, type RoomNow } from '@/timeline/roomNow';

/**
 * Ab wann ein Raum, der jetzt nicht frei ist, wieder frei ist: „Frei ab 12:00“, „Frei ab morgen um
 * 07:00“. Gesucht wird in den sieben Tagen ab heute, die die Seite lädt.
 */
function againText(state: RoomNow, now: Date, mine: boolean): string {
  if (!state.nextFree) {
    return mine
      ? 'Meine Buchung, danach sieben Tage ausgebucht'
      : 'Die nächsten sieben Tage ausgebucht';
  }
  const from = laterText(state.nextFree.start, now);
  return mine ? `Meine Buchung, frei ab ${from}` : `Frei ab ${from}`;
}

/**
 * Der Status des Raums groß, wie auf der Zeichenfläche: Zeichen, Wort in der Schildstimme und bis
 * wann er gilt; ist der Raum nicht frei, darunter, ab wann er wieder frei ist (auch an einem der
 * nächsten Tage). Den Status selbst liefert der Server (`status`), die Zeiten kommen aus der
 * Belegung ab heute (`state`, `null` solange sie lädt). Live-Region: ändert sich der Status beim
 * Neuladen, hören Screenreader es.
 */
export function RoomStatusNow({
  status,
  state,
  now,
}: {
  status: RoomStatus;
  state: RoomNow | null;
  now: Date;
}) {
  if (isClosedNow(status, state)) {
    return (
      <div role="status" className="flex items-center gap-3">
        <Lock className="size-5 shrink-0 text-ink-2" aria-hidden />
        <p className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
          <span className="schild text-2xl text-ink-2">Geschlossen</span>
          {state?.opensAt && (
            <>
              {' '}
              <span className="tnum text-ink-2">öffnet {openingText(state.opensAt, now)}</span>
            </>
          )}
        </p>
      </div>
    );
  }

  // Die Zeit gehört zum Status vom Server: frei bis zur nächsten Buchung, sonst bis zum Ende der
  // laufenden. Laden Raum und Belegung kurz versetzt und widersprechen sich, steht keine Zeit da.
  const until = status === 'FREE' ? state?.freeUntil : state?.current?.end;
  const again =
    status !== 'FREE' && state ? againText(state, now, state.current?.kind === 'mine') : null;

  return (
    <div role="status" className="flex flex-col gap-2">
      <StatusBadge
        status={status}
        size="lg"
        detail={until ? `bis ${timeFormat.format(until)}` : undefined}
      />
      {again && <p className="tnum text-label text-ink-2">{again}</p>}
    </div>
  );
}
