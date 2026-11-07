import { forwardRef, useId, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { RoomOption, TimeOption } from '@/booking/alternatives';
import { cn } from '@/lib/cn';
import { walkShortLabel } from '@/rooms/roomFacts';
import { splitRoomName, timeRange } from '@/timeline/labels';

/** Woher die Vorschläge kommen: vom Server, noch unterwegs, oder selbst gerechnet, weil er fehlt. */
export type AlternativesSource = 'server' | 'loading' | 'fallback';

const groupHeading = 'text-label font-semibold text-ink';
const optionButton = cn(
  'pressable flex min-h-12 w-full cursor-pointer flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-control border border-line-strong bg-surface px-4 py-2 text-left text-ink',
  'hover:border-ink-3 hover:bg-surface-2 active:border-ink-3 active:bg-surface-2',
);

/** Das Verb rechts in jeder Zeile; das Komma davor nur für Screenreader („…, Übernehmen“). */
function Adopt() {
  return (
    <>
      <span className="sr-only">,</span>{' '}
      <span className="text-label font-semibold text-accent">Übernehmen</span>
    </>
  );
}

/**
 * Eine Gruppe mit Überschrift (`role="group"`), darunter wahlweise eine Beschreibung der Regel,
 * die Zeilen oder ein Satz, warum es keine gibt.
 */
function Group({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  const titleId = useId();
  const descriptionId = useId();
  return (
    <div
      role="group"
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
      className="flex flex-col gap-2"
    >
      <div className="flex flex-col gap-0.5">
        <h4 id={titleId} className={groupHeading}>
          {title}
        </h4>
        {description && (
          <p id={descriptionId} className="text-meta text-ink-2 wrap-anywhere">
            {description}
          </p>
        )}
      </div>
      {children}
    </div>
  );
}

/** Ein Raum als Zeile: Code in der Schildstimme, Name, Plätze und Gehzeit, „Übernehmen“. */
function RoomButton({ option, onChoose }: { option: RoomOption; onChoose: () => void }) {
  const { code, label } = splitRoomName(option.roomName);
  const seats = option.seats === 1 ? '1 Platz' : `${option.seats} Plätze`;
  return (
    <button type="button" onClick={onChoose} className={optionButton}>
      <span className="flex min-w-0 flex-col wrap-anywhere">
        {/* Vorgelesen „I-0.15 Projektraum, 10 Plätze, 3 Min Gehzeit, Übernehmen“: die Kommas nur
          für Screenreader, sichtbar trennt der Punkt */}
        <span>
          {code && <span className="mr-2 schild text-xl">{code}</span>}
          {code && label && ' '}
          {label && (
            <span className="text-base font-medium">
              <bdi>{label}</bdi>
            </span>
          )}
          <span className="sr-only">,</span>
        </span>{' '}
        <span className="tnum text-meta text-ink-2">
          {seats}
          <span aria-hidden="true"> · </span>
          <span className="sr-only">,</span> {walkShortLabel(option.walkMinutes)}
        </span>
      </span>
      <Adopt />
    </button>
  );
}

/**
 * „Andere Möglichkeiten“ im Buchungsdialog, wenn die Zeit belegt ist (Vorschau oder 409), in drei
 * Gruppen wie in CLAUDE.md (Hauptszenario, Schritt 5). Die Vorschläge kommen vom Server (INT-25):
 * nach einem 409 aus der Antwort, in der Vorschau von `GET /bookings/alternatives`. Ein Tipp auf
 * eine Zeit übernimmt sie in Beginn und Ende, ein Tipp auf einen Raum wechselt den Dialog dorthin
 * (gleiche Zeit, Vorlauf und Gehzeit des neuen Raums).
 *
 * Scheitert die Abfrage, rechnet der Dialog „andere Zeit“ selbst aus der Belegung
 * (`alternatives.ts`, `otherTimes`) und führt für andere und größere Räume in die Raumsuche mit
 * derselben Zeit, statt Vorschläge vorzutäuschen. Gibt es in einer Gruppe nichts, steht dort ein
 * Satz und derselbe Weg in die Raumsuche.
 */
export const BookingAlternatives = forwardRef<
  HTMLHeadingElement,
  {
    source: AlternativesSource;
    /** (a) Freie Fenster gleicher Dauer im selben Raum (vom Server oder selbst gerechnet). */
    times: TimeOption[];
    /** (b) Andere Räume mit gleicher Ausstattung und ähnlich vielen Plätzen; nur vom Server. */
    otherRooms: RoomOption[];
    /** (c) Größere Räume im selben Gebäude; nur vom Server. */
    largerRooms: RoomOption[];
    durationMinutes: number;
    /** Raumsuche zur selben Zeit, ohne und mit Mindestplätzen (Adresse der Raumliste). */
    otherRoomsPath: string;
    largerRoomsPath: string;
    buildingName: string | undefined;
    onAdopt: (option: TimeOption) => void;
    onSwitchRoom: (option: RoomOption) => void;
    /** Ein Link verlässt den Dialog: vorher schließen. */
    onLeave: () => void;
  }
>(function BookingAlternatives(
  {
    source,
    times,
    otherRooms,
    largerRooms,
    durationMinutes,
    otherRoomsPath,
    largerRoomsPath,
    buildingName,
    onAdopt,
    onSwitchRoom,
    onLeave,
  },
  headingRef,
) {
  const headingId = useId();
  const building = buildingName ? <bdi>{buildingName}</bdi> : null;
  const otherLink = (
    <Link to={otherRoomsPath} onClick={onLeave}>
      Freie Räume zu dieser Zeit
    </Link>
  );
  const largerLink = (
    <Link to={largerRoomsPath} onClick={onLeave}>
      {building ? <>Größere Räume im {building}</> : 'Größere Räume'}
    </Link>
  );
  const rooms = (options: RoomOption[]) => (
    <ul className="flex flex-col gap-2">
      {options.map((option) => (
        <li key={option.roomId}>
          <RoomButton option={option} onChoose={() => onSwitchRoom(option)} />
        </li>
      ))}
    </ul>
  );

  return (
    <section
      aria-labelledby={headingId}
      aria-busy={source === 'loading' || undefined}
      className="flex flex-col gap-4 border-t border-line pt-4"
    >
      {/* tabIndex -1: nach einem Konflikt springt der Fokus hierher */}
      <h3 id={headingId} ref={headingRef} tabIndex={-1} className="schild text-xl">
        Andere Möglichkeiten
      </h3>

      {source === 'loading' ? (
        <p className="text-meta text-ink-2">Freie Zeiten und Räume werden gesucht.</p>
      ) : (
        <>
          <Group title="Andere Zeit, gleicher Raum">
            {times.length > 0 ? (
              // Zeilen statt Kacheln (Leitsystem: Listen sind Zeilen); jede ist eine Schaltfläche
              // mit der Zeit als Schild und dem Verb, das sagt, was ein Tipp tut
              <ul className="flex flex-col gap-2">
                {times.map((option) => (
                  <li key={option.start.getTime()}>
                    <button type="button" onClick={() => onAdopt(option)} className={optionButton}>
                      <span className="schild text-xl">{timeRange(option.start, option.end)}</span>
                      <Adopt />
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
          </Group>

          {source === 'fallback' ? (
            <>
              <Group title="Anderer Raum, gleiche Zeit">
                <p className="text-meta text-ink-2">
                  Vorschläge für andere Räume lassen sich gerade nicht laden. {otherLink}
                </p>
              </Group>
              <Group title="Größerer Raum">
                <p className="text-meta text-ink-2">
                  Vorschläge für größere Räume lassen sich gerade nicht laden. {largerLink}
                </p>
              </Group>
            </>
          ) : (
            <>
              <Group
                title="Anderer Raum, gleiche Zeit"
                description="Gleiche Ausstattung, ähnlich viele Plätze, kürzeste Gehzeit zuerst."
              >
                {otherRooms.length > 0 ? (
                  rooms(otherRooms)
                ) : (
                  <p className="text-meta text-ink-2">
                    Zu dieser Zeit ist kein ähnlicher Raum frei. {otherLink}
                  </p>
                )}
              </Group>
              <Group
                title="Größerer Raum"
                description={
                  buildingName
                    ? `Mehr Plätze im ${buildingName}, der kleinste zuerst.`
                    : 'Mehr Plätze im selben Gebäude, der kleinste zuerst.'
                }
              >
                {largerRooms.length > 0 ? (
                  rooms(largerRooms)
                ) : (
                  <p className="text-meta text-ink-2">
                    Zu dieser Zeit ist kein größerer Raum frei. {largerLink}
                  </p>
                )}
              </Group>
            </>
          )}
        </>
      )}
    </section>
  );
});
