import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { CloudOff, DoorClosed } from 'lucide-react';
import { useId, useMemo, useState, type Ref } from 'react';
import { Link } from 'react-router-dom';
import { ApiError } from '@/api/client';
import { fetchRoomTimeline } from '@/api/timeline';
import { BookingSheet, type BookingDraft } from '@/booking/BookingSheet';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Skeleton } from '@/components/ui/Skeleton';
import { ToggleButton } from '@/components/ui/ToggleButton';
import { cn } from '@/lib/cn';
import { zonedFormat } from '@/lib/time';
import { useMinuteClock } from '@/lib/useMinuteClock';
import {
  addDays,
  isoDate,
  isSameDay,
  parseIsoDate,
  startOfDay,
  startOfWeek,
  wallClock,
} from '@/lib/zone';
import { roomDayRows } from '@/timeline/fromApi';
import { longDay } from '@/timeline/labels';
import type { SlotSelection } from '@/timeline/slots';
import { Timeline, type TimelineView } from '@/timeline/Timeline';

/** Seltener als die Raumliste: eine Woche ändert sich langsamer als der Status jetzt. */
const POLL_INTERVAL_MS = 30_000;

export type ScheduleSpan = 'day' | 'week';

const dayMonth = zonedFormat({ day: 'numeric', month: 'long' });
const dayOnly = zonedFormat({ day: 'numeric' });

/** „19. bis 25. Oktober“, über den Monatswechsel „26. Oktober bis 1. November“. */
function weekText(monday: Date): string {
  const sunday = addDays(monday, 6);
  if (wallClock(monday).month === wallClock(sunday).month) {
    return `${dayOnly.format(monday)}. bis ${dayMonth.format(sunday)}`;
  }
  return `${dayMonth.format(monday)} bis ${dayMonth.format(sunday)}`;
}

function rangeText(span: ScheduleSpan, first: Date): string {
  return span === 'week' ? weekText(first) : longDay(first);
}

/**
 * Raumansicht der Timeline: ein Tag oder eine Woche (Montag bis Sonntag) eines Raums, eine Zeile
 * je Tag. Lädt `GET /rooms/{id}/timeline`, blättert tage- oder wochenweise und öffnet beim
 * Wählen einer freien Zeit den Buchungsdialog. Für die Raumdetails (INT-22).
 */
export function RoomSchedule({
  roomId,
  initialSpan = 'week',
  headingRef,
}: {
  roomId: number;
  initialSpan?: ScheduleSpan;
  /** Überschrift „Woche“ bzw. „Tag“: die Raumseite setzt mit „Zeit wählen“ den Fokus darauf. */
  headingRef?: Ref<HTMLHeadingElement>;
}) {
  const headingId = useId();
  const now = useMinuteClock();
  const [span, setSpan] = useState<ScheduleSpan>(initialSpan);
  const [anchor, setAnchor] = useState(() => startOfDay(new Date()));
  const [draft, setDraft] = useState<BookingDraft | null>(null);
  // Die gewählte Darstellung (Raster oder Liste) bleibt beim Blättern und nach einem Fehler stehen
  const [view, setView] = useState<TimelineView>('grid');

  const first = span === 'week' ? startOfWeek(anchor) : anchor;
  const days = span === 'week' ? 7 : 1;
  const date = isoDate(first);
  const timeline = useQuery({
    queryKey: ['timeline', 'room', roomId, date, days],
    // Der Zeitraum reist mit der Antwort: beim Blättern zeigt die alte Woche ihre eigenen Tage
    queryFn: async () => ({ date, span, response: await fetchRoomTimeline(roomId, date, days) }),
    // Beim Blättern bleibt die alte Woche stehen, bis die neue da ist (kein Flackern)
    placeholderData: keepPreviousData,
    refetchInterval: POLL_INTERVAL_MS,
    refetchOnWindowFocus: 'always',
  });

  const loaded = timeline.data;
  const data = loaded?.response;
  const rows = useMemo(
    () => (loaded ? roomDayRows(loaded.response, loaded.date, loaded.span === 'week' ? 7 : 1) : []),
    [loaded],
  );
  const requested = rangeText(span, first);
  const shown = loaded ? rangeText(loaded.span, parseIsoDate(loaded.date)) : requested;
  const showsToday = span === 'week' ? isSameDay(startOfWeek(now), first) : isSameDay(now, first);
  const step = span === 'week' ? 7 : 1;

  function select(selection: SlotSelection) {
    if (!data) return;
    setDraft({
      roomId,
      roomName: data.roomName,
      start: selection.start,
      end: selection.end,
      freeFrom: selection.freeFrom,
      freeUntil: selection.freeUntil,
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
        <div role="group" aria-label="Zeitraum" className="flex gap-2">
          <ToggleButton pressed={span === 'day'} onClick={() => setSpan('day')}>
            Tag
          </ToggleButton>
          <ToggleButton pressed={span === 'week'} onClick={() => setSpan('week')}>
            Woche
          </ToggleButton>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={() => setAnchor(addDays(anchor, -step))}>
            {span === 'week' ? 'Vorige Woche' : 'Voriger Tag'}
          </Button>
          {/* aria-disabled statt disabled: Eine deaktivierte Schaltfläche verlöre nach dem Klick
              den Fokus an die Seite, die Tastatur stünde wieder ganz oben */}
          <Button
            variant="ghost"
            aria-disabled={showsToday || undefined}
            className="aria-disabled:text-ink-3 aria-disabled:hover:bg-transparent"
            onClick={() => {
              if (!showsToday) setAnchor(startOfDay(new Date()));
            }}
          >
            Heute
          </Button>
          <Button variant="secondary" onClick={() => setAnchor(addDays(anchor, step))}>
            {span === 'week' ? 'Nächste Woche' : 'Nächster Tag'}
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
          description="Der Server antwortet nicht. Prüfe deine Verbindung und versuch es noch einmal."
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
            label={`${loaded.span === 'week' ? 'Wochenplan' : 'Tagesplan'} ${data.roomName}, ${shown}`}
            rows={rows}
            now={now}
            rowKind="day"
            onSelectSlot={select}
            closedText={
              loaded.span === 'week'
                ? 'In dieser Woche ist der Raum geschlossen.'
                : `Am ${shown}, ist der Raum geschlossen.`
            }
            view={view}
            onViewChange={setView}
          />
        </div>
      )}

      <BookingSheet draft={draft} onClose={() => setDraft(null)} />
    </section>
  );
}
