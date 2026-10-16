import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Notice } from '@/components/ui/Notice';
import { Sheet } from '@/components/ui/Sheet';
import { TextField } from '@/components/ui/TextField';
import { dateFormat, timeFormat } from '@/lib/time';
import { atClockTime, wallClock } from '@/lib/zone';

/** Was der Buchungsdialog vorausfüllt: Raum, Tag und Zeit aus der Timeline. */
export interface BookingDraft {
  roomId: number;
  roomName: string;
  /** Gebäude, wenn die Seite es kennt (Gebäudeansicht). */
  buildingName?: string;
  start: Date;
  end: Date;
  /** Die freie Lücke, aus der die Wahl stammt; außerhalb davon ist der Raum nicht frei. */
  freeFrom: Date;
  freeUntil: Date;
}

const QUARTER = 15;

/**
 * `HH:MM` in Wiener Zeit für ein Zeitfeld; `timeFormat` liefert Wiener Zeit, aber nicht garantiert
 * dieses Format. Die Felder meinen immer Wiener Zeit, auch auf einem Gerät in einer anderen Zone.
 */
function fieldValue(date: Date): string {
  const { hour, minute } = wallClock(date);
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

function check(
  draft: BookingDraft,
  from: string,
  to: string,
): { start?: string; end?: string; range?: [Date, Date] } {
  const start = atClockTime(draft.start, from);
  const end = atClockTime(draft.start, to);
  const errors: { start?: string; end?: string } = {};
  if (!start) errors.start = 'Wähle eine Uhrzeit.';
  else if (wallClock(start).minute % QUARTER !== 0)
    errors.start = 'Wähle eine volle Viertelstunde.';
  else if (start < draft.freeFrom)
    errors.start = `Frei ist der Raum ab ${timeFormat.format(draft.freeFrom)}.`;
  // Ein Beginn hinter der freien Lücke fiele sonst erst beim Ende auf, und dort mit falschem Grund
  else if (start >= draft.freeUntil)
    errors.start = `Frei ist der Raum nur bis ${timeFormat.format(draft.freeUntil)}.`;
  if (!end) errors.end = 'Wähle eine Uhrzeit.';
  else if (wallClock(end).minute % QUARTER !== 0) errors.end = 'Wähle eine volle Viertelstunde.';
  else if (start && end <= start) errors.end = 'Das Ende muss nach dem Beginn liegen.';
  else if (end > draft.freeUntil)
    errors.end = `Frei ist der Raum bis ${timeFormat.format(draft.freeUntil)}.`;
  if (errors.start || errors.end || !start || !end) return errors;
  return { range: [start, end] };
}

function BookingForm({ draft }: { draft: BookingDraft }) {
  const [from, setFrom] = useState(() => fieldValue(draft.start));
  const [to, setTo] = useState(() => fieldValue(draft.end));
  const result = check(draft, from, to);

  return (
    <div className="flex flex-col gap-5 pb-2">
      <dl className="grid grid-cols-[3.5rem_minmax(0,1fr)] items-baseline gap-x-3 gap-y-1.5">
        <dt className="text-meta text-ink-2">Raum</dt>
        <dd className="min-w-0 font-semibold wrap-anywhere">
          <bdi>{draft.roomName}</bdi>
          {draft.buildingName && (
            <span className="font-normal text-ink-2">
              , <bdi>{draft.buildingName}</bdi>
            </span>
          )}
        </dd>
        <dt className="text-meta text-ink-2">Tag</dt>
        <dd className="font-semibold">{dateFormat.format(draft.start)}</dd>
      </dl>

      <div className="grid grid-cols-2 gap-3">
        <TextField
          label="Von"
          type="time"
          step={QUARTER * 60}
          value={from}
          onChange={(event) => setFrom(event.target.value)}
          error={result.start}
        />
        <TextField
          label="Bis"
          type="time"
          step={QUARTER * 60}
          value={to}
          onChange={(event) => setTo(event.target.value)}
          hint={`Frei bis ${timeFormat.format(draft.freeUntil)}`}
          error={result.end}
        />
      </div>

      {/* Wie auf den Zeichenflächen: die Auswahl gestrichelt in MCI-Blau, die Zeit als Schild.
          Höflich vorgelesen wird, was gerade gilt: die Auswahl oder, solange sie nicht geht, der
          Grund. Die Fehler am Feld selbst sind keine Warnungen (Tippen in „Von“ meldete sonst
          bei jeder Ziffer etwas Neues dazwischen). */}
      <p aria-live="polite" className="flex min-h-7 flex-wrap items-center gap-x-3 gap-y-1">
        {!result.range && (
          <span className="sr-only">
            {[result.start && `Von: ${result.start}`, result.end && `Bis: ${result.end}`]
              .filter(Boolean)
              .join(' ')}
          </span>
        )}
        {result.range && (
          <>
            <span
              aria-hidden="true"
              className="h-3 w-7 shrink-0 rounded-block border border-dashed border-accent bg-accent-soft"
            />
            <span className="text-label text-ink-2">Deine Auswahl</span>{' '}
            <span className="schild text-xl">
              {timeFormat.format(result.range[0])} bis {timeFormat.format(result.range[1])}
            </span>
          </>
        )}
      </p>

      {/* Buchen kommt mit dem echten Buchungsdialog (INT-27) und der Buchungs-API (INT-24) */}
      <Notice>
        Buchen ist noch nicht freigeschaltet. Sobald es geht, bestätigst du hier Raum und Zeit.
      </Notice>
    </div>
  );
}

/**
 * Buchungsdialog „Raum buchen“, vorausgefüllt aus der Timeline: Raum, Tag, Von und Bis
 * (Viertelstunden, änderbar, geprüft gegen die freie Lücke). Offen, solange `draft` gesetzt ist.
 *
 * Noch ohne Absenden: die Buchungs-API gibt es erst mit INT-24, den echten Dialog mit Vorschau und
 * Alternativen mit INT-27. Bis dahin sagt der Dialog das offen, statt eine Buchung vorzutäuschen.
 */
export function BookingSheet({
  draft,
  onClose,
}: {
  draft: BookingDraft | null;
  onClose: () => void;
}) {
  return (
    <Sheet
      open={draft !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title="Raum buchen"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Abbrechen
          </Button>
          <Button disabled>Buchen</Button>
        </>
      }
    >
      {/* Neue Auswahl, neues Formular: Von und Bis beginnen wieder bei der Vorauswahl */}
      {draft && (
        <BookingForm
          key={`${draft.roomId}-${draft.start.getTime()}-${draft.end.getTime()}`}
          draft={draft}
        />
      )}
    </Sheet>
  );
}
