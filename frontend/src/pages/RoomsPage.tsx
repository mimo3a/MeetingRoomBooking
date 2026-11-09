import { keepPreviousData, useQueries, useQuery } from '@tanstack/react-query';
import { CloudOff, SearchX, SlidersHorizontal } from 'lucide-react';
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import {
  buildingsQuery,
  fetchRooms,
  fetchTags,
  MASTER_DATA_STALE_MS,
  type Building,
  type Room,
  type RoomPage,
} from '@/api/rooms';
import { fetchBuildingTimeline } from '@/api/timeline';
import { CheckinBanner } from '@/booking/CheckinBanner';
import { firstFreeHour } from '@/booking/drafts';
import { effectiveNetworkBuildingId, useNetworkChoice } from '@/booking/network';
import { leadTime, proposedStart } from '@/booking/rules';
import { BookingSheet, type BookingDraft } from '@/booking/BookingSheet';
import { Clock } from '@/components/Clock';
import { PageTitle, Today } from '@/components/PageTitle';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Sheet } from '@/components/ui/Sheet';
import { SelectField } from '@/components/ui/SelectField';
import { Skeleton } from '@/components/ui/Skeleton';
import { ToggleButton } from '@/components/ui/ToggleButton';
import { cn } from '@/lib/cn';
import { useLatestSearchParams } from '@/lib/useLatestSearchParams';
import { useMediaQuery } from '@/lib/useMediaQuery';
import { useMinuteClock } from '@/lib/useMinuteClock';
import { isoDate, parseIsoDate } from '@/lib/zone';
import { loadErrorText } from '@/lib/loadError';
import { RoomRowSkeleton } from '@/rooms/RoomRow';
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
import { listDay } from '@/rooms/roomDay';
import { listStatus, openDuring, roomWeek, type ListStatus } from '@/rooms/roomStatus';
import { formatDay, formatTime } from '@/rooms/roomTime';

/** Fokus auf „Räume“, wenn der Check-in-Hinweis samt Schaltfläche verschwindet. */
function focusPageHeading(): HTMLElement | null {
  const heading = document.getElementById('rooms-heading');
  heading?.setAttribute('tabindex', '-1');
  return heading;
}

/** Raumstatus alle 15 s neu laden (CLAUDE.md: Polling 10–30 s), zusätzlich bei Fenster-Fokus. */
const POLL_INTERVAL_MS = 15_000;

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
  // Filterspalte erst ab 1024 px; am Tablet wie am Handy „Filter“ mit Sheet (eine Spalte)
  const isDesktop = useMediaQuery('(min-width: 1024px)');
  const isPhone = !useMediaQuery('(min-width: 768px)');
  const [sheetOpen, setSheetOpen] = useState(false);
  // Buchungsdialog aus „Buchen“ in einer Zeile (INT-27)
  const [draft, setDraft] = useState<BookingDraft | null>(null);
  // Simuliertes MCI-Netz für den Vorlauf; ohne Wahl „nicht im MCI-Netz“ (booking/network.ts)
  const [network] = useNetworkChoice();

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
  const buildings = useQuery(buildingsQuery);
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
  const span = timeWindow(filters);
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
  // Tag der Liste: Zeilen und Blöcke je Raum für Tagesleiste und Zeit zum Status
  const day = useMemo(
    () => (timelines.some(Boolean) ? listDay(timelines, listDate, now) : undefined),
    [timelines, listDate, now],
  );
  const statuses = useMemo(() => {
    const result = new Map<number, ListStatus>();
    for (const room of page?.content ?? []) {
      // Die Zeile gilt für den Status nur heute; an einem anderen Tag zeigt sie nur die Leiste
      const today = day?.today ? day.rows.get(room.id) : undefined;
      result.set(room.id, listStatus(room, roomWeek(room, buildings.data), today, now));
    }
    return result;
  }, [page, buildings.data, now, day]);
  const freeNow = [...statuses.values()].filter((status) => status.kind === 'FREE').length;

  /**
   * „Buchen“ in einer Zeile: mit Zeitfenster genau das Fenster, sonst die erste freie Stunde des
   * Listentags ab dem frühesten erlaubten Beginn (heute: ab jetzt plus Vorlauf, wie „Jetzt buchen“).
   * Mit der genauen Uhr des Klicks, nicht der minutengenauen der Seite.
   */
  function book(room: Room) {
    const clickedAt = new Date();
    const lead = leadTime(room, effectiveNetworkBuildingId(network, buildings.data));
    const proposal =
      span.kind === 'valid'
        ? { start: span.from, end: span.to }
        : firstFreeHour(day?.rows.get(room.id), parseIsoDate(listDate), clickedAt, lead);
    setDraft({
      roomId: room.id,
      roomName: room.name,
      buildingName: room.buildingName,
      ...proposal,
      spontaneous: proposal.start.getTime() === proposedStart(clickedAt, lead).getTime(),
    });
  }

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
  // Gehzeit je Raum für den Mindestvorlauf in der Belegung (Netzwerk-Regel, INT-29)
  const walkMinutes = useMemo(
    () => new Map((rooms.data?.content ?? []).map((room) => [room.id, room.walkMinutes])),
    [rooms.data],
  );

  // Kennzahl in der Randspalte des Titels (wie auf der Zeichenfläche): wie viele Räume jetzt frei
  // sind bzw. mit Zeitfenster, wie viele in dem Fenster frei sind. Zugleich Live-Region: Screenreader
  // hören, wenn sich die Zahl durch einen Filter ändert.
  let summary: { count?: number; text: string } = { text: 'Räume werden geladen' };
  if (page) {
    if (total === 0) summary = { text: 'Keine Räume gefunden' };
    else if (span.kind === 'valid') {
      summary = {
        count: total,
        text: `${total === 1 ? 'Raum' : 'Räume'} frei am ${formatDay(span.from)} von ${formatTime(span.from)} bis ${formatTime(span.to)}`,
      };
    } else {
      summary = {
        count: freeNow,
        text: `von ${total === 1 ? '1 Raum' : `${total} Räumen`} ${freeNow === 1 ? 'ist' : 'sind'} jetzt frei`,
      };
    }
  } else if (rooms.isError) {
    summary = { text: 'Räume konnten nicht geladen werden' };
  }
  const summaryLine = (
    <div role="status" className="flex min-h-8 flex-wrap items-baseline gap-x-2">
      {summary.count !== undefined ? (
        <>
          <span className="schild text-2xl text-free">{summary.count}</span>{' '}
          <span className="tnum text-label text-ink-2">{summary.text}</span>
        </>
      ) : (
        <>
          <span className="sr-only">{summary.text}</span>
          {/* Platz halten, solange geladen wird: die Werkzeugleiste darunter springt nicht */}
          {!page && !rooms.isError && (
            <Skeleton aria-hidden="true" className="h-6 w-56 self-center" />
          )}
        </>
      )}
    </div>
  );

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
      shownBuildingId={view === 'schedule' ? scheduleBuilding?.id : undefined}
      onRetryMasterData={
        buildings.isError || tags.isError
          ? () => {
              if (buildings.isError) void buildings.refetch();
              if (tags.isError) void tags.refetch();
            }
          : undefined
      }
    />
  );
  // `wrap` hier und bei den übrigen Schaltflächen der Filter: Bei 320 px und 200 % Schrift ragten
  // „Filter zurücksetzen“ und „6 Räume anzeigen“ sonst über ihren Rahmen oder den Rand (INT-46)
  const resetButton = activeCount > 0 && (
    <Button variant="ghost" size="sm" wrap onClick={resetFilters}>
      Filter zurücksetzen
    </Button>
  );

  const filterButton_ = !isDesktop && (
    <Button
      ref={filterButton}
      variant="secondary"
      size="sm"
      onClick={() => setSheetOpen(true)}
      aria-label={activeCount > 0 ? `Filter, ${activeCount} aktiv` : undefined}
      leadingIcon={<SlidersHorizontal className="size-[18px]" aria-hidden />}
    >
      Filter
      {activeCount > 0 && (
        <span className="tnum grid h-5 min-w-5 place-items-center rounded-control bg-accent px-1 text-xs text-on-accent">
          {activeCount}
        </span>
      )}
    </Button>
  );

  return (
    <section aria-labelledby="rooms-heading">
      <PageTitle
        id="rooms-heading"
        title="Räume"
        // Am Handy steht die Uhr im Header; das Datum dort wäre eine Zeile Bedienleiste mehr
        context={
          <span className="max-md:hidden">
            <Today />
          </span>
        }
        aside={
          <>
            {summaryLine}
            {/* Ab 768 px die Uhrzeit, am Handy steht sie im Header */}
            <Clock className="hidden md:block md:text-5xl lg:text-display" />
          </>
        }
      />

      <CheckinBanner now={now} fallbackFocus={focusPageHeading} className="mb-6" />

      {/* Ab 1024 px Filter als Spalte links; darunter eine Spalte, „Filter“ öffnet ein Sheet (am
          Tablet bekämen Liste und Zeitplan neben der Spalte sonst nur gut 400 px) */}
      <div className="mt-2 lg:grid lg:grid-cols-[16rem_minmax(0,1fr)] lg:items-start lg:gap-8">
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
              <h2 id="filter-heading" className="schild text-2xl text-ink">
                Filter
              </h2>
              {resetButton}
            </div>
            {form}
          </aside>
        )}

        <div>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
              {/* Am Handy ohne sichtbare Beschriftung: sonst passt „Filter“ nicht mehr in die Zeile */}
              <span aria-hidden="true" className="hidden text-sm font-medium text-ink md:inline">
                Ansicht
              </span>
              {/* Bei großer Schrift steht „Belegung“ unter „Räume“, statt dass die Seite seitlich
                  scrollt (320 px und 200 %: 102 px, INT-46) */}
              <div role="group" aria-label="Ansicht" className="flex flex-wrap gap-2">
                <ToggleButton pressed={view === 'list'} onClick={() => setView('list')}>
                  Räume
                </ToggleButton>
                <ToggleButton pressed={view === 'schedule'} onClick={() => setView('schedule')}>
                  Belegung
                </ToggleButton>
              </div>
            </div>
            {filterButton_}
          </div>
          {/* Gebäude der Belegung: ab 768 px als Umschalter mit sichtbarer Beschriftung, am Handy
              als Auswahl (viele oder lange Namen füllten dort sonst den ersten Bildschirm) */}
          {view === 'schedule' &&
            sortedBuildings.length > 1 &&
            (isPhone ? (
              <SelectField
                className="mb-5"
                label="Gebäude"
                value={scheduleBuilding?.id ?? ''}
                onChange={(event) => {
                  const buildingId = Number(event.target.value);
                  setFilters((current) => ({ ...current, buildingId }));
                }}
              >
                {sortedBuildings.map((building) => (
                  <option key={building.id} value={building.id}>
                    {building.name}
                  </option>
                ))}
              </SelectField>
            ) : (
              <div className="mb-5 flex items-start gap-3">
                <span aria-hidden="true" className="mt-3 text-sm font-medium text-ink">
                  Gebäude
                </span>
                <div
                  role="group"
                  aria-label="Gebäude der Belegung"
                  className="flex flex-wrap gap-2"
                >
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
              </div>
            ))}

          {view === 'schedule' && (
            <>
              {buildings.isPending && scheduleSkeleton}
              {buildings.isError && (
                <EmptyState
                  icon={<CloudOff className="size-6" />}
                  title="Gebäude konnten nicht geladen werden"
                  description={loadErrorText(buildings.error)}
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
                    walkMinutes={walkMinutes}
                  />
                </Suspense>
              )}
            </>
          )}

          {/* Platzhalter in der Form der ersten Ansicht: Gebäude mit Zeilen, alles offen */}
          {view === 'list' && rooms.isPending && (
            <div aria-hidden="true" className="flex flex-col">
              <div className="flex min-h-9 justify-end">
                <Skeleton className="h-6 w-32 self-center" />
              </div>
              {[3, 2].map((count, group) => (
                <div key={group} className="pt-5 first:pt-1">
                  <Skeleton className="my-2 h-7 w-28" />
                  {Array.from({ length: count }, (_, index) => (
                    <RoomRowSkeleton key={index} />
                  ))}
                </div>
              ))}
            </div>
          )}

          {view === 'list' && rooms.isError && !page && (
            <EmptyState
              icon={<CloudOff className="size-6" />}
              title="Räume konnten nicht geladen werden"
              description={loadErrorText(rooms.error)}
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
                  <Button variant="secondary" wrap onClick={resetFilters}>
                    Filter zurücksetzen
                  </Button>
                )
              }
            />
          )}

          {view === 'list' && page && total > 0 && (
            <div
              aria-busy={rooms.isPlaceholderData}
              className={cn(
                'transition-opacity duration-fast ease-out-strong',
                rooms.isPlaceholderData && 'opacity-60',
              )}
            >
              {/* Neuer Filter = neue Liste: zugeklappte Gebäude gehen wieder auf */}
              <RoomGroups
                key={apiQuery}
                rooms={page.content}
                statuses={statuses}
                day={day}
                onBook={book}
                bookAll={span.kind === 'valid' || listDate !== isoDate(now)}
              />
            </div>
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
              {/* Solange ein neuer Filter lädt, keine alte Zahl: sonst stand „26 Räume anzeigen“ da,
                  und es kam ein Raum */}
              <Button
                wrap
                aria-busy={rooms.isPlaceholderData || undefined}
                onClick={() => setSheetOpen(false)}
              >
                {page && !rooms.isPlaceholderData
                  ? `${roomCountLabel(total)} anzeigen`
                  : 'Räume anzeigen'}
              </Button>
            </>
          }
        >
          <div className="pb-3">{form}</div>
        </Sheet>
      )}
      <BookingSheet draft={draft} onClose={() => setDraft(null)} />
    </section>
  );
}
