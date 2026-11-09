import { useId } from 'react';
import type { SeriesRhythm } from '@/api/series';
import { TextField } from '@/components/ui/TextField';
import { ToggleButton } from '@/components/ui/ToggleButton';

/** „Wiederholen“: einmal (normale Buchung) oder als Serie. */
export type Repeat = 'ONCE' | SeriesRhythm;

const OPTIONS: { value: Repeat; label: string }[] = [
  { value: 'ONCE', label: 'Einmal' },
  { value: 'WEEKLY', label: 'Jede Woche' },
  { value: 'BIWEEKLY', label: 'Alle 2 Wochen' },
];

/**
 * „Wiederholen“ im Buchungsdialog (INT-94, docs/serienbuchungen.md 6.1), nur für Mitarbeitende und
 * Admins: Umschalter wie „Dauer“ (`role="group"` mit Namen, `ToggleButton compact`), bei einer Serie
 * das Datumsfeld „Bis“ (letzter möglicher Tag, einschließlich) mit Hinweis und Fehler am Feld, dazu
 * der Satz zum Auto-Storno. Die Umschalter brechen bei großer Schrift in eine zweite Zeile um,
 * statt ihre Wörter zu teilen.
 */
export function SeriesFields({
  repeat,
  onRepeat,
  untilId,
  until,
  onUntil,
  min,
  max,
  hint,
  error,
}: {
  repeat: Repeat;
  onRepeat: (repeat: Repeat) => void;
  /** ID des Feldes „Bis“ (Fokus nach einem Fehler). */
  untilId: string;
  until: string;
  onUntil: (value: string) => void;
  /** Tag des zweiten Termins und spätestes Enddatum (`JJJJ-MM-TT`). */
  min?: string;
  max?: string;
  /** Fehlt, wenn der Server einen Fehler an „Bis“ meldet: Dann steht nur sein Satz am Feld. */
  hint?: string;
  error?: string;
}) {
  const labelId = useId();
  return (
    <>
      <div className="flex flex-col gap-1.5">
        <span id={labelId} className="text-sm font-medium text-ink">
          Wiederholen
        </span>
        <div role="group" aria-labelledby={labelId} className="flex flex-wrap gap-1.5">
          {OPTIONS.map((option) => (
            <ToggleButton
              key={option.value}
              compact
              className="grow"
              pressed={repeat === option.value}
              onClick={() => onRepeat(option.value)}
            >
              {option.label}
            </ToggleButton>
          ))}
        </div>
      </div>
      {repeat !== 'ONCE' && (
        <div className="flex flex-col gap-1.5">
          <TextField
            id={untilId}
            label="Bis"
            type="date"
            min={min}
            max={max}
            value={until}
            onChange={(event) => onUntil(event.target.value)}
            hint={hint}
            error={error}
          />
          <p className="text-meta text-ink-2">
            Checkst du an zwei Terminen hintereinander nicht ein, storniert die App die übrigen
            Termine der Serie.
          </p>
        </div>
      )}
    </>
  );
}
