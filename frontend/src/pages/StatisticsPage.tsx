import { useQuery } from '@tanstack/react-query';
import { BarChart3, Building2, CalendarSearch, CloudOff } from 'lucide-react';
import { useRef, useState } from 'react';
import { toast } from 'sonner';
import { fetchAdminBuildings } from '@/api/admin';
import { ApiError } from '@/api/client';
import {
  fallbackCsvName,
  fetchStats,
  fetchStatsCsv,
  statsKeys,
  type StatsQuery,
  type StatsResponse,
} from '@/api/stats';
import { adminBuildingsKey } from '@/admin/facilities';
import { PageTitle } from '@/components/PageTitle';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Skeleton } from '@/components/ui/Skeleton';
import { cn } from '@/lib/cn';
import { loadErrorText } from '@/lib/loadError';
import { timeFormat } from '@/lib/time';
import { useLatestSearchParams } from '@/lib/useLatestSearchParams';
import { useMinuteClock } from '@/lib/useMinuteClock';
import { addDays, isoDate, parseIsoDate } from '@/lib/zone';
import { BookingsSection } from '@/stats/BookingsChart';
import { KpiTiles } from '@/stats/KpiTiles';
import { PeakHoursSection } from '@/stats/PeakHours';
import { saveFile } from '@/stats/saveFile';
import { StatsFilters } from '@/stats/StatsFilters';
import { TopFlopSection } from '@/stats/TopFlop';
import { UtilizationSection } from '@/stats/UtilizationChart';
import { periodText } from '@/stats/statsFormat';
import { readStatsSearch, semesterOf, statsQuery, type StatsSearch } from '@/stats/statsRange';

/** Die Statistik ist rückblickend und teuer zu rechnen; eine Minute lang gilt sie als frisch. */
const STALE_MS = 60_000;

/** Kontextzeile über dem Titel: welcher Zeitraum, welches Gebäude. */
function contextText(
  search: StatsSearch,
  query: StatsQuery | null,
  today: string,
  building?: string,
): string {
  if (!query) return 'Wähle einen gültigen Zeitraum';
  const name = search.range === 'semester' ? `${semesterOf(today).name}, ` : '';
  return `${name}${periodText(query.from, query.to)} · ${building ?? 'alle Gebäude'}`;
}

/** „CSV herunterladen“: derselbe Zeitraum als Datei für Excel, mit Token per `fetch` als Blob. */
function CsvButton({ query }: { query: StatsQuery | null }) {
  const [loading, setLoading] = useState(false);
  async function download() {
    if (!query || loading) return;
    setLoading(true);
    try {
      const { blob, filename } = await fetchStatsCsv(query);
      const name = filename ?? fallbackCsvName(query);
      saveFile(blob, name);
      toast.success('CSV heruntergeladen', { description: name });
    } catch (error) {
      toast.error('CSV konnte nicht geladen werden', { description: loadErrorText(error) });
    } finally {
      setLoading(false);
    }
  }
  return (
    <Button
      variant="secondary"
      loading={loading}
      loadingLabel="CSV wird geladen"
      // Ohne gültigen Zeitraum gibt es nichts herunterzuladen; erreichbar bleibt sie trotzdem
      aria-disabled={query ? undefined : true}
      className="aria-disabled:border-line aria-disabled:text-ink-3 aria-disabled:hover:bg-surface"
      onClick={() => void download()}
    >
      CSV herunterladen
    </Button>
  );
}

function LoadingState() {
  return (
    <div className="flex flex-col gap-10">
      <p role="status" className="sr-only">
        Statistik wird geladen
      </p>
      <div className="grid grid-cols-2 gap-6 md:grid-cols-3 xl:grid-cols-5">
        {Array.from({ length: 5 }, (_, index) => (
          <div key={index} className="flex flex-col gap-3 border-t border-line pt-3">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-9 w-28" />
          </div>
        ))}
      </div>
      <Skeleton className="h-64 w-full" />
    </div>
  );
}

/**
 * „Stand 14:23 Uhr.“, solange der Zeitraum bis jetzt reicht: Dann schneidet der Server bei „jetzt“
 * ab (`to` liegt vor dem Ende von `toDate`). Ein vergangener Zeitraum endet um Mitternacht nach
 * dem letzten Tag; „Stand 00:00 Uhr“ wäre dort falsch, er hat keinen Stand.
 */
function standText(data: StatsResponse): string {
  const end = new Date(data.to);
  const endOfPeriod = addDays(parseIsoDate(data.toDate), 1);
  return end.getTime() < endOfPeriod.getTime() ? `Stand ${timeFormat.format(end)} Uhr. ` : '';
}

/** Alle Auswertungen eines Zeitraums, untereinander; breite Teile scrollen in sich. */
function StatsContent({ data, stale }: { data: StatsResponse; stale: boolean }) {
  const unit = data.granularity.toLowerCase() as StatsQuery['granularity'];
  return (
    // Beim Wechsel bleibt der alte Stand halb durchsichtig stehen, bis der neue da ist
    <div
      aria-busy={stale || undefined}
      className={cn(
        'flex flex-col gap-12 transition-opacity duration-fast ease-out-strong md:gap-14',
        stale && 'opacity-60',
      )}
    >
      <section aria-labelledby="stats-kpi-heading" className="flex flex-col gap-4">
        <h2 id="stats-kpi-heading" className="schild text-2xl">
          Kennzahlen
        </h2>
        <KpiTiles summary={data.summary} />
      </section>
      <UtilizationSection rooms={data.rooms} />
      <div className="grid gap-12 md:gap-14 xl:grid-cols-2 xl:gap-10">
        <BookingsSection
          series={data.series}
          unit={unit}
          fromDate={data.fromDate}
          toDate={data.toDate}
          until={data.to}
        />
        <PeakHoursSection cells={data.heatmap} />
      </div>
      <TopFlopSection top={data.top} flop={data.flop} />
      <p className="max-w-prose text-sm text-ink-2">
        {standText(data)}Die Statistik zählt nur Summen, keine Personen. Auslastung und Stoßzeiten
        kommen aus der belegten Zeit (eingecheckt), Buchungen und Ø Dauer aus allen Buchungen außer
        Stornos; es gelten die heutigen Öffnungszeiten.
      </p>
    </div>
  );
}

/**
 * Statistik (nur Admin, `/statistik`, INT-40) über `GET /admin/stats` (INT-39): Zeitraum mit
 * Schnellwahl oder eigenen Tagen, Zeiteinheit und Gebäude in der Adresse (`stats/statsRange.ts`);
 * darunter Kennzahlen, Auslastung pro Raum (Balken), Buchungen über die Zeit (Linie), Stoßzeiten
 * (Raster) und Top/Flop. Jedes Diagramm hat eine gleichwertige Tabelle. Die Seite lädt erst beim
 * Öffnen nach, und mit ihr Recharts (eigenes Paket „charts“, vite.config.ts).
 */
export function StatisticsPage() {
  const now = useMinuteClock();
  const today = isoDate(now);
  const [params, updateParams] = useLatestSearchParams();
  // Ziel für den Fokus, wenn „Alle Gebäude zeigen“ mit seinem Hinweis verschwindet
  const buildingField = useRef<HTMLSelectElement>(null);
  const search = readStatsSearch(params, today);
  const result = statsQuery(search, today);
  const query = 'query' in result ? result.query : null;
  const errors = 'errors' in result ? result.errors : {};

  const buildings = useQuery({ queryKey: adminBuildingsKey, queryFn: fetchAdminBuildings });
  const stats = useQuery({
    queryKey: statsKeys.query(query ?? { from: '', to: '', granularity: 'day' }),
    queryFn: () => fetchStats(query!),
    enabled: query !== null,
    staleTime: STALE_MS,
    // Beim Ändern der Auswahl bleibt der letzte Stand stehen, bis der neue da ist
    placeholderData: (previous) => previous,
  });

  function change(values: Record<string, string | null>) {
    updateParams(
      (current) => {
        for (const [name, value] of Object.entries(values)) {
          if (value === null) current.delete(name);
          else current.set(name, value);
        }
        return current;
      },
      { replace: true },
    );
  }

  const data = query ? stats.data : undefined;
  const buildingName =
    data?.buildingName ?? buildings.data?.find((building) => building.id === search.building)?.name;
  const missingBuilding =
    stats.error instanceof ApiError && stats.error.status === 404 && search.building !== undefined;

  let content;
  if (!query) {
    content = (
      <EmptyState
        icon={<CalendarSearch className="size-6" />}
        title="Zeitraum passt nicht"
        description="Prüfe „Von“ und „Bis“; was nicht passt, steht am Feld."
      />
    );
  } else if (missingBuilding) {
    content = (
      <EmptyState
        icon={<Building2 className="size-6" />}
        title="Gebäude nicht gefunden"
        description="Das Gebäude aus dem Link gibt es nicht. Wähle ein anderes oder alle Gebäude."
        action={
          <Button
            variant="secondary"
            onClick={() => {
              change({ gebaeude: null });
              // Der Hinweis samt Schaltfläche verschwindet; der Fokus geht an die Wahl, die jetzt
              // „Alle Gebäude“ zeigt, statt an den Anfang der Seite
              buildingField.current?.focus();
            }}
          >
            Alle Gebäude zeigen
          </Button>
        }
      />
    );
  } else if (stats.isError && !data) {
    content = (
      <EmptyState
        icon={<CloudOff className="size-6" />}
        title="Statistik konnte nicht geladen werden"
        description={loadErrorText(stats.error)}
        action={
          <Button variant="secondary" onClick={() => void stats.refetch()}>
            Erneut laden
          </Button>
        }
      />
    );
  } else if (!data) {
    content = <LoadingState />;
  } else if (data.summary.rooms === 0) {
    content = (
      <EmptyState
        icon={<BarChart3 className="size-6" />}
        title="Keine Räume im Zeitraum"
        description="Hier gibt es keine aktiven Räume und keine Räume mit Buchungen im Zeitraum. Wähle ein anderes Gebäude."
      />
    );
  } else {
    content = (
      <>
        {stats.isError && (
          <p role="alert" className="text-sm text-ink-2">
            Aktualisierung fehlgeschlagen. Die Statistik zeigt den letzten bekannten Stand.
          </p>
        )}
        <StatsContent data={data} stale={stats.isPlaceholderData} />
      </>
    );
  }

  return (
    <section aria-labelledby="stats-heading">
      <PageTitle
        id="stats-heading"
        title="Statistik"
        context={contextText(search, query, today, buildingName)}
        aside={<CsvButton query={query} />}
      />
      <div className="flex flex-col gap-10 md:gap-12">
        <StatsFilters
          search={search}
          today={today}
          errors={errors}
          buildings={buildings.data}
          buildingRef={buildingField}
          onChange={change}
        />
        {/* Ein Satz für Screenreader, wenn ein neuer Stand da ist (der Rest ändert sich still) */}
        <p role="status" className="sr-only">
          {data && !stats.isPlaceholderData
            ? `Statistik ${periodText(data.fromDate, data.toDate)} geladen`
            : ''}
        </p>
        {content}
      </div>
    </section>
  );
}
