import { keepPreviousData, useQueries, useQuery } from '@tanstack/react-query';
import { CloudOff, SearchX, SlidersHorizontal } from 'lucide-react';
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { fetchBuildings, fetchRooms, fetchTags, type Building, type RoomPage } from '@/api/rooms';
import { fetchBuildingTimeline } from '@/api/timeline';
import { Clock } from '@/components/Clock';
import { PageTitle, Today } from '@/components/PageTitle';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Sheet } from '@/components/ui/Sheet';
import { Skeleton } from '@/components/ui/Skeleton';
import { ToggleButton } from '@/components/ui/ToggleButton';
import { cn } from '@/lib/cn';
import { useLatestSearchParams } from '@/lib/useLatestSearchParams';
import { useMediaQuery } from '@/lib/useMediaQuery';
import { useMinuteClock } from '@/lib/useMinuteClock';
import { isoDate, isSameDay, parseIsoDate } from '@/lib/zone';
import { RoomCardSkeleton } from '@/rooms/RoomCard';
import { roomCountLabel } from '@/rooms/roomFacts';
import { RoomFilterForm } from '@/rooms/RoomFilterForm';
import { RoomGroups } from '@/rooms/RoomGroups';
import {
  activeFilterCount,
  emptyFilters,
  isFiltering,
  parseFilters,
  timeWindow,
  toApiQuery,
  toSearchParams,
  type RoomFilters,
  type TimeWindow,
} from '@/rooms/roomFilters';
import { listStatus, openDuring, roomWeek, type ListStatus } from '@/rooms/roomStatus';
import { formatDay, formatTime } from '@/rooms/roomTime';
import { buildingRows } from '@/timeline/fromApi';
import type { TimelineRowInput } from '@/timeline/slots';

/** Raumstatus alle 15 s neu laden (CLAUDE.md: Polling 10–30 s), zusätzlich bei Fenster-Fokus. */
const POLL_INTERVAL_MS = 15_000;
/** Gebäude und Tags ändern sich selten. */
const MASTER_DATA_STALE_MS = 5 * 60_000;

// Die Belegung lädt erst, wenn jemand sie öffnet: die Liste ist die Startseite und bleibt schlank
const BuildingSchedule = lazy(() =>
  import('@/timeline/BuildingSchedule').then((module) => ({ default: module.BuildingSchedule })),
);

/** Ansicht in der URL: ohne Angabe die Liste, `?ansicht=belegung` die Belegung eines Gebäudes. */
const VIEW_PARAM = 'ansicht';
type RoomsView = 'list' | 'schedule';

function viewOf(params: URLSearchParams): RoomsView {
  return params.get(VIEW_PARAM) === 'belegung' ? 'schedule' : 'list';
}

function paramsFor(filters: RoomFilters, view: RoomsView): URLSearchParams {
  const params = toSearchParams(filters);
  if (view === 'schedule') params.set(VIEW_PARAM, 'belegung');
  return params;
}

/**
 * Treffer einer Suche mit Zeitfenster ohne die Räume, die in dem Fenster geschlossen sind. Die API
 * prüft bis INT-24 nur Buchungen und meldet auch geschlossene Räume als frei (Sonntag, 23 Uhr).
 * Solange die Gebäude mit ihren Öffnungszeiten fehlen, bleibt die Antwort, wie sie ist.
 */
function openInWindow(
  data: RoomPage | undefined,
  buildings: Building[] | undefined,
  span: TimeWindow,
): RoomPage | undefined {
  if (!data || span.kind !== 'valid' || !buildings) return data;
  const content = data.content.filter((room) => {
    const week = roomWeek(room, buildings);
    return !week || openDuring(week, span.from, span.to);
  });
  return { ...data, content, totalElements: content.length };
}

/** Eine Filteränderung, gerechnet auf dem zuletzt gesetzten Stand (siehe `useLatestSearchParams`). */
type FiltersUpdate = (current: RoomFilters) => RoomFilters;

/**
 * Startseite nach dem Login: Raumliste mit Filtern. Die Filter stehen in der URL; am Desktop
 * liegen sie in einer Seitenspalte, am Handy in einem Sheet hinter der Schaltfläche „Filter“, die
 * dort in der Randspalte des Titelblocks steht. Ab 768 px steht dort die Uhrzeit.
 * Umschalter „Räume | Belegung“: die Belegung zeigt ein Gebäude am Filterdatum als Timeline, mit
 * denselben Filtern wie die Liste. Bewusst andere Wörter als der Umschalter „Zeitplan | Liste“ der
 * Timeline darunter, sonst stünden zweimal „Liste“ und „Zeitplan“ übereinander.
 */
export function RoomsPage() {
  const [searchParams, updateSearchParams] = useLatestSearchParams();
  const filters = useMemo(() => parseFilters(searchParams), [searchParams]);
  const view = viewOf(searchParams);
  const isDesktop = useMediaQuery('(min-width: 768px)');
  const [sheetOpen, setSheetOpen] = useState(false);

  const now = useMinuteClock();
  const apiQuery = toApiQuery(filters);
  const rooms = useQuery({
    queryKey: ['rooms', apiQuery],
    queryFn: () => fetchRooms(apiQuery),
    // Beim Ändern eines Filters bleibt die alte Liste stehen, bis die neue da ist (kein Flackern)
    placeholderData: keepPreviousData,
    refetchInterval: POLL_INTERVAL_MS,
    refetchOnWindowFocus: 'always',
  });
  const buildings = useQuery({
    queryKey: ['buildings'],
    queryFn: fetchBuildings,
    staleTime: MASTER_DATA_STALE_MS,
  });
  const tags = useQuery({
    queryKey: ['tags'],
    queryFn: fetchTags,
    staleTime: MASTER_DATA_STALE_MS,
  });

  // Jede Änderung baut auf dem zuletzt gesetzten Stand auf, nicht auf `filters` dieses Renders:
  // sonst überschreibt die zweite von zwei schnellen Änderungen die erste
  function setFilters(update: FiltersUpdate) {
    // replace: Tippen in einem Feld soll nicht für jede Ziffer einen Verlaufseintrag erzeugen
    updateSearchParams((current) => paramsFor(update(parseFilters(current)), viewOf(current)), {
      replace: true,
    });
  }

  // „Filter zurücksetzen“ verschwindet mit dem letzten Filter (in der Seitenspalte, im Sheet und
  // im leeren Zustand). Der Fokus fiele dann auf `body` bzw. auf das Sheet selbst (Bug INT-69);
  // er geht stattdessen auf das erste Filterfeld oder, wenn die Filter nicht offen sind (Handy,
  // Sheet zu), auf „Filter“. Die Zahl der Treffer sagt die Statuszeile an.
  const firstFilterField = useRef<HTMLSelectElement>(null);
  const filterButton = useRef<HTMLButtonElement>(null);
  const focusAfterReset = useRef(false);

  function resetFilters() {
    focusAfterReset.current = true;
    setFilters(() => emptyFilters);
  }

  function setView(next: RoomsView) {
    // Ohne replace: Zurück im Browser führt zur vorigen Ansicht
    updateSearchParams((current) =>
      viewOf(current) === next ? null : paramsFor(parseFilters(current), next),
    );
  }

  const activeCount = activeFilterCount(filters);
  useEffect(() => {
    if (!focusAfterReset.current || activeCount > 0) return;
    focusAfterReset.current = false;
    (firstFilterField.current ?? filterButton.current)?.focus();
  });
  const window = timeWindow(filters);
  const page = useMemo(
    () => openInWindow(rooms.data, buildings.data, timeWindow(filters)),
    [rooms.data, buildings.data, filters],
  );
  const total = page?.totalElements ?? 0;

  // Belegung des Listentags je Gebäude: liefert die Zeit zum Status (bis wann frei oder belegt).
  // Dieselben Abfragen wie die Belegung (gleicher Schlüssel), sie teilen sich den Cache.
  const listDate = filters.date || isoDate(now);
  const listBuildingIds = useMemo(
    () => [...new Set((page?.content ?? []).map((room) => room.buildingId))].sort((a, b) => a - b),
    [page],
  );
  const timelines = useQueries({
    queries: listBuildingIds.map((buildingId) => ({
      queryKey: ['timeline', 'building', buildingId, listDate],
      queryFn: () => fetchBuildingTimeline(buildingId, listDate),
      enabled: view === 'list',
      refetchInterval: POLL_INTERVAL_MS,
      refetchOnWindowFocus: 'always' as const,
    })),
    // Bleibt dasselbe Feld, solange sich keine Antwort ändert
    combine: (results) => results.map((result) => result.data),
  });
  const showsToday = isSameDay(parseIsoDate(listDate), now);
  const statuses = useMemo(() => {
    const todayRows = new Map<number, TimelineRowInput>();
    if (showsToday) {
      for (const timeline of timelines) {
        if (!timeline) continue;
        for (const row of buildingRows(timeline, listDate)) {
          todayRows.set(Number(row.id), row);
        }
      }
    }
    const result = new Map<number, ListStatus>();
    for (const room of page?.content ?? []) {
      result.set(
        room.id,
        listStatus(room, roomWeek(room, buildings.data), todayRows.get(room.id), now),
      );
    }
    return result;
  }, [page, buildings.data, now, showsToday, listDate, timelines]);

  // Belegung: ein Gebäude auf einmal, das aus dem Filter oder sonst das erste nach Namen
  const sortedBuildings = useMemo(
    () => [...(buildings.data ?? [])].sort((a, b) => a.name.localeCompare(b.name, 'de')),
    [buildings.data],
  );
  const scheduleBuilding =
    sortedBuildings.find((building) => building.id === filters.buildingId) ?? sortedBuildings[0];
  // Die übrigen Filter (Plätze, Ausstattung, Zeitfenster) gelten auch in der Belegung: sie zeigt nur
  // die Räume, die auch die Liste zeigt. Das Gebäude wählt die Belegung selbst.
  const filtersBeyondBuilding = isFiltering({ ...filters, buildingId: null });
  const scheduleRoomIds = useMemo(
    () =>
      filtersBeyondBuilding && page ? new Set(page.content.map((room) => room.id)) : undefined,
    [filtersBeyondBuilding, page],
  );
  // Nach einem Filterwechsel stehen bis zur neuen Antwort noch die alten Treffer da. Scheitert
  // die Suche ganz, zeigt die Belegung alle Räume und sagt das (unten), statt ewig zu laden.
  const scheduleWaiting =
    filtersBeyondBuilding && ((!page && !rooms.isError) || rooms.isPlaceholderData);
  const scheduleUnfiltered = filtersBeyondBuilding && !page && rooms.isError;

  let summary = 'Räume werden geladen';
  if (page) {
    summary =
      total === 0
        ? 'Keine Räume gefunden'
        : window.kind === 'valid'
          ? `${roomCountLabel(total)} frei am ${formatDay(window.from)} von ${formatTime(window.from)} bis ${formatTime(window.to)}`
          : roomCountLabel(total);
  } else if (rooms.isError) {
    summary = 'Räume konnten nicht geladen werden';
  }

  const scheduleSkeleton = (
    <div aria-hidden="true" className="flex flex-col gap-3">
      {Array.from({ length: 4 }, (_, index) => (
        <Skeleton key={index} className="h-8 w-full" />
      ))}
    </div>
  );

  const form = (
    <RoomFilterForm
      filters={filters}
      onChange={setFilters}
      buildings={buildings.data ?? []}
      tags={tags.data ?? []}
      firstFieldRef={firstFilterField}
    />
  );
  const resetButton = activeCount > 0 && (
    <Button variant="ghost" size="sm" onClick={resetFilters}>
      Filter zurücksetzen
    </Button>
  );

  return (
    <section aria-labelledby="rooms-heading">
      <PageTitle
        id="rooms-heading"
        title="Räume"
        context={<Today />}
        aside={
          <>
            {/* Ab 768 px die Uhrzeit, am Handy steht sie im Header; dort öffnet „Filter“ das Sheet */}
            <Clock className="hidden md:block md:text-5xl lg:text-display" />
            {!isDesktop && (
              <Button
                ref={filterButton}
                variant="secondary"
                onClick={() => setSheetOpen(true)}
                aria-label={activeCount > 0 ? `Filter, ${activeCount} aktiv` : undefined}
                leadingIcon={<SlidersHorizontal className="size-5" aria-hidden />}
              >
                Filter
                {activeCount > 0 && (
                  <span className="tnum grid h-6 min-w-6 place-items-center rounded-control bg-accent px-1.5 text-sm text-on-accent">
                    {activeCount}
                  </span>
                )}
              </Button>
            )}
          </>
        }
      />
      {/* Live-Region: Screenreader hören, wenn sich die Trefferzahl durch einen Filter ändert */}
      <p
        role="status"
        className={cn('tnum text-label text-ink-2', (!page || total === 0) && 'sr-only')}
      >
        {summary}
      </p>

      <div className="mt-4 md:grid md:grid-cols-[16rem_minmax(0,1fr)] md:items-start md:gap-8">
        {isDesktop && (
          // Die Filter kleben beim Scrollen der Liste. Ist die Spalte höher als das Fenster
          // (vergrößerte Schrift, Zoom ab etwa 150 %, niedrige Fenster), scrollt sie in sich:
          // sonst lägen die unteren Filter dauerhaft unter dem Fensterrand, auch mit Fokus
          // (Bug INT-67, WCAG 2.4.11). Der Innenabstand hält Platz für den Fokusring.
          <aside
            aria-labelledby="filter-heading"
            className="sticky top-20 -mx-2 -mt-2 max-h-[calc(100dvh-6rem)] scroll-py-2 overflow-y-auto px-2 pt-2 pb-2"
          >
            <div className="mb-3 flex min-h-9 items-center justify-between gap-2">
              <h2 id="filter-heading" className="text-lg font-semibold text-ink">
                Filter
              </h2>
              {resetButton}
            </div>
            {form}
          </aside>
        )}

        <div>
          <div className="mb-5 flex flex-wrap items-center gap-x-6 gap-y-3">
            <div className="flex items-center gap-3">
              <span aria-hidden="true" className="text-sm font-medium text-ink">
                Ansicht
              </span>
              <div role="group" aria-label="Ansicht" className="flex gap-2">
                <ToggleButton pressed={view === 'list'} onClick={() => setView('list')}>
                  Räume
                </ToggleButton>
                <ToggleButton pressed={view === 'schedule'} onClick={() => setView('schedule')}>
                  Belegung
                </ToggleButton>
              </div>
            </div>
            {view === 'schedule' && sortedBuildings.length > 1 && (
              <div role="group" aria-label="Gebäude der Belegung" className="flex flex-wrap gap-2">
                {sortedBuildings.map((building) => (
                  <ToggleButton
                    key={building.id}
                    wrap
                    pressed={building.id === scheduleBuilding?.id}
                    onClick={() =>
                      setFilters((current) => ({ ...current, buildingId: building.id }))
                    }
                  >
                    {building.name}
                  </ToggleButton>
                ))}
              </div>
            )}
          </div>

          {view === 'schedule' && (
            <>
              {buildings.isPending && scheduleSkeleton}
              {buildings.isError && (
                <EmptyState
                  icon={<CloudOff className="size-6" />}
                  title="Gebäude konnten nicht geladen werden"
                  description="Der Server antwortet nicht. Prüfe deine Verbindung und versuch es noch einmal."
                  action={
                    <Button variant="secondary" onClick={() => buildings.refetch()}>
                      Erneut laden
                    </Button>
                  }
                />
              )}
              {buildings.data && !scheduleBuilding && (
                <EmptyState
                  icon={<SearchX className="size-6" />}
                  title="Keine Gebäude eingetragen"
                  description="Sobald Gebäude und Räume eingetragen sind, steht hier ihre Belegung."
                />
              )}
              {scheduleBuilding && scheduleUnfiltered && (
                <p role="alert" className="mb-3 text-sm text-ink-2">
                  Die Filter ließen sich gerade nicht anwenden. Die Belegung zeigt alle Räume.
                </p>
              )}
              {scheduleBuilding && (
                <Suspense fallback={scheduleSkeleton}>
                  <BuildingSchedule
                    building={scheduleBuilding}
                    date={filters.date || isoDate(new Date())}
                    roomIds={scheduleRoomIds}
                    waiting={scheduleWaiting}
                  />
                </Suspense>
              )}
            </>
          )}

          {view === 'list' && rooms.isPending && (
            <ul className="grid gap-3 lg:grid-cols-2" aria-hidden="true">
              {Array.from({ length: 6 }, (_, index) => (
                <li key={index}>
                  <RoomCardSkeleton />
                </li>
              ))}
            </ul>
          )}

          {view === 'list' && rooms.isError && !page && (
            <EmptyState
              icon={<CloudOff className="size-6" />}
              title="Räume konnten nicht geladen werden"
              description="Der Server antwortet nicht. Prüfe deine Verbindung und versuch es noch einmal."
              action={
                <Button variant="secondary" onClick={() => rooms.refetch()}>
                  Erneut laden
                </Button>
              }
            />
          )}

          {view === 'list' && page && rooms.isError && (
            <p role="alert" className="mb-3 text-sm text-ink-2">
              Aktualisierung fehlgeschlagen. Die Liste zeigt den letzten bekannten Stand.
            </p>
          )}

          {view === 'list' && page && total === 0 && (
            <EmptyState
              icon={<SearchX className="size-6" />}
              title="Keine Räume gefunden"
              description={
                activeCount > 0
                  ? 'Zu dieser Kombination passt kein Raum. Nimm einen Filter heraus oder wähle eine andere Zeit.'
                  : 'Für dich sind noch keine Räume eingetragen.'
              }
              action={
                activeCount > 0 && (
                  <Button variant="secondary" onClick={resetFilters}>
                    Filter zurücksetzen
                  </Button>
                )
              }
            />
          )}

          {view === 'list' && page && total > 0 && (
            <>
              <div
                aria-busy={rooms.isPlaceholderData}
                className={cn(
                  'transition-opacity duration-fast ease-out-strong',
                  rooms.isPlaceholderData && 'opacity-60',
                )}
              >
                <RoomGroups
                  // Neuer Filter = neue Liste: mit Filter alles aufgeklappt, ohne Filter alles zu
                  key={apiQuery}
                  rooms={page.content}
                  statuses={statuses}
                  defaultExpanded={isFiltering(filters)}
                />
              </div>
            </>
          )}
        </div>
      </div>

      {!isDesktop && (
        <Sheet
          open={sheetOpen}
          onOpenChange={setSheetOpen}
          title="Filter"
          footer={
            <>
              {resetButton}
              <Button onClick={() => setSheetOpen(false)}>
                {page ? `${roomCountLabel(total)} anzeigen` : 'Räume anzeigen'}
              </Button>
            </>
          }
        >
          <div className="pb-3">{form}</div>
        </Sheet>
      )}
    </section>
  );
}
