import { useId, useState } from 'react';
import type { RoomDetails } from '@/api/rooms';
import { BookingSheet, type BookingDraft } from '@/booking/BookingSheet';
import { Button } from '@/components/ui/Button';
import type { RoomStatus } from '@/components/ui/StatusBadge';
import { Surface } from '@/components/ui/Surface';
import { cn } from '@/lib/cn';
import { timeFormat } from '@/lib/time';
import { nextOpening, openingText, type DayHours } from '@/rooms/openingHours';
import { timeRange } from '@/timeline/labels';
import { isClosedNow, roomNow, SPONTANEOUS_MIN_MINUTES, type RoomNow } from '@/timeline/roomNow';
import type { TimelineRowInput } from '@/timeline/slots';

const statusWord: Record<Exclude<RoomStatus, 'FREE'>, string> = {
  RESERVED: 'reserviert',
  OCCUPIED: 'belegt',
};

/**
 * Was der Bereich über „jetzt“ sagt: `text` beschreibt die Lage, `hint` den nächsten Schritt. Beide
 * hängen per `aria-describedby` an „Jetzt buchen“, damit Screenreader hören, warum es nicht geht.
 */
function describeNow(
  status: RoomStatus,
  state: RoomNow | null,
  todayState: 'pending' | 'error' | 'ready',
  week: (DayHours | null)[] | null,
  now: Date,
): { text: string; hint?: string } {
  if (!state) {
    return todayState === 'error'
      ? { text: 'Die Belegung von heute lässt sich gerade nicht laden.' }
      : { text: 'Die Belegung von heute wird geladen.' };
  }
  if (status === 'FREE' && state.spontaneous && state.freeUntil) {
    const { start, end } = state.spontaneous;
    return {
      text: `Jetzt frei bis ${timeFormat.format(state.freeUntil)}.`,
      hint: `Vorschlag: ${timeRange(start, end)}. Die Zeit kannst du im nächsten Schritt ändern.`,
    };
  }

  const later = 'Eine freie Zeit wählst du im Wochenplan.';
  if (isClosedNow(status, state)) {
    const opens = week ? nextOpening(week, now) : null;
    return {
      text: opens
        ? `Gerade geschlossen, der Raum öffnet ${openingText(opens, now)}.`
        : 'Gerade geschlossen.',
      hint: later,
    };
  }
  const { current } = state;
  if (current?.kind === 'mine') {
    return {
      text: `Gerade läuft deine Buchung bis ${timeFormat.format(current.end)}.`,
      hint: later,
    };
  }
  if (current) {
    const word = current.kind === 'occupied' ? 'belegt' : 'reserviert';
    return { text: `Gerade ${word} bis ${timeFormat.format(current.end)}.`, hint: later };
  }
  if (status !== 'FREE') return { text: `Gerade ${statusWord[status]}.`, hint: later };
  return {
    text: state.freeUntil
      ? `Nur bis ${timeFormat.format(state.freeUntil)} frei, das reicht nicht für ${SPONTANEOUS_MIN_MINUTES} Minuten.`
      : 'Gerade nicht frei.',
    hint: later,
  };
}

/**
 * Bereich „Buchen“ der Raumseite: „Jetzt buchen“ (Spontanbuchung ab der nächsten Viertelstunde,
 * 30 bis 60 Minuten in der freien Zeit) und „Zeit wählen“ (springt zum Wochenplan). Beide führen
 * in denselben Buchungsdialog wie die Timeline. Geht „Jetzt buchen“ nicht, bleibt die Schaltfläche
 * erreichbar (`aria-disabled`) und sagt, warum.
 */
export function RoomBookPanel({
  room,
  status,
  today,
  state,
  todayState,
  onRetryToday,
  week,
  now,
  onChooseTime,
  className,
}: {
  room: RoomDetails;
  status: RoomStatus;
  /** Die Zeile von heute aus der Timeline; `null`, solange sie lädt. */
  today: TimelineRowInput | null;
  state: RoomNow | null;
  todayState: 'pending' | 'error' | 'ready';
  onRetryToday: () => void;
  week: (DayHours | null)[] | null;
  now: Date;
  onChooseTime: () => void;
  className?: string;
}) {
  const headingId = useId();
  const textId = useId();
  const hintId = useId();
  const [draft, setDraft] = useState<BookingDraft | null>(null);
  const ready = status === 'FREE' && Boolean(state?.spontaneous);
  const { text, hint } = describeNow(status, state, todayState, week, now);

  function bookNow() {
    if (!ready || !today) return;
    // Frisch rechnen: zwischen Anzeige und Klick kann die nächste Viertelstunde begonnen haben
    const selection = roomNow(today, new Date()).spontaneous;
    if (!selection) return;
    setDraft({
      roomId: room.id,
      roomName: room.name,
      buildingName: room.buildingName,
      start: selection.start,
      end: selection.end,
      freeFrom: selection.freeFrom,
      freeUntil: selection.freeUntil,
    });
  }

  return (
    <section aria-labelledby={headingId} className={className}>
      <Surface padding="lg" className="flex flex-col gap-4">
        <h2 id={headingId} className="schild text-2xl">
          Buchen
        </h2>
        <p id={textId} className="tnum text-label text-ink">
          {text}
        </p>
        {todayState === 'error' && !state && (
          <Button variant="ghost" size="sm" className="self-start" onClick={onRetryToday}>
            Erneut laden
          </Button>
        )}
        <div className="flex flex-col gap-2">
          {/* aria-disabled statt disabled: Ändert sich der Status beim Neuladen, während der Fokus
              hier liegt, bliebe er sonst nicht auf der Schaltfläche */}
          <Button
            size="lg"
            fullWidth
            aria-disabled={!ready || undefined}
            aria-describedby={hint ? `${textId} ${hintId}` : textId}
            className={cn(
              !ready &&
                'aria-disabled:border-transparent aria-disabled:bg-surface-2 aria-disabled:text-ink-3 aria-disabled:hover:border-transparent aria-disabled:hover:bg-surface-2 aria-disabled:active:border-transparent aria-disabled:active:bg-surface-2',
            )}
            onClick={bookNow}
          >
            Jetzt buchen
          </Button>
          {hint && (
            <p id={hintId} className="tnum text-meta text-ink-2">
              {hint}
            </p>
          )}
        </div>
        <Button variant="secondary" fullWidth onClick={onChooseTime}>
          Zeit wählen
        </Button>
      </Surface>
      <BookingSheet draft={draft} onClose={() => setDraft(null)} />
    </section>
  );
}
