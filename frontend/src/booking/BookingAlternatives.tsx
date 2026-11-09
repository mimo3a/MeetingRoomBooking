import { forwardRef, useId, useLayoutEffect, useRef, type ReactNode, type RefObject } from 'react';
import { Link } from 'react-router-dom';
import type { RoomOption, TimeOption } from '@/booking/alternatives';
import { BOOKING_RULES } from '@/booking/rules';
import { cn } from '@/lib/cn';
import { walkShortLabel } from '@/rooms/roomFacts';
import { splitRoomName, timeRange } from '@/timeline/labels';

/** Woher die Vorschläge kommen: vom Server, noch unterwegs, oder selbst gerechnet, weil er fehlt. */
export type AlternativesSource = 'server' | 'loading' | 'fallback';

const groupHeading = 'text-label font-semibold text-ink';
// Sätze unter einer Gruppe nennen Namen aus den Daten (Gebäude im Link): ein langer Name ohne
// Leerzeichen bricht um, statt bei 320 px aus dem Dialog zu ragen (Prüfung G4)
const groupText = 'text-meta text-ink-2 wrap-anywhere';
const optionButton = cn(
  'pressable flex min-h-12 w-full cursor-pointer flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-control border border-line-strong bg-surface px-4 py-2 text-left text-ink',
  'hover:border-ink-3 hover:bg-surface-2 active:border-ink-3 active:bg-surface-2',
);
/** „Beamer und Whiteboard“, „barrierefrei, Beamer und Whiteboard“. */
const tagList = new Intl.ListFormat('de', { style: 'long', type: 'conjunction' });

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
 * die Zeilen oder ein Satz, warum es keine gibt. Die Überschrift nimmt den Fokus, wenn ein
 * Vorschlag mit dem Fokus verschwindet (`tabIndex` -1).
 */
function Group({
  title,
  description,
  headingRef,
  children,
}: {
  title: string;
  description?: string;
  headingRef: RefObject<HTMLHeadingElement>;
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
        <h4 id={titleId} ref={headingRef} tabIndex={-1} className={groupHeading}>
          {title}
        </h4>
        {description && (
          <p id={descriptionId} className={groupText}>
            {description}
          </p>
        )}
      </div>
      {children}
    </div>
  );
}

/**
 * Ein Raum als Zeile: Code in der Schildstimme, Name, Plätze und Gehzeit, fehlende Ausstattung des
 * Wunschraums („ohne Whiteboard“, Prüfung G3), „Übernehmen“.
 */
function RoomButton({
  option,
  onChoose,
  onFocus,
}: {
  option: RoomOption;
  onChoose: () => void;
  onFocus: (element: HTMLButtonElement) => void;
}) {
  const { code, label } = splitRoomName(option.roomName);
  const seats = option.seats === 1 ? '1 Platz' : `${option.seats} Plätze`;
  return (
    <button
      type="button"
      onClick={onChoose}
      onFocus={(event) => onFocus(event.currentTarget)}
      className={optionButton}
    >
      <span className="flex min-w-0 flex-col wrap-anywhere">
        {/* Vorgelesen „I-0.15 Projektraum, 10 Plätze, 3 Min Gehzeit, ohne Whiteboard, Übernehmen“:
          die Kommas nur für Screenreader, sichtbar trennt der Punkt */}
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
          {option.missingTags.length > 0 && (
            <>
              <span aria-hidden="true"> · </span>
              <span className="sr-only">,</span> ohne{' '}
              <bdi>{tagList.format(option.missingTags)}</bdi>
            </>
          )}
        </span>
      </span>
      <Adopt />
    </button>
  );
}

/** Der Vorschlag, der zuletzt den Fokus hatte, und wohin der Fokus geht, wenn er verschwindet. */
interface Focused {
  element: HTMLElement;
  gone: string;
  heading: RefObject<HTMLHeadingElement>;
}

/**
 * „Andere Möglichkeiten“ im Buchungsdialog, wenn die Zeit belegt ist oder das Limit greift
 * (Vorschau oder 409), in drei Gruppen wie in CLAUDE.md (Hauptszenario, Schritt 5). Die Vorschläge
 * kommen vom Server (INT-25): nach einem 409 aus der Antwort, in der Vorschau von
 * `GET /bookings/alternatives`. Ein Tipp auf eine Zeit übernimmt sie in Beginn und Ende, ein Tipp
 * auf einen Raum wechselt den Dialog dorthin (gleiche Zeit, Vorlauf und Gehzeit des neuen Raums).
 *
 * Solange der Server sucht, stehen die anderen Zeiten schon da, selbst gerechnet aus der Belegung
 * (`alternatives.ts`, `otherTimes`), damit der Abschnitt beim Wechsel zwischen zwei belegten Zeiten
 * nicht auf eine Zeile zusammenfällt (Prüfung G6); nur die Raumgruppen sagen „werden gesucht“.
 * Scheitert die Abfrage, bleibt es bei diesen Zeiten, und die Raumgruppen führen in die Raumsuche
 * mit derselben Zeit, statt Vorschläge vorzutäuschen. Gibt es in einer Raumgruppe nichts, steht
 * dort ein Satz und derselbe Weg; hat die Person zur Wunschzeit schon das Limit, sagt die Gruppe
 * das statt „kein Raum frei“ (Prüfung G1).
 *
 * Verschwindet der Vorschlag, auf dem der Fokus steht (der Abruf alle 15 s kennt ihn nicht mehr),
 * geht der Fokus auf die Überschrift seiner Gruppe, und `onGone` sagt, was weg ist (Prüfung G5).
 */
export const BookingAlternatives = forwardRef<
  HTMLHeadingElement,
  {
    source: AlternativesSource;
    /** (a) Freie Fenster gleicher Dauer im selben Raum (vom Server oder selbst gerechnet). */
    times: TimeOption[];
    /** (b) Andere Räume mit mindestens derselben Ausstattung und ähnlich vielen Plätzen. */
    otherRooms: RoomOption[];
    /** (c) Größere Räume im selben Gebäude, mit fehlender Ausstattung. */
    largerRooms: RoomOption[];
    /** Die Person hat zur Wunschzeit schon so viele Buchungen, wie gleichzeitig gehen. */
    limited: boolean;
    durationMinutes: number;
    /** Raumsuche zur selben Zeit, ohne und mit Mindestplätzen (Adresse der Raumliste). */
    otherRoomsPath: string;
    largerRoomsPath: string;
    buildingName: string | undefined;
    onAdopt: (option: TimeOption) => void;
    onSwitchRoom: (option: RoomOption) => void;
    /** Ein Link verlässt den Dialog: vorher schließen. */
    onLeave: () => void;
    /** Ein Vorschlag mit dem Fokus ist weg: der Satz für die Live-Region. */
    onGone: (text: string) => void;
  }
>(function BookingAlternatives(
  {
    source,
    times,
    otherRooms,
    largerRooms,
    limited,
    durationMinutes,
    otherRoomsPath,
    largerRoomsPath,
    buildingName,
    onAdopt,
    onSwitchRoom,
    onLeave,
    onGone,
  },
  headingRef,
) {
  const headingId = useId();
  const timesHeading = useRef<HTMLHeadingElement>(null);
  const otherHeading = useRef<HTMLHeadingElement>(null);
  const largerHeading = useRef<HTMLHeadingElement>(null);
  const focused = useRef<Focused | null>(null);

  // Nach jedem Zeichnen: Ist der Vorschlag mit dem Fokus verschwunden und der Fokus mit ihm (nicht
  // woanders hin gewandert), auf die Überschrift seiner Gruppe. Vor dem Beobachter von Radix, der
  // den Fokus sonst ohne Ansage auf den Dialog setzt
  useLayoutEffect(() => {
    const last = focused.current;
    if (!last || last.element.isConnected) return;
    focused.current = null;
    const active = document.activeElement;
    if (active && active !== document.body && active.isConnected) return;
    last.heading.current?.focus();
    onGone(last.gone);
  });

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
  const max = BOOKING_RULES.maxParallelPerUser;
  const rooms = (options: RoomOption[], heading: RefObject<HTMLHeadingElement>) => (
    <ul className="flex flex-col gap-2">
      {options.map((option) => (
        <li key={option.roomId}>
          <RoomButton
            option={option}
            onChoose={() => onSwitchRoom(option)}
            onFocus={(element) => {
              focused.current = {
                element,
                gone: `${option.roomName} ist zu dieser Zeit nicht mehr buchbar.`,
                heading,
              };
            }}
          />
        </li>
      ))}
    </ul>
  );
  /** Inhalt einer Raumgruppe je nach Lage. */
  const roomGroup = (
    kind: 'other' | 'larger',
    options: RoomOption[],
    heading: RefObject<HTMLHeadingElement>,
  ) => {
    const link = kind === 'other' ? otherLink : largerLink;
    const what = kind === 'other' ? 'ähnlicher' : 'größerer';
    if (limited) {
      return (
        <p className={groupText}>
          Zu dieser Zeit hast du schon {max} Buchungen, deshalb geht auch kein {what} Raum.
        </p>
      );
    }
    if (source === 'loading') {
      return (
        <p className={groupText}>
          {kind === 'other' ? 'Ähnliche' : 'Größere'} Räume werden gesucht.
        </p>
      );
    }
    if (source === 'fallback') {
      return (
        <p className={groupText}>
          Vorschläge für {kind === 'other' ? 'andere' : 'größere'} Räume lassen sich gerade nicht
          laden. {link}
        </p>
      );
    }
    return options.length > 0 ? (
      rooms(options, heading)
    ) : (
      <p className={groupText}>
        Zu dieser Zeit ist kein {what} Raum frei. {link}
      </p>
    );
  };
  // Die Regel der Gruppe nur, wenn darunter Vorschläge des Servers stehen (können)
  const describe = !limited && source === 'server';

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

      <Group title="Andere Zeit, gleicher Raum" headingRef={timesHeading}>
        {times.length > 0 ? (
          // Zeilen statt Kacheln (Leitsystem: Listen sind Zeilen); jede ist eine Schaltfläche mit
          // der Zeit als Schild und dem Verb, das sagt, was ein Tipp tut
          <ul className="flex flex-col gap-2">
            {times.map((option) => (
              <li key={option.start.getTime()}>
                <button
                  type="button"
                  onClick={() => onAdopt(option)}
                  onFocus={(event) => {
                    focused.current = {
                      element: event.currentTarget,
                      gone: `${timeRange(option.start, option.end)} ist nicht mehr buchbar.`,
                      heading: timesHeading,
                    };
                  }}
                  className={optionButton}
                >
                  <span className="schild text-xl">{timeRange(option.start, option.end)}</span>
                  <Adopt />
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className={groupText}>
            An diesem Tag ist keine Zeit mit {durationMinutes} Minuten mehr frei. Wähle einen
            anderen Tag oder eine kürzere Dauer.
          </p>
        )}
      </Group>

      <Group
        title="Anderer Raum, gleiche Zeit"
        description={
          describe
            ? 'Mindestens dieselbe Ausstattung, ähnlich viele Plätze, kürzeste Gehzeit zuerst.'
            : undefined
        }
        headingRef={otherHeading}
      >
        {roomGroup('other', otherRooms, otherHeading)}
      </Group>
      <Group
        title="Größerer Raum"
        description={
          describe
            ? `Mehr Plätze im ${buildingName ?? 'selben Gebäude'}, der kleinste zuerst. Fehlt Ausstattung, steht sie dabei.`
            : undefined
        }
        headingRef={largerHeading}
      >
        {roomGroup('larger', largerRooms, largerHeading)}
      </Group>
    </section>
  );
});
