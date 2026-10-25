import { forwardRef, useId } from 'react';
import { Link } from 'react-router-dom';
import type { TimeOption } from '@/booking/alternatives';
import { cn } from '@/lib/cn';
import { timeRange } from '@/timeline/labels';

/**
 * „Andere Möglichkeiten“ im Buchungsdialog, wenn die Zeit belegt ist (Vorschau oder 409), in drei
 * Gruppen wie in CLAUDE.md (Hauptszenario, Schritt 5). „Andere Zeit“ rechnet der Dialog aus der
 * Belegung des Raums (`alternatives.ts`); ein Tipp übernimmt sie in Beginn und Ende. Andere und
 * größere Räume schlägt erst der Server vor (INT-25); bis dahin sagen die Gruppen das und führen
 * zur Raumsuche mit derselben Zeit, statt Vorschläge vorzutäuschen.
 */
export const BookingAlternatives = forwardRef<
  HTMLHeadingElement,
  {
    options: TimeOption[];
    durationMinutes: number;
    /** Raumsuche zur selben Zeit, ohne und mit Mindestplätzen (Adresse der Raumliste). */
    otherRoomsPath: string;
    largerRoomsPath: string;
    buildingName: string | undefined;
    onAdopt: (option: TimeOption) => void;
    /** Ein Link verlässt den Dialog: vorher schließen. */
    onLeave: () => void;
  }
>(function BookingAlternatives(
  { options, durationMinutes, otherRoomsPath, largerRoomsPath, buildingName, onAdopt, onLeave },
  headingRef,
) {
  const headingId = useId();
  const timeId = useId();
  const roomId = useId();
  const largerId = useId();
  const groupHeading = 'text-label font-semibold text-ink';
  // Vorschläge für Räume kommen vom Server (INT-25); bis dahin offen sagen und zur Suche führen
  const soon = 'Vorschläge dafür macht die App bald selbst. Bis dahin:';

  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-4 border-t border-line pt-4">
      {/* tabIndex -1: nach einem Konflikt springt der Fokus hierher */}
      <h3 id={headingId} ref={headingRef} tabIndex={-1} className="schild text-xl">
        Andere Möglichkeiten
      </h3>

      <div role="group" aria-labelledby={timeId} className="flex flex-col gap-2">
        <h4 id={timeId} className={groupHeading}>
          Andere Zeit, gleicher Raum
        </h4>
        {options.length > 0 ? (
          // Zeilen statt Kacheln (Leitsystem: Listen sind Zeilen); jede ist eine Schaltfläche mit
          // der Zeit als Schild und dem Verb, das sagt, was ein Tipp tut
          <ul className="flex flex-col gap-2">
            {options.map((option) => (
              <li key={option.start.getTime()}>
                <button
                  type="button"
                  onClick={() => onAdopt(option)}
                  className={cn(
                    'pressable flex min-h-12 w-full cursor-pointer flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-control border border-line-strong bg-surface px-4 py-2 text-left text-ink',
                    'hover:border-ink-3 hover:bg-surface-2 active:border-ink-3 active:bg-surface-2',
                  )}
                >
                  <span className="schild text-xl">{timeRange(option.start, option.end)}</span>
                  {/* Vorgelesen „11:00 bis 12:00, Übernehmen“; das Komma nur für Screenreader */}
                  <span className="sr-only">,</span>{' '}
                  <span className="text-label font-semibold text-accent">Übernehmen</span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-meta text-ink-2">
            An diesem Tag ist keine Zeit mit {durationMinutes} Minuten mehr frei. Wähle einen
            anderen Tag oder eine kürzere Dauer.
          </p>
        )}
      </div>

      <div role="group" aria-labelledby={roomId} className="flex flex-col gap-1">
        <h4 id={roomId} className={groupHeading}>
          Anderer Raum, gleiche Zeit
        </h4>
        <p className="text-meta text-ink-2">
          {soon}{' '}
          <Link to={otherRoomsPath} onClick={onLeave}>
            Freie Räume zu dieser Zeit
          </Link>
        </p>
      </div>

      <div role="group" aria-labelledby={largerId} className="flex flex-col gap-1">
        <h4 id={largerId} className={groupHeading}>
          Größerer Raum
        </h4>
        <p className="text-meta text-ink-2">
          {soon}{' '}
          <Link to={largerRoomsPath} onClick={onLeave}>
            {buildingName ? (
              <>
                Größere Räume im <bdi>{buildingName}</bdi>
              </>
            ) : (
              'Größere Räume'
            )}
          </Link>
        </p>
      </div>
    </section>
  );
});
