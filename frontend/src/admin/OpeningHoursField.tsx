import type { ReactNode } from 'react';
import type { Weekday } from '@/api/admin';
import { dayKey, type FormErrors } from '@/admin/facilityForms';
import { openFieldId, weekdayNames, type DayHours } from '@/admin/openingHours';
import { Checkbox } from '@/components/ui/Checkbox';
import { cn } from '@/lib/cn';

interface OpeningHoursFieldProps {
  /**
   * Präfix der IDs; das Zeitfeld „von“ eines Tages heißt `<idPrefix>-MONDAY-open`. Die Gruppe
   * selbst trägt `idPrefix`: dorthin springt der Fokus bei einem Fehler zu allen Tagen.
   */
  idPrefix: string;
  legend: ReactNode;
  hint?: ReactNode;
  rows: DayHours[];
  onChange: (rows: DayHours[]) => void;
  /**
   * Beschriftung des Hakens für einen Tag ohne eigene Zeit: beim Gebäude „Geschlossen“, beim Raum
   * „Wie das Gebäude“.
   */
  unsetLabel: string;
  /** Was an einem Tag ohne eigene Zeit gilt, z. B. die Zeit des Gebäudes. */
  unsetText?: (weekday: Weekday) => string;
  /** Fehler je Tag (`day:MONDAY`) und zu den Öffnungszeiten insgesamt (`openingHours`). */
  errors: FormErrors;
}

/**
 * Öffnungszeiten je Wochentag, für Gebäude und Räume. Jede Zeile: der Tag, ein Haken für „keine
 * eigene Zeit“ (Gebäude: geschlossen, Raum: wie das Gebäude) und, wenn er nicht gesetzt ist, die
 * Zeitfelder „von“ und „bis“. Ein Intervall pro Tag, wie im Datenmodell. Am Handy stehen die
 * Zeitfelder unter Tag und Haken, ab 640 px in derselben Zeile. Die Reihenfolge im Dokument ist
 * auf jeder Breite die sichtbare.
 *
 * Große Schrift am Handy (INT-46): Passen Tag und Haken nicht nebeneinander, rutscht der Haken in
 * die nächste Zeile (`flex-wrap`). Vorher, im Raster mit `minmax(0,1fr)` für den Tag, lag der Tag
 * dann unter dem Haken, bei 320 px und 200 % „Donnerstag“ 149 px, beim Raum („Wie das Gebäude“)
 * schon ab 125 %.
 */
export function OpeningHoursField({
  idPrefix,
  legend,
  hint,
  rows,
  onChange,
  unsetLabel,
  unsetText,
  errors,
}: OpeningHoursFieldProps) {
  const hintId = `${idPrefix}-hint`;
  const errorId = `${idPrefix}-error`;
  const groupError = errors.openingHours;

  function update(index: number, patch: Partial<DayHours>) {
    onChange(rows.map((row, position) => (position === index ? { ...row, ...patch } : row)));
  }

  return (
    <fieldset
      id={idPrefix}
      tabIndex={-1}
      className="min-w-0"
      aria-describedby={
        [hint ? hintId : null, groupError ? errorId : null].filter(Boolean).join(' ') || undefined
      }
    >
      <legend className="text-sm font-medium text-ink">{legend}</legend>
      {hint && (
        <p id={hintId} className="mt-1 text-meta text-ink-2">
          {hint}
        </p>
      )}
      <ul className="mt-2 border-b border-line">
        {rows.map((row, index) => {
          const name = weekdayNames[row.weekday];
          const dayError = errors[dayKey(row.weekday)];
          const dayErrorId = `${idPrefix}-${row.weekday}-error`;
          // `min-w-fit`: nie schmaler als der Inhalt. Das Format kommt von der Sprache des Browsers;
          // in englischem Chrome („07:00 AM“, 133 px) schnitt `w-28` (112 px) „AM“/„PM“ ab
          // (Bug INT-74)
          const timeClasses = cn(
            'tnum h-12 w-28 min-w-fit rounded-control border bg-surface px-3 text-base text-ink md:h-11',
            'transition-[border-color] duration-fast ease-out-strong',
            dayError
              ? 'border-danger'
              : 'border-line-strong hover:border-ink-3 focus-visible:border-focus',
          );
          return (
            <li
              key={row.weekday}
              className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-line py-2 sm:grid sm:grid-cols-[6.5rem_auto_minmax(0,1fr)]"
            >
              <span className="grow text-base font-medium text-ink">{name}</span>
              <Checkbox
                // Leerzeichen außerhalb des versteckten Teils: sonst klebt der Name zusammen
                label={
                  <span>
                    {unsetLabel} <span className="sr-only">am {name}</span>
                  </span>
                }
                checked={!row.set}
                onChange={(event) => update(index, { set: !event.target.checked })}
              />
              {(row.set || unsetText) && (
                <div className="flex min-h-12 basis-full flex-wrap items-center gap-2 md:min-h-11">
                  {row.set ? (
                    <>
                      <input
                        type="time"
                        id={openFieldId(idPrefix, row.weekday)}
                        aria-label={`${name} von`}
                        value={row.open}
                        onChange={(event) => update(index, { open: event.target.value })}
                        aria-invalid={dayError ? true : undefined}
                        aria-describedby={dayError ? dayErrorId : undefined}
                        className={timeClasses}
                      />
                      <span className="text-sm text-ink-2">bis</span>
                      <input
                        type="time"
                        aria-label={`${name} bis`}
                        value={row.close}
                        onChange={(event) => update(index, { close: event.target.value })}
                        aria-invalid={dayError ? true : undefined}
                        aria-describedby={dayError ? dayErrorId : undefined}
                        className={timeClasses}
                      />
                    </>
                  ) : (
                    unsetText && (
                      <span className="tnum text-sm text-ink-2">{unsetText(row.weekday)}</span>
                    )
                  )}
                </div>
              )}
              {dayError && (
                <p
                  id={dayErrorId}
                  className="col-span-full basis-full text-sm font-medium text-danger"
                >
                  {dayError}
                </p>
              )}
            </li>
          );
        })}
      </ul>
      {groupError && (
        <p id={errorId} className="mt-2 text-sm font-medium text-danger">
          {groupError}
        </p>
      )}
    </fieldset>
  );
}
