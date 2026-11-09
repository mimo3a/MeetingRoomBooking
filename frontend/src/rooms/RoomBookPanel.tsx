import { useId, useState } from 'react';
import type { RoomDetails } from '@/api/rooms';
import { BookingSheet, type BookingDraft } from '@/booking/BookingSheet';
import { proposedStart, remoteLeadText, type LeadTime } from '@/booking/rules';
import { Button } from '@/components/ui/Button';
import type { RoomStatus } from '@/components/ui/StatusBadge';
import { Surface } from '@/components/ui/Surface';
import { timeFormat } from '@/lib/time';
import { openingText } from '@/rooms/openingHours';
import { formatWhen } from '@/rooms/roomTime';
import { timeRange } from '@/timeline/labels';
import { isClosedNow, SPONTANEOUS_MIN_MINUTES, type RoomNow } from '@/timeline/roomNow';

const statusWord: Record<Exclude<RoomStatus, 'FREE'>, string> = {
  RESERVED: 'reserviert',
  OCCUPIED: 'belegt',
};

/**
 * Was der Bereich über „jetzt“ sagt: `text` beschreibt die Lage, `hint` den nächsten Schritt. Beide
 * hängen per `aria-describedby` an „Jetzt buchen“, damit Screenreader hören, warum es nicht geht.
 * Mit der Gehzeit des Raums prüft der Text, ob nur der längere Vorlauf außerhalb des MCI-Netzes
 * „Jetzt buchen“ verhindert; gilt die Gehzeit, sagt er, dass das am simulierten Netz liegt.
 */
function describeNow(
  room: Pick<RoomDetails, 'status' | 'walkMinutes' | 'buildingName'>,
  state: RoomNow | null,
  todayState: 'pending' | 'error' | 'ready',
  now: Date,
  lead: LeadTime | null,
): { text: string; hint?: string } {
  const { status, walkMinutes } = room;
  if (!state) {
    return todayState === 'error'
      ? { text: 'Die Belegung von heute lässt sich gerade nicht laden.' }
      : { text: 'Die Belegung von heute wird geladen.' };
  }
  // Außerhalb des Gebäudenetzes gilt der längere Vorlauf (Netzwerk-Regel); ohne Wahl ist das der
  // Normalfall, denn die App nimmt nie an, dass jemand vor Ort ist (Entscheidung 21.10.2026)
  const remote = lead ? remoteLeadText(lead) : null;
  if (status === 'FREE' && state.spontaneous && state.freeUntil) {
    const { start, end } = state.spontaneous;
    // Die Gehzeit gilt nur nach der ausdrücklichen Simulation „Im MCI-Netz von …“ im Standort-Dialog
    // (INT-29): das sagen, sonst sähe der kurze Vorlauf aus, als wüsste die App, dass man vor Ort ist
    return {
      text: `Jetzt frei bis ${timeFormat.format(state.freeUntil)}.`,
      hint: remote
        ? `Vorschlag: ${timeRange(start, end)}. ${remote} Im nächsten Schritt kannst du die Zeit und den Standort ändern.`
        : lead?.basis === 'walk'
          ? `Vorschlag: ${timeRange(start, end)}. Im Netz von ${room.buildingName} (Simulation) reicht die Gehzeit als Vorlauf. Die Zeit kannst du im nächsten Schritt ändern.`
          : `Vorschlag: ${timeRange(start, end)}. Die Zeit kannst du im nächsten Schritt ändern.`,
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
  // Die freie Zeit endet an der eigenen Buchung (etwa gleich nach dem Buchen): das sagen statt
  // „reicht nicht“, sonst klänge es, als wäre der Raum für einen selbst zu knapp
  const { next } = state;
  if (next?.kind === 'mine' && next.start.getTime() === state.freeUntil.getTime()) {
    return {
      text: `Ab ${timeFormat.format(next.start)} hast du den Raum gebucht, bis ${timeFormat.format(next.end)}.`,
      hint: 'Deine Buchung steht unter „Meine Buchungen“.',
    };
  }
  // Frei, aber zu kurz. Ginge es vor Ort (mit der Gehzeit) noch, liegt es am längeren Vorlauf: das
  // sagen statt „reicht nicht“, sonst klänge es, als wäre der Raum zu knapp frei
  const until = timeFormat.format(state.freeUntil);
  const onSite = proposedStart(now, { minutes: walkMinutes, basis: 'walk' });
  if (
    lead &&
    remote &&
    state.freeUntil.getTime() - onSite.getTime() >= SPONTANEOUS_MIN_MINUTES * 60_000
  ) {
    // Derselbe früheste Beginn wie Zeitplan und Buchungsdialog (eine Minute Luft)
    const earliest = proposedStart(now, lead);
    const when = formatWhen(earliest, now);
    // Liegt der früheste Beginn am Schluss oder danach, geht heute nichts mehr: „frühestens ab
    // 22:00“ hätte bei Schluss um 22:00 wie eine Möglichkeit geklungen
    return {
      text: `Jetzt frei bis ${until}.`,
      hint:
        state.closes && earliest >= state.closes
          ? `${remote} Frühester Beginn wäre ${when}, der Raum ist heute aber nur bis ${timeFormat.format(state.closes)} offen. Eine freie Zeit an einem anderen Tag wählst du im Wochenplan.`
          : `${remote} Buchungen gehen also frühestens ab ${when}. ${later}`,
    };
  }
  // Schluss oder die nächste Buchung kommt zu bald
  return {
    text:
      state.freeUntil.getTime() === state.closes?.getTime()
        ? `Der Raum schließt um ${until}, das reicht nicht mehr für ${SPONTANEOUS_MIN_MINUTES} Minuten.`
        : `Nur bis ${until} frei, das reicht nicht für ${SPONTANEOUS_MIN_MINUTES} Minuten.`,
    hint: later,
  };
}

/**
 * Bereich „Buchen“ der Raumseite: „Jetzt buchen“ (Spontanbuchung ab jetzt plus Vorlauf, auf die
 * Viertelstunde aufgerundet, 30 bis 60 Minuten in der freien Zeit; `roomNow`) und „Zeit wählen“
 * (springt zum Wochenplan). Beide führen in denselben Buchungsdialog wie die Timeline, in dem man
 * bestätigt. Geht „Jetzt buchen“ nicht, bleibt die Schaltfläche erreichbar (`aria-disabled`) und
 * sagt, warum.
 */
export function RoomBookPanel({
  room,
  state,
  todayState,
  onRetryToday,
  now,
  lead,
  onChooseTime,
  className,
}: {
  room: RoomDetails;
  /** Lage jetzt aus der Belegung (mit der Uhr der Seite); `null`, solange sie lädt. */
  state: RoomNow | null;
  todayState: 'pending' | 'error' | 'ready';
  onRetryToday: () => void;
  now: Date;
  /**
   * Vorlauf nach dem simulierten MCI-Netz (ohne Wahl „nicht im MCI-Netz“), mit dem
   * `state.spontaneous` gerechnet ist.
   */
  lead: LeadTime | null;
  onChooseTime: () => void;
  className?: string;
}) {
  const headingId = useId();
  const textId = useId();
  const hintId = useId();
  const [draft, setDraft] = useState<BookingDraft | null>(null);
  const ready = room.status === 'FREE' && Boolean(state?.spontaneous);
  const { text, hint } = describeNow(room, state, todayState, now, lead);

  function bookNow() {
    // Genau der Vorschlag, den der Text nennt (eine Rechnung mit der Uhr der Seite). Neu gerechnet
    // mit der Uhr des Klicks fiel er an einer Viertelstunde weg (12:30:20: ab 12:45 blieben nur 15
    // Minuten), und der Klick tat nichts. Ist der Beginn inzwischen zu früh (Vorlauf), sagt das der
    // Dialog mit der frühesten Zeit; geht es gar nicht, sagt der Text darüber, warum.
    const selection = ready ? state?.spontaneous : undefined;
    if (!selection) return;
    setDraft({
      roomId: room.id,
      roomName: room.name,
      buildingName: room.buildingName,
      start: selection.start,
      end: selection.end,
      spontaneous: true,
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
              hier liegt, bliebe er sonst nicht auf der Schaltfläche. Geht „Jetzt buchen“ nicht,
              tritt sie zurück (umrandet, gedämpft) und „Zeit wählen“ wird die Hauptaktion; ein
              großer grauer Block hätte das Feld beherrscht, obwohl dort nichts zu tun ist. Im
              Kontrastmodus zeigt GrayText, dass sie gerade nicht geht. Bei großer Schrift am Handy
              brechen beide Beschriftungen um, statt über den Rand zu ragen (INT-46). */}
          <Button
            size={ready ? 'lg' : 'md'}
            variant={ready ? 'primary' : 'secondary'}
            fullWidth
            wrap
            aria-disabled={!ready || undefined}
            aria-describedby={hint ? `${textId} ${hintId}` : textId}
            className="aria-disabled:border-line aria-disabled:bg-surface aria-disabled:text-ink-3 aria-disabled:hover:border-line aria-disabled:hover:bg-surface aria-disabled:active:border-line aria-disabled:active:bg-surface forced-colors:aria-disabled:forced-color-adjust-none forced-colors:aria-disabled:border-[color:GrayText] forced-colors:aria-disabled:bg-[color:Canvas] forced-colors:aria-disabled:text-[color:GrayText]"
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
        <Button
          variant={ready ? 'secondary' : 'primary'}
          size={ready ? 'md' : 'lg'}
          fullWidth
          wrap
          onClick={onChooseTime}
        >
          Zeit wählen
        </Button>
      </Surface>
      <BookingSheet draft={draft} onClose={() => setDraft(null)} />
    </section>
  );
}
