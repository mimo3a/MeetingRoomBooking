import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Building2, CloudOff, SearchX } from 'lucide-react';
import { useCallback, useEffect, useId, useMemo, useState } from 'react';
import { ApiError } from '@/api/client';
import { buildingsQuery } from '@/api/rooms';
import { fetchBuildingTimeline } from '@/api/timeline';
import { BookingSheet, type BookingDraft } from '@/booking/BookingSheet';
import { effectiveNetworkBuildingId, useNetworkChoice } from '@/booking/network';
import { leadNote, leadTime, proposedStart } from '@/booking/rules';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Skeleton } from '@/components/ui/Skeleton';
import { useMinuteClock } from '@/lib/useMinuteClock';
import { isoDate, isSameDay, parseIsoDate } from '@/lib/zone';
import { loadErrorText } from '@/lib/loadError';
import { buildingRows } from '@/timeline/fromApi';
import { longDay } from '@/timeline/labels';
import type { SlotSelection, TimelineRowInput } from '@/timeline/slots';
import { Timeline, type TimelineView } from '@/timeline/Timeline';

/** Wie die Raumliste: alle 15 s neu laden (CLAUDE.md: Polling 10–30 s), zusätzlich bei Fokus. */
const POLL_INTERVAL_MS = 15_000;

/** 404: Das Gebäude gibt es nicht mehr oder es ist deaktiviert (`TimelineService.buildingTimeline`). */
function isGone(error: unknown): boolean {
  return error instanceof ApiError && error.status === 404;
}

export interface BuildingScheduleProps {
  building: { id: number; name: string };
  /** Kalendertag `JJJJ-MM-TT`. */
  date: string;
  /** Nur diese Räume zeigen (Treffer der Filter); ohne Angabe alle Räume des Gebäudes. */
  roomIds?: ReadonlySet<number>;
  /** Die Filter laden gerade neu: bis dahin der Platzhalter statt einer veralteten Auswahl. */
  waiting?: boolean;
  /**
   * Gehzeit je Raum (aus der Raumsuche) für den Mindestvorlauf im simulierten Netz des Gebäudes
   * (INT-29). Fehlt ein Raum, rechnet die Ansicht für ihn ohne Gehzeit; der Buchungsdialog prüft
   * mit der echten.
   */
  walkMinutes?: ReadonlyMap<number, number>;
}

/** Platzhalter in der Form des Rasters, solange der Zeitplan zum ersten Mal lädt. */
function ScheduleSkeleton() {
  return (
    <div>
      <p className="sr-only">Zeitplan wird geladen</p>
      <div aria-hidden="true" className="flex flex-col gap-3 pt-10">
        {Array.from({ length: 5 }, (_, index) => (
          <div key={index} className="flex gap-3">
            <Skeleton className="h-8 w-24 shrink-0 md:w-36" />
            <Skeleton className="h-8 flex-1" />
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Gebäudeansicht der Timeline: ein Tag, eine Zeile je Raum. Lädt `GET /buildings/{id}/timeline`,
 * aktualisiert sich wie die Raumliste und öffnet beim Wählen einer freien Zeit den
 * Buchungsdialog. Heute bietet sie je Raum erst ab jetzt plus Vorlauf nach dem simulierten
 * Standort an (Gehzeit im Netz dieses Gebäudes, sonst 60 Minuten, INT-29), mit einer Minute Luft
 * wie „Jetzt buchen“; die Zeit davor ist „erst ab … buchbar“.
 */
export function BuildingSchedule({
  building,
  date,
  roomIds,
  waiting = false,
  walkMinutes,
}: BuildingScheduleProps) {
  const headingId = useId();
  const now = useMinuteClock();
  const [draft, setDraft] = useState<BookingDraft | null>(null);
  // Hier statt in der Timeline: die verschwindet beim Laden eines anderen Gebäudes oder Filters
  // kurz, und wer die Liste gewählt hat (Screenreader, kleiner Bildschirm), soll sie behalten
  const [view, setView] = useState<TimelineView>('grid');
  const queryClient = useQueryClient();
  const timeline = useQuery({
    queryKey: ['timeline', 'building', building.id, date],
    queryFn: () => fetchBuildingTimeline(building.id, date),
    // Ein Gebäude, das es nicht mehr gibt, kommt durch Nachfragen nicht wieder
    refetchInterval: (query) => (isGone(query.state.error) ? false : POLL_INTERVAL_MS),
    refetchOnWindowFocus: 'always',
  });
  const gone = !timeline.data && isGone(timeline.error);

  // Die Umschalter der Gebäude kommen aus `['buildings']`: neu laden, dann verschwindet es dort, und
  // die Belegung nimmt das erste verbliebene (RoomsPage)
  useEffect(() => {
    if (gone) void queryClient.invalidateQueries({ queryKey: ['buildings'] });
  }, [gone, queryClient]);

  const rows = useMemo(() => {
    if (!timeline.data) return [];
    const all = buildingRows(timeline.data, date);
    return roomIds ? all.filter((row) => roomIds.has(Number(row.id))) : all;
  }, [timeline.data, date, roomIds]);

  const day = parseIsoDate(date);
  const dayText = longDay(day);

  // Standort für den Mindestvorlauf; ohne Wahl „nicht im MCI-Netz“ (booking/network.ts). Ein
  // gewähltes Gebäude, das es nicht mehr gibt, zählt ebenso (gleicher Cache wie die Raumliste)
  const [stored] = useNetworkChoice();
  const buildings = useQuery(buildingsQuery);
  const networkBuildingId = effectiveNetworkBuildingId(stored, buildings.data);
  const leadFor = useCallback(
    (roomId: number) =>
      leadTime(
        { buildingId: building.id, walkMinutes: walkMinutes?.get(roomId) ?? 0 },
        networkBuildingId,
      ),
    [building.id, walkMinutes, networkBuildingId],
  );
  const bookableFrom = useCallback(
    (row: TimelineRowInput) => proposedStart(now, leadFor(Number(row.id))),
    [now, leadFor],
  );
  // Der Satz dazu, nur heute und solange ein Raum offen hat: der früheste Beginn über alle Räume,
  // im Netz des Gebäudes mit der Spanne der Gehzeiten. Vor der frühesten Öffnung der Räume begrenzt
  // nicht der Vorlauf, dann kein Satz (`leadNote` gibt `null`)
  const isToday = date === isoDate(now);
  const openToday = rows.flatMap((row) => (row.opening && now < row.opening.close ? [row] : []));
  let note: string | null = null;
  if (isToday && openToday.length > 0) {
    const leads = openToday.map((row) => leadFor(Number(row.id)));
    const minutes = leads.map((lead) => lead.minutes);
    const lead = leads.reduce((a, b) => (b.minutes < a.minutes ? b : a));
    const close = openToday.reduce(
      (latest, row) => (row.opening!.close > latest ? row.opening!.close : latest),
      openToday[0]!.opening!.close,
    );
    const open = openToday.reduce(
      (earliest, row) => (row.opening!.open < earliest ? row.opening!.open : earliest),
      openToday[0]!.opening!.open,
    );
    note = leadNote({
      lead,
      from: proposedStart(now, lead),
      now,
      open,
      close,
      buildingName: building.name,
      building: true,
      walkRange: { min: Math.min(...minutes), max: Math.max(...minutes) },
    });
  }

  function select(selection: SlotSelection) {
    const row = rows.find((candidate) => candidate.id === selection.rowId);
    if (!row) return;
    setDraft({
      roomId: Number(row.id),
      roomName: row.name,
      buildingName: building.name,
      start: selection.start,
      end: selection.end,
    });
  }

  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-4">
      <div className="flex flex-wrap items-baseline gap-x-3.5 gap-y-1">
        <h2 id={headingId} className="schild text-2xl wrap-anywhere">
          {building.name}
        </h2>
        <p className="text-sm text-ink-2">{isSameDay(day, now) ? `Heute, ${dayText}` : dayText}</p>
      </div>

      {(timeline.isPending || (waiting && timeline.data)) && <ScheduleSkeleton />}

      {gone && (
        <EmptyState
          headingLevel={3}
          icon={<Building2 className="size-6" />}
          title="Dieses Gebäude gibt es nicht mehr"
          description={`${building.name} ist deaktiviert oder wurde entfernt. Die Liste der Gebäude wird neu geladen; wähle oben ein anderes.`}
        />
      )}

      {timeline.isError && !timeline.data && !gone && (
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

      {timeline.data && timeline.isError && (
        <p role="alert" className="text-sm text-ink-2">
          Aktualisierung fehlgeschlagen. Der Zeitplan zeigt den letzten bekannten Stand.
        </p>
      )}

      {timeline.data && !waiting && rows.length === 0 && (
        <EmptyState
          headingLevel={3}
          icon={<SearchX className="size-6" />}
          title={roomIds ? 'Kein Raum passt zu deinen Filtern' : 'Keine Räume in diesem Gebäude'}
          description={
            roomIds
              ? `In ${building.name} passt kein Raum zu deinen Filtern. Wähle ein anderes Gebäude oder nimm einen Filter heraus.`
              : 'Für dich sind hier noch keine Räume eingetragen.'
          }
        />
      )}

      {timeline.data && !waiting && rows.length > 0 && (
        <Timeline
          label={`Zeitplan ${building.name}, ${dayText}`}
          rows={rows}
          now={now}
          rowKind="room"
          onSelectSlot={select}
          closedText={`Am ${dayText}, ist ${building.name} geschlossen.`}
          view={view}
          onViewChange={setView}
          bookableFrom={bookableFrom}
          leadNote={note}
        />
      )}

      <BookingSheet draft={draft} onClose={() => setDraft(null)} />
    </section>
  );
}
