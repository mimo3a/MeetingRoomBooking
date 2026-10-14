import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { CloudOff, SearchX, SlidersHorizontal } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { fetchBuildings, fetchRooms, fetchTags } from '@/api/rooms';
import { Clock } from '@/components/Clock';
import { PageTitle, Today } from '@/components/PageTitle';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Sheet } from '@/components/ui/Sheet';
import { cn } from '@/lib/cn';
import { useMediaQuery } from '@/lib/useMediaQuery';
import { RoomCardSkeleton } from '@/rooms/RoomCard';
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
} from '@/rooms/roomFilters';
import { formatDay, formatTime } from '@/rooms/roomTime';

/** Raumstatus alle 15 s neu laden (CLAUDE.md: Polling 10–30 s), zusätzlich bei Fenster-Fokus. */
const POLL_INTERVAL_MS = 15_000;
/** Gebäude und Tags ändern sich selten. */
const MASTER_DATA_STALE_MS = 5 * 60_000;

function countLabel(count: number): string {
  return count === 1 ? '1 Raum' : `${count} Räume`;
}

/**
 * Startseite nach dem Login: Raumliste mit Filtern. Die Filter stehen in der URL; am Desktop
 * liegen sie in einer Seitenspalte, am Handy in einem Sheet hinter der Schaltfläche „Filter“, die
 * dort in der Randspalte des Titelblocks steht. Ab 768 px steht dort die Uhrzeit.
 */
export function RoomsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const filters = useMemo(() => parseFilters(searchParams), [searchParams]);
  const isDesktop = useMediaQuery('(min-width: 768px)');
  const [sheetOpen, setSheetOpen] = useState(false);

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

  function setFilters(next: RoomFilters) {
    // replace: Tippen in einem Feld soll nicht für jede Ziffer einen Verlaufseintrag erzeugen
    setSearchParams(toSearchParams(next), { replace: true });
  }

  const activeCount = activeFilterCount(filters);
  const window = timeWindow(filters);
  const page = rooms.data;
  const total = page?.totalElements ?? 0;

  let summary = 'Räume werden geladen';
  if (page) {
    summary =
      total === 0
        ? 'Keine Räume gefunden'
        : window.kind === 'valid'
          ? `${countLabel(total)} frei am ${formatDay(window.from)} von ${formatTime(window.from)} bis ${formatTime(window.to)}`
          : countLabel(total);
  } else if (rooms.isError) {
    summary = 'Räume konnten nicht geladen werden';
  }

  const form = (
    <RoomFilterForm
      filters={filters}
      onChange={setFilters}
      buildings={buildings.data ?? []}
      tags={tags.data ?? []}
    />
  );
  const resetButton = activeCount > 0 && (
    <Button variant="ghost" size="sm" onClick={() => setFilters(emptyFilters)}>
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
          <aside aria-labelledby="filter-heading" className="sticky top-20">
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
          {rooms.isPending && (
            <ul className="grid gap-3 lg:grid-cols-2" aria-hidden="true">
              {Array.from({ length: 6 }, (_, index) => (
                <li key={index}>
                  <RoomCardSkeleton />
                </li>
              ))}
            </ul>
          )}

          {rooms.isError && !page && (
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

          {page && rooms.isError && (
            <p role="alert" className="mb-3 text-sm text-ink-2">
              Aktualisierung fehlgeschlagen. Die Liste zeigt den letzten bekannten Stand.
            </p>
          )}

          {page && total === 0 && (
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
                  <Button variant="secondary" onClick={() => setFilters(emptyFilters)}>
                    Filter zurücksetzen
                  </Button>
                )
              }
            />
          )}

          {page && total > 0 && (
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
                  defaultExpanded={isFiltering(filters)}
                />
              </div>
              {total > page.content.length && (
                <p className="mt-4 text-sm text-ink-2">
                  Die Liste zeigt die ersten {page.content.length} von {total} Räumen. Grenze die
                  Suche mit den Filtern ein.
                </p>
              )}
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
                {page ? `${countLabel(total)} anzeigen` : 'Räume anzeigen'}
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
