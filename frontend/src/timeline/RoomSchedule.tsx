import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { CloudOff, DoorClosed } from 'lucide-react';
import { useId, useMemo, useState, type Ref } from 'react';
import { Link } from 'react-router-dom';
import { ApiError } from '@/api/client';
import { fetchRoomTimeline } from '@/api/timeline';
import { BookingSheet, type BookingDraft } from '@/booking/BookingSheet';
import { leadNote, proposedStart, type LeadTime } from '@/booking/rules';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Skeleton } from '@/components/ui/Skeleton';
import { ToggleButton } from '@/components/ui/ToggleButton';
import { cn } from '@/lib/cn';
import { zonedFormat } from '@/lib/time';
import { useMinuteClock } from '@/lib/useMinuteClock';
import { loadErrorText } from '@/lib/loadError';
import { addDays, isoDate, isSameDay, parseIsoDate, startOfDay, wallClock } from '@/lib/zone';
import { roomDayRows } from '@/timeline/fromApi';
import { longDay } from '@/timeline/labels';
import type { SlotSelection } from '@/timeline/slots';
import { Timeline, type TimelineView } from '@/timeline/Timeline';

/**
 * Wie die Raumseite (15 s): Die erste Woche ab heute ist dieselbe Abfrage wie die Belegung der
 * Raumseite (gleicher Schlüssel), TanStack fragt sie nur einmal ab.
 */
const POLL_INTERVAL_MS = 15_000;
const MS_PER_DAY = 86_400_000;

export type ScheduleSpan = 'day' | 'week';

const dayMonth = zonedFormat({ day: 'numeric', month: 'long' });
const dayOnly = zonedFormat({ day: 'numeric' });

/** „16. bis 22. Oktober“, über den Monatswechsel „28. Oktober bis 3. November“. */
function weekText(first: Date): string {
  const last = addDays(first, 6);
  if (wallClock(first).month === wallClock(last).month) {
    return `${dayOnly.format(first)}. bis ${dayMonth.format(last)}`;
  }
  return `${dayMonth.format(first)} bis ${dayMonth.format(last)}`;
}

function rangeText(span: ScheduleSpan, first: Date): string {
  return span === 'week' ? weekText(first) : longDay(first);
}

/**
 * Raumansicht der Timeline: ein Tag oder eine Woche eines Raums, eine Zeile je Tag. Die Woche
 * beginnt heute (sieben Tage ab dem gewählten Tag), nicht am Montag: sonst waren an einem Freitag
 * vier von sieben Zeilen „Vorbei“. Vor heute blättert sie nicht, gebucht wird ab jetzt. Lädt
 * `GET /rooms/{id}/timeline` und öffnet beim Wählen einer freien Zeit den Buchungsdialog. Für die
 * Raumdetails (INT-22).
 *
 * Mit `lead` (Netzwerk-Regel nach dem gewählten Standort, INT-29) bietet sie heute erst ab jetzt
 * plus Vorlauf an, mit einer Minute Luft wie „Jetzt buchen“ (`proposedStart`); die freie Zeit davor
 * ist als „erst ab … buchbar“ gekennzeichnet, und ein Satz nennt Beginn und Grund.
 */
export function RoomSchedule({
  roomId,
  initialSpan = 'week',
  headingRef,
  lead = null,
  buildingName,
}: {
  roomId: number;
  initialSpan?: ScheduleSpan;
  /** Überschrift „Woche“ bzw. „Tag“: die Raumseite setzt mit „Zeit wählen“ den Fokus darauf. */
  headingRef?: Ref<HTMLHeadingElement>;
  /** Mindestvorlauf nach dem simulierten Standort; ohne (Raum lädt noch) ab jetzt. */
  lead?: LeadTime | null;
  /** Gebäude des Raums, für den Satz zum Vorlauf. */
  buildingName?: string;
}) {
  const headingId = useId();
  const now = useMinuteClock();
  const [span, setSpan] = useState<ScheduleSpan>(initialSpan);
  const [anchor, setAnchor] = useState(() => startOfDay(new Date()));
  const [draft, setDraft] = useState<BookingDraft | null>(null);
  // Die gewählte Darstellung (Raster oder Liste) bleibt beim Blättern und nach einem Fehler stehen
  const [view, setView] = useState<TimelineView>('grid');

  const first = anchor;
  const days = span === 'week' ? 7 : 1;
  const date = isoDate(first);
  const timeline = useQuery({
    queryKey: ['timeline', 'room', roomId, date, days],
    queryFn: () => fetchRoomTimeline(roomId, date, days),
    // Beim Blättern bleibt die alte Woche stehen, bis die neue da ist (kein Flackern)
    placeholderData: keepPreviousData,
    refetchInterval: POLL_INTERVAL_MS,
    refetchOnWindowFocus: 'always',
  });

  const data = timeline.data;
  // Welcher Zeitraum geladen ist, sagt die Antwort selbst (`from`/`to`): beim Blättern zeigt die
  // alte Woche bis zur neuen ihre eigenen Tage. Ein Tag hat bei der Zeitumstellung 23 oder 25 Stunden.
  const loaded = data
    ? {
        date: isoDate(new Date(data.from)),
        days: Math.max(
          1,
          Math.round((new Date(data.to).getTime() - new Date(data.from).getTime()) / MS_PER_DAY),
        ),
      }
    : null;
  const loadedDate = loaded?.date;
  const loadedDays = loaded?.days;
  const rows = useMemo(
    () => (data && loadedDate && loadedDays ? roomDayRows(data, loadedDate, loadedDays) : []),
    [data, loadedDate, loadedDays],
  );
  const loadedSpan: ScheduleSpan = loadedDays === 1 ? 'day' : 'week';
  const requested = rangeText(span, first);
  const shown = loadedDate ? rangeText(loadedSpan, parseIsoDate(loadedDate)) : requested;
  // Beginnt der Zeitraum heute oder früher (nach Mitternacht steht er noch auf gestern), geht es
  // nicht weiter zurück; „Heute“ ist nur aus, wenn er genau heute beginnt
  const atOrBeforeToday = startOfDay(now).getTime() >= first.getTime();
  const startsToday = isSameDay(first, now);
  const step = span === 'week' ? 7 : 1;

  // Frühester Beginn nach dem Mindestvorlauf; über die Zahl gemerkt, damit das Raster nur neu
  // rechnet, wenn er sich ändert (Minutentakt, anderer Standort)
  const fromTime = lead ? proposedStart(now, lead).getTime() : null;
  const bookableFrom = useMemo(
    () => (fromTime === null ? undefined : () => new Date(fromTime)),
    [fromTime],
  );
  // Der Satz dazu, solange heute im Plan steht und der Raum heute noch offen hat (und nur, wenn der
  // Vorlauf etwas sperrt: vor der Öffnung begrenzt die Öffnung, `leadNote` gibt dann `null`)
  const today = rows.find((row) => isSameDay(row.day, now));
  const note =
    lead && fromTime !== null && today?.opening && now < today.opening.close
      ? leadNote({
          lead,
          from: new Date(fromTime),
          now,
          open: today.opening.open,
          close: today.opening.close,
          buildingName: buildingName ?? '',
        })
      : null;

  function select(selection: SlotSelection) {
    if (!data) return;
    setDraft({
      roomId,
      roomName: data.roomName,
      start: selection.start,
      end: selection.end,
    });
  }

  if (timeline.error instanceof ApiError && timeline.error.status === 404) {
    return (
      <EmptyState
        icon={<DoorClosed className="size-6" />}
        title="Diesen Raum gibt es nicht"
        description="Vielleicht wurde er entfernt, oder du darfst ihn nicht buchen."
        action={
          <Button variant="secondary" asChild>
            <Link to="/">Zur Raumliste</Link>
          </Button>
        }
      />
    );
  }

  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-4">
      <div className="flex flex-wrap items-baseline gap-x-3.5 gap-y-1">
        {/* tabIndex -1: per Skript fokussierbar (Sprungziel), nicht in der Tab-Reihenfolge */}
        <h2 id={headingId} ref={headingRef} tabIndex={-1} className="schild text-2xl">
          {span === 'week' ? 'Woche' : 'Tag'}
        </h2>
        <p className="tnum text-sm text-ink-2">{requested}</p>
      </div>

      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        {/* Bei großer Schrift „Woche“ unter „Tag“ statt über den Rand (320 px, 200 %, INT-46) */}
        <div role="group" aria-label="Zeitraum" className="flex flex-wrap gap-2">
          <ToggleButton pressed={span === 'day'} onClick={() => setSpan('day')}>
            Tag
          </ToggleButton>
          <ToggleButton pressed={span === 'week'} onClick={() => setSpan('week')}>
            Woche
          </ToggleButton>
        </div>
        <div className="flex flex-wrap gap-2">
          {/* aria-disabled statt disabled: Eine deaktivierte Schaltfläche verlöre nach dem Klick
              den Fokus an die Seite, die Tastatur stünde wieder ganz oben */}
          {/* Klein (36 px, auf Touch 44 px Trefferfläche): so passen die drei am Handy in eine Zeile.
              Im Kontrastmodus ersetzt der Browser die gedämpften Farben; dort zeigt GrayText (wie bei
              „Jetzt buchen“), dass es gerade nicht geht */}
          <Button
            variant="secondary"
            size="sm"
            aria-disabled={atOrBeforeToday || undefined}
            className="aria-disabled:border-line aria-disabled:text-ink-3 aria-disabled:hover:bg-surface forced-colors:aria-disabled:border-[color:GrayText] forced-colors:aria-disabled:text-[color:GrayText]"
            onClick={() => {
              if (!atOrBeforeToday) {
                const earlier = addDays(anchor, -step);
                const today = startOfDay(new Date());
                setAnchor(earlier.getTime() < today.getTime() ? today : earlier);
              }
            }}
          >
            {span === 'week' ? 'Vorige Woche' : 'Voriger Tag'}
          </Button>
          <Button variant="secondary" size="sm" onClick={() => setAnchor(addDays(anchor, step))}>
            {span === 'week' ? 'Nächste Woche' : 'Nächster Tag'}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            aria-disabled={startsToday || undefined}
            className="aria-disabled:text-ink-3 aria-disabled:hover:bg-transparent forced-colors:aria-disabled:text-[color:GrayText]"
            onClick={() => {
              if (!startsToday) setAnchor(startOfDay(new Date()));
            }}
          >
            Heute
          </Button>
        </div>
      </div>

      {timeline.isPending && (
        <div>
          <p className="sr-only">Zeitplan wird geladen</p>
          <div aria-hidden="true" className="flex flex-col gap-3 pt-10">
            {Array.from({ length: days }, (_, index) => (
              <Skeleton key={index} className="h-8 w-full" />
            ))}
          </div>
        </div>
      )}

      {timeline.isError && !data && (
        <EmptyState
          headingLevel={3}
          icon={<CloudOff className="size-6" />}
          title="Zeitplan konnte nicht geladen werden"
          description={loadErrorText(timeline.error)}
          action={
            <Button variant="secondary" onClick={() => timeline.refetch()}>
              Erneut laden
            </Button>
          }
        />
      )}

      {data && timeline.isError && (
        <p role="alert" className="text-sm text-ink-2">
          Aktualisierung fehlgeschlagen. Der Zeitplan zeigt den letzten bekannten Stand.
        </p>
      )}

      {loaded && data && (
        <div
          aria-busy={timeline.isPlaceholderData}
          className={cn(
            'transition-opacity duration-fast ease-out-strong',
            timeline.isPlaceholderData && 'opacity-60',
          )}
        >
          <Timeline
            label={`${loadedSpan === 'week' ? 'Wochenplan' : 'Tagesplan'} ${data.roomName}, ${shown}`}
            rows={rows}
            now={now}
            rowKind="day"
            onSelectSlot={select}
            closedText={
              loadedSpan === 'week'
                ? 'In dieser Woche ist der Raum geschlossen.'
                : `Am ${shown}, ist der Raum geschlossen.`
            }
            view={view}
            onViewChange={setView}
            bookableFrom={bookableFrom}
            leadNote={note}
          />
        </div>
      )}

      <BookingSheet draft={draft} onClose={() => setDraft(null)} />
    </section>
  );
}
