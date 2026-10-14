import { useId, useState } from 'react';
import type { RoomDetails } from '@/api/rooms';
import { BookingSheet, type BookingDraft } from '@/booking/BookingSheet';
import { Button } from '@/components/ui/Button';
import type { RoomStatus } from '@/components/ui/StatusBadge';
import { Surface } from '@/components/ui/Surface';
import { timeFormat } from '@/lib/time';
import { openingText } from '@/rooms/openingHours';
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
    return {
      text: state.opensAt
        ? `Gerade geschlossen, der Raum öffnet ${openingText(state.opensAt, now)}.`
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
  if (!state.freeUntil) return { text: 'Gerade nicht frei.', hint: later };
  // Frei, aber zu kurz: Schluss oder die nächste Buchung kommt zu bald
  const until = timeFormat.format(state.freeUntil);
  return {
    text:
      state.freeUntil.getTime() === state.closes?.getTime()
        ? `Der Raum schließt um ${until}, das reicht nicht mehr für ${SPONTANEOUS_MIN_MINUTES} Minuten.`
        : `Nur bis ${until} frei, das reicht nicht für ${SPONTANEOUS_MIN_MINUTES} Minuten.`,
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
  today,
  later,
  state,
  todayState,
  onRetryToday,
  now,
  onChooseTime,
  className,
}: {
  room: RoomDetails;
  /** Die Zeile von heute aus der Timeline; `null`, solange sie lädt. */
  today: TimelineRowInput | null;
  /** Die Tage danach (für die nächste freie Zeit und die nächste Öffnung). */
  later: TimelineRowInput[];
  state: RoomNow | null;
  todayState: 'pending' | 'error' | 'ready';
  onRetryToday: () => void;
  now: Date;
  onChooseTime: () => void;
  className?: string;
}) {
  const headingId = useId();
  const textId = useId();
  const hintId = useId();
  const [draft, setDraft] = useState<BookingDraft | null>(null);
  const ready = room.status === 'FREE' && Boolean(state?.spontaneous);
  const { text, hint } = describeNow(room.status, state, todayState, now);

  function bookNow() {
    if (!ready || !today) return;
    // Frisch rechnen: zwischen Anzeige und Klick kann die nächste Viertelstunde begonnen haben
    const selection = roomNow(today, new Date(), later).spontaneous;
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
              hier liegt, bliebe er sonst nicht auf der Schaltfläche. Im Kontrastmodus ersetzt der
              Browser die Farben; dort zeigt GrayText, dass sie gerade nicht geht. */}
          <Button
            size="lg"
            fullWidth
            aria-disabled={!ready || undefined}
            aria-describedby={hint ? `${textId} ${hintId}` : textId}
            className="aria-disabled:border-transparent aria-disabled:bg-surface-2 aria-disabled:text-ink-3 aria-disabled:hover:border-transparent aria-disabled:hover:bg-surface-2 aria-disabled:active:border-transparent aria-disabled:active:bg-surface-2 forced-colors:aria-disabled:forced-color-adjust-none forced-colors:aria-disabled:border-[color:GrayText] forced-colors:aria-disabled:bg-[color:Canvas] forced-colors:aria-disabled:text-[color:GrayText]"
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
