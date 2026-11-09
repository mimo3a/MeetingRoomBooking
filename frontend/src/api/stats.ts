import { apiFetch } from '@/api/client';
import { apiFetchFile, type ApiFile } from '@/api/file';

/*
 * Statistik für Admins (INT-39, Josef): `GET /admin/stats` und `GET /admin/stats/export.csv`, nur
 * aggregiert, ohne Personendaten. Quelle der Wahrheit ist das Backend
 * (`analytics/StatsController`, `StatsResponse`, `StatsService`).
 */

/** Zeiteinheit der Zeitreihe; geht klein geschrieben hinaus und kommt groß zurück (`Granularity`). */
export type Granularity = 'day' | 'week' | 'month';

/**
 * Parameter wie im Backend: `from`/`to` sind Kalendertage in Wien (`JJJJ-MM-TT`, `to`
 * einschließlich, höchstens 366 Tage, `from` nicht in der Zukunft), `building` optional.
 */
export interface StatsQuery {
  from: string;
  to: string;
  granularity: Granularity;
  building?: number;
}

/** Kennzahlen des ganzen Zeitraums. `null` heißt „nicht berechenbar“ (als „–“ zeigen, nie als 0). */
export interface StatsSummary {
  rooms: number;
  /** Buchungen mit Beginn im Zeitraum, ohne Stornos. */
  bookings: number;
  bookedHours: number;
  averageDurationMinutes: number | null;
  /** RELEASED oder RESERVED mit abgelaufener Frist. */
  noShows: number;
  /** No-Shows, CHECKED_IN und COMPLETED. */
  decided: number;
  ghostRatePercent: number | null;
  openHours: number;
  occupiedHours: number;
  utilizationPercent: number | null;
  bookedPercent: number | null;
}

export interface RoomStats {
  roomId: number;
  roomName: string;
  buildingId: number;
  buildingName: string;
  seats: number;
  /** `false` bei deaktivierten Räumen, die im Zeitraum noch Buchungen hatten. */
  active: boolean;
  openHours: number;
  occupiedHours: number;
  /** Belegte Zeit in % der Öffnungszeit; `null` ohne Öffnungszeit. */
  utilizationPercent: number | null;
  bookedPercent: number | null;
  bookings: number;
  bookedHours: number;
  noShows: number;
  decided: number;
  ghostRatePercent: number | null;
}

export interface StatsBucket {
  /** Erster Tag der Einheit (Wien); bei Woche und Monat kann er vor `fromDate` liegen. */
  start: string;
  bookings: number;
  bookedHours: number;
}

export interface HeatmapCell {
  /** ISO-Wochentag, 1 = Montag … 7 = Sonntag. */
  weekday: number;
  /** Stunde in Wiener Zeit, 0–23. */
  hour: number;
  /** Belegte Raumstunden in dieser Zelle über den ganzen Zeitraum. */
  occupiedHours: number;
  /** Durchschnittlich gleichzeitig belegte Räume in dieser Stunde. */
  averageOccupiedRooms: number;
}

export interface StatsResponse {
  fromDate: string;
  toDate: string;
  /** Beginn und Ende des ausgewerteten Zeitraums (UTC); das Ende ist höchstens jetzt. */
  from: string;
  to: string;
  granularity: 'DAY' | 'WEEK' | 'MONTH';
  buildingId: number | null;
  buildingName: string | null;
  summary: StatsSummary;
  /** Alle ausgewerteten Räume, nach Gebäude und Name. */
  rooms: RoomStats[];
  /** Höchstens 5 Räume mit der höchsten bzw. niedrigsten Auslastung (nur Räume mit Öffnungszeit). */
  top: RoomStats[];
  flop: RoomStats[];
  /** Buchungen pro Zeiteinheit, lückenlos. */
  series: StatsBucket[];
  /** Immer 168 Zellen, Montag 0 Uhr zuerst. */
  heatmap: HeatmapCell[];
}

export const statsKeys = {
  all: ['admin', 'stats'] as const,
  query: (query: StatsQuery) => ['admin', 'stats', query] as const,
};

function search({ from, to, granularity, building }: StatsQuery): string {
  const params = new URLSearchParams({ from, to, granularity });
  if (building !== undefined) params.set('building', String(building));
  return params.toString();
}

export function fetchStats(query: StatsQuery): Promise<StatsResponse> {
  return apiFetch<StatsResponse>(`/admin/stats?${search(query)}`);
}

/** Dieselbe Statistik als CSV für Excel (Abschnitte untereinander, `;`, Dezimalkomma, BOM). */
export function fetchStatsCsv(query: StatsQuery): Promise<ApiFile> {
  return apiFetchFile(`/admin/stats/export.csv?${search(query)}`, 'text/csv');
}

/** Name, wenn der Server keinen schickt: wie im Backend `statistik_<von>_<bis>.csv`. */
export function fallbackCsvName({ from, to }: StatsQuery): string {
  return `statistik_${from}_${to}.csv`;
}
