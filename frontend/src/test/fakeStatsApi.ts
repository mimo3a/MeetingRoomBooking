import type {
  Granularity,
  HeatmapCell,
  RoomStats,
  StatsBucket,
  StatsResponse,
  StatsSummary,
} from '@/api/stats';
import { addDays, isoDate, parseIsoDate, startOfWeek } from '@/lib/zone';
import { adminBuildings } from '@/test/fakeAdminApi';
import { json, type FakeApiOverrides } from '@/test/fakeApi';

type FakeHandler = NonNullable<FakeApiOverrides['other']>;

/*
 * Ersatz für `GET /admin/stats` und `GET /admin/stats/export.csv` (INT-39) in Vitest, mit festen
 * Zahlen: vier Räume in MCI I und MCI IV, einer ohne Öffnungszeit (kein Prozentwert), einer
 * deaktiviert. Zeitreihe lückenlos wie im Backend (`StatsService.series`), Heatmap mit 168 Zellen.
 * Dazu die Gebäude der Verwaltung (`GET /admin/buildings`) für den Gebäudefilter.
 */

function room(patch: Partial<RoomStats> & Pick<RoomStats, 'roomId' | 'roomName'>): RoomStats {
  return {
    buildingId: 1,
    buildingName: 'MCI I',
    seats: 8,
    active: true,
    openHours: 300,
    occupiedHours: 0,
    utilizationPercent: 0,
    bookedPercent: 0,
    bookings: 0,
    bookedHours: 0,
    noShows: 0,
    decided: 0,
    ghostRatePercent: null,
    ...patch,
  };
}

/** Räume der Statistik, wie die API sie sortiert (nach Gebäude und Name). */
export const statsRooms: RoomStats[] = [
  room({
    roomId: 11,
    roomName: 'I-1.04 Meeting',
    occupiedHours: 126,
    utilizationPercent: 42,
    bookedPercent: 48.5,
    bookings: 60,
    bookedHours: 145.5,
    noShows: 6,
    decided: 60,
    ghostRatePercent: 10,
  }),
  room({
    roomId: 12,
    roomName: 'I-2.01 Konferenz',
    seats: 20,
    occupiedHours: 213,
    utilizationPercent: 71,
    bookedPercent: 75.2,
    bookings: 92,
    bookedHours: 225.6,
    noShows: 4,
    decided: 90,
    ghostRatePercent: 4.4,
  }),
  room({
    roomId: 13,
    roomName: 'I-0.99 Alter Lesesaal',
    active: false,
    occupiedHours: 15,
    utilizationPercent: 5,
    bookedPercent: 9,
    bookings: 8,
    bookedHours: 27,
    noShows: 4,
    decided: 8,
    ghostRatePercent: 50,
  }),
  room({
    roomId: 41,
    roomName: 'IV-0.01 Altbau Salon',
    buildingId: 4,
    buildingName: 'MCI IV',
    openHours: 0,
    utilizationPercent: null,
    bookedPercent: null,
    bookings: 3,
    bookedHours: 4.5,
  }),
];

function summaryOf(rooms: RoomStats[]): StatsSummary {
  const sum = (pick: (room: RoomStats) => number) => rooms.reduce((all, r) => all + pick(r), 0);
  const percent = (part: number, whole: number) =>
    whole > 0 ? Math.round((part * 1000) / whole) / 10 : null;
  const bookings = sum((r) => r.bookings);
  const bookedHours = sum((r) => r.bookedHours);
  const openHours = sum((r) => r.openHours);
  const noShows = sum((r) => r.noShows);
  const decided = sum((r) => r.decided);
  return {
    rooms: rooms.length,
    bookings,
    bookedHours,
    averageDurationMinutes: bookings ? Math.round((bookedHours / bookings) * 600) / 10 : null,
    noShows,
    decided,
    ghostRatePercent: percent(noShows, decided),
    openHours,
    occupiedHours: sum((r) => r.occupiedHours),
    utilizationPercent: percent(
      sum((r) => r.occupiedHours),
      openHours,
    ),
    bookedPercent: percent(
      sum((r) => ((r.bookedPercent ?? 0) * r.openHours) / 100),
      openHours,
    ),
  };
}

function unitStart(day: Date, unit: Granularity): Date {
  if (unit === 'week') return startOfWeek(day);
  if (unit === 'month') return parseIsoDate(`${isoDate(day).slice(0, 7)}-01`);
  return day;
}

function nextUnit(start: Date, unit: Granularity): Date {
  if (unit === 'day') return addDays(start, 1);
  if (unit === 'week') return addDays(start, 7);
  const [year = 1970, month = 1] = isoDate(start).split('-').map(Number);
  return parseIsoDate(
    `${month === 12 ? year + 1 : year}-${String((month % 12) + 1).padStart(2, '0')}-01`,
  );
}

/** Lückenlose Zeitreihe ab der Einheit, die `from` enthält, bis `to`; Werte fest je Index. */
export function fakeSeries(from: string, to: string, unit: Granularity): StatsBucket[] {
  const last = parseIsoDate(to);
  const buckets: StatsBucket[] = [];
  for (
    let start = unitStart(parseIsoDate(from), unit);
    start <= last;
    start = nextUnit(start, unit)
  ) {
    const index = buckets.length;
    const bookings = (index * 7 + 3) % 11;
    buckets.push({ start: isoDate(start), bookings, bookedHours: bookings * 1.5 });
  }
  return buckets;
}

/** 168 Zellen, Montag 0 Uhr zuerst; belegt werktags von 08 bis 17 Uhr, am meisten Di 10 Uhr. */
export function fakeHeatmap(): HeatmapCell[] {
  const cells: HeatmapCell[] = [];
  for (let weekday = 1; weekday <= 7; weekday++) {
    for (let hour = 0; hour < 24; hour++) {
      const busy = weekday <= 5 && hour >= 8 && hour <= 17;
      let average = busy ? Math.round((1 + ((weekday + hour) % 4) * 0.4) * 100) / 100 : 0;
      if (weekday === 2 && hour === 10) average = 3.2;
      cells.push({ weekday, hour, occupiedHours: average * 9, averageOccupiedRooms: average });
    }
  }
  return cells;
}

const GRANULARITIES: Granularity[] = ['day', 'week', 'month'];

/** Antwort wie `StatsService.stats` für die Parameter einer Anfrage (ohne Prüfung der Regeln). */
export function fakeStats(params: URLSearchParams): StatsResponse {
  const from = params.get('from') ?? '2026-10-01';
  const to = params.get('to') ?? '2026-10-30';
  const unit = (params.get('granularity') ?? 'day') as Granularity;
  const buildingId = params.get('building') ? Number(params.get('building')) : null;
  const rooms = statsRooms.filter((r) => buildingId === null || r.buildingId === buildingId);
  const ranked = rooms.filter((r) => r.utilizationPercent !== null);
  const byUtilization = [...ranked].sort((a, b) => b.utilizationPercent! - a.utilizationPercent!);
  return {
    fromDate: from,
    toDate: to,
    from: parseIsoDate(from).toISOString(),
    // Wie im Backend endet der Zeitraum spätestens jetzt
    to: new Date(Math.min(addDays(parseIsoDate(to), 1).getTime(), Date.now())).toISOString(),
    granularity: unit.toUpperCase() as StatsResponse['granularity'],
    buildingId,
    buildingName: adminBuildings.find((b) => b.id === buildingId)?.name ?? null,
    summary: summaryOf(rooms),
    rooms,
    top: byUtilization.slice(0, 5),
    flop: [...byUtilization].reverse().slice(0, 5),
    series: fakeSeries(from, to, unit),
    heatmap: fakeHeatmap(),
  };
}

/** Inhalt der CSV wie `StatsCsv`: BOM, `;`, CRLF (hier nur der Kopf). */
export const FAKE_CSV = '\ufeffStatistik Meetingräume\r\nVon;2026-09-01;Bis;2026-11-04\r\n';

export interface FakeStatsApi {
  handle: FakeHandler;
  /** Abfragen an `GET /admin/stats` (Parameter). */
  queries: URLSearchParams[];
  /** Anfragen an den CSV-Export mit ihren Kopfzeilen. */
  downloads: { params: URLSearchParams; headers: Headers }[];
}

/**
 * Handler für `installFakeApi({ other })`. `stats` ersetzt die Antwort der Statistik (Fehler,
 * Verzögerung); `csv` die des Exports. Unbekannte Gebäude geben 404 wie im Backend, eine
 * unbekannte Zeiteinheit 400.
 */
export function createFakeStatsApi({
  stats,
  csv,
}: {
  stats?: (params: URLSearchParams) => Response | Promise<Response> | undefined;
  csv?: (params: URLSearchParams) => Response | Promise<Response> | undefined;
} = {}): FakeStatsApi {
  const queries: URLSearchParams[] = [];
  const downloads: FakeStatsApi['downloads'] = [];
  const check = (params: URLSearchParams): Response | undefined => {
    const building = params.get('building');
    if (building && !adminBuildings.some((b) => String(b.id) === building)) {
      return json(404, { detail: `Gebäude ${building} existiert nicht.` });
    }
    if (!GRANULARITIES.includes((params.get('granularity') ?? 'day') as Granularity)) {
      return json(400, { errors: { granularity: 'granularity muss day, week oder month sein.' } });
    }
    return undefined;
  };
  const handle: FakeHandler = async ({ url, headers }) => {
    if (url.pathname.endsWith('/admin/buildings')) return json(200, adminBuildings);
    if (url.pathname.endsWith('/admin/stats')) {
      queries.push(url.searchParams);
      return (
        (await stats?.(url.searchParams)) ??
        check(url.searchParams) ??
        json(200, fakeStats(url.searchParams))
      );
    }
    if (url.pathname.endsWith('/admin/stats/export.csv')) {
      downloads.push({ params: url.searchParams, headers });
      const own = await csv?.(url.searchParams);
      if (own) return own;
      const failed = check(url.searchParams);
      if (failed) return failed;
      const name = `statistik_${url.searchParams.get('from')}_${url.searchParams.get('to')}.csv`;
      return new Response(FAKE_CSV, {
        status: 200,
        headers: {
          'Content-Type': 'text/csv;charset=UTF-8',
          'Content-Disposition': `attachment; filename="${name}"`,
        },
      });
    }
    return undefined;
  };
  return { handle, queries, downloads };
}
