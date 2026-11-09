import { ApiError, apiFetch } from '@/api/client';
import type { Problem } from '@/api/admin';
import {
  bookingKeys,
  isBookingAlternatives,
  type BookingAlternatives,
  type BookingStatus,
} from '@/api/bookings';

/*
 * Serienbuchungen (INT-93, INT-94; Vertrag in docs/serienbuchungen.md, Abschnitt 3): Vorschau ohne
 * zu buchen, Anlegen, Lesen und Stornieren unter `/api/v1/booking-series`. Jeder gebuchte Termin ist
 * eine normale Buchung mit `seriesId` (`api/bookings.ts`); einen einzelnen Termin storniert weiter
 * `DELETE /bookings/{id}`. Den Standort für den Mindestvorlauf trägt wie bei jeder Anfrage der
 * Header `X-Simulated-Location` (`api/client.ts`). Zeitpunkte als UTC-Text, `until` als
 * Kalendertag in Wien (`JJJJ-MM-TT`, einschließlich).
 */

/** Rhythmus einer Serie am Wochentag des ersten Termins: jede Woche bzw. alle 2 Wochen. */
export type SeriesRhythm = 'WEEKLY' | 'BIWEEKLY';

/** Status einer Serie: läuft, storniert (Person oder Verwaltung), automatisch storniert (Job). */
export type SeriesStatus = 'ACTIVE' | 'CANCELLED' | 'AUTO_CANCELLED';

/** Status eines Termins in der Vorschau; die Oberfläche sagt „Frei“, „Belegt“, „Nicht möglich“. */
export type OccurrenceStatus = 'FREE' | 'TAKEN' | 'NOT_POSSIBLE';

/**
 * Warum ein Termin nicht frei ist: Raum belegt (`TAKEN`), sonst `NOT_POSSIBLE` mit Limit,
 * Mindestvorlauf (nur beim ersten), an diesem Wochentag geschlossen, außerhalb der Öffnungszeit.
 */
export type OccurrenceReason =
  'ROOM_TAKEN' | 'LIMIT_REACHED' | 'LEAD_TIME' | 'CLOSED' | 'OPENING_HOURS';

/** Anfrage für Vorschau und Anlegen (`BookingSeriesRequest`). */
export interface SeriesRequest {
  roomId: number;
  /** Beginn und Ende des ersten Termins, auf der Viertelstunde. */
  start: Date;
  end: Date;
  rhythm: SeriesRhythm;
  /** Letzter möglicher Tag in Wien (`JJJJ-MM-TT`), einschließlich. */
  until: string;
}

/** Ein Termin der Vorschau (`SeriesOccurrencePreview`), auch `skipped` und die 409. */
export interface SeriesOccurrencePreview {
  /** Stelle im Plan ab 1; übersprungene zählen mit. */
  number: number;
  start: string;
  end: string;
  status: OccurrenceStatus;
  /** Fehlt bei `FREE`, ebenso `message`. */
  reason?: OccurrenceReason;
  /** Satz des Servers, wie `POST /bookings` ihn für diese Regel sagt. */
  message?: string;
  /**
   * Nur in der Vorschau, bei `ROOM_TAKEN` und `LIMIT_REACHED`, je Gruppe höchstens 1 (INT-25-Form);
   * ein Hinweis, gehört nicht zur Serie. Fehlt, wenn die Suche scheiterte.
   */
  alternatives?: BookingAlternatives;
}

/** Antwort der Vorschau (`BookingSeriesPreview`). */
export interface SeriesPreview {
  roomId: number;
  roomName: string;
  rhythm: SeriesRhythm;
  until: string;
  /** Jeder Termin des Plans, nach `number`. */
  occurrences: SeriesOccurrencePreview[];
}

/** Ein Termin einer angelegten Serie (`SeriesOccurrence`). */
export interface SeriesOccurrence {
  number: number;
  /** Der Buchung (nach vorzeitigem Auschecken das neue Ende); ohne Buchung der Plan. */
  start: string;
  end: string;
  /** `null`: beim Anlegen übersprungen, es gibt keine Buchung. */
  bookingId: number | null;
  /** Gespeicherter Status der Buchung, `null` ohne Buchung. */
  status: BookingStatus | null;
}

/** Eine Serie (`BookingSeriesResponse`). */
export interface BookingSeries {
  id: number;
  roomId: number;
  roomName: string;
  buildingName: string;
  /** Beide `null` nach der Anonymisierung (12 Monate). */
  userId: number | null;
  userName: string | null;
  rhythm: SeriesRhythm;
  /** Erster Termin laut Plan. */
  start: string;
  end: string;
  until: string;
  status: SeriesStatus;
  createdAt: string;
  /** Fehlt bei `ACTIVE`. */
  endedAt?: string;
  /** Termine, die jetzt aktiv sind. */
  remaining: number;
  occurrences: SeriesOccurrence[];
}

/** Antwort auf das Anlegen (201, `BookingSeriesCreated`): ohne Zutritt, den gibt es je Termin. */
export interface SeriesCreated {
  series: BookingSeries;
  /** Beim Anlegen nicht freie Termine, nach `number`, ohne `alternatives`; leer, wenn alle gebucht. */
  skipped: SeriesOccurrencePreview[];
}

/** Antwort auf das Stornieren (`BookingSeriesCancelResponse`). */
export interface SeriesCancelResult {
  /** Nach Beginn; leer, wenn nichts mehr zu stornieren war (kein Fehler). */
  cancelledBookingIds: number[];
  series: BookingSeries;
}

/** Verweis auf die Serie an einer eigenen Buchung (`MyBookingResponse.series`). */
export interface BookingSeriesRef {
  id: number;
  rhythm: SeriesRhythm;
  /** Stelle des Termins im Plan, übersprungene zählen mit („Termin 3 von 16“). */
  number: number;
  count: number;
  /** Status der Serie, nicht des Termins. */
  status: SeriesStatus;
}

/**
 * 409 beim Anlegen (`SeriesConflictProblem`): `SERIES_NOTHING_FREE`, wenn kein Termin mehr frei ist,
 * mit allen Terminen; `ROOM_TAKEN` nur, wenn trotz der Sperren eine andere Buchung dazwischenkam
 * (ohne `occurrences`, nichts gespeichert).
 */
export interface SeriesConflictProblem extends Problem {
  code?: 'SERIES_NOTHING_FREE' | 'ROOM_TAKEN';
  /** Nur bei `SERIES_NOTHING_FREE`: alle Termine wie in der Vorschau, ohne `alternatives`. */
  occurrences?: SeriesOccurrencePreview[];
}

const RHYTHMS: readonly string[] = ['WEEKLY', 'BIWEEKLY'];
const OCCURRENCE_STATUSES: readonly string[] = ['FREE', 'TAKEN', 'NOT_POSSIBLE'];
const isText = (value: unknown): value is string => typeof value === 'string';

/** Hat ein Eintrag die Form von `SeriesOccurrencePreview`? Vorschläge, wenn da, wie INT-25. */
function isOccurrencePreview(value: unknown): value is SeriesOccurrencePreview {
  const entry = value as Partial<SeriesOccurrencePreview> | null;
  return (
    typeof entry === 'object' &&
    entry !== null &&
    typeof entry.number === 'number' &&
    isText(entry.start) &&
    isText(entry.end) &&
    isText(entry.status) &&
    OCCURRENCE_STATUSES.includes(entry.status) &&
    (entry.message === undefined || isText(entry.message)) &&
    (entry.alternatives === undefined || isBookingAlternatives(entry.alternatives))
  );
}

/** Hat die Antwort die Form von `BookingSeriesPreview`? Sonst zeigt der Dialog einen Fehler. */
export function isSeriesPreview(value: unknown): value is SeriesPreview {
  const preview = value as Partial<SeriesPreview> | null;
  return (
    typeof preview === 'object' &&
    preview !== null &&
    typeof preview.roomId === 'number' &&
    isText(preview.rhythm) &&
    RHYTHMS.includes(preview.rhythm) &&
    Array.isArray(preview.occurrences) &&
    preview.occurrences.every(isOccurrencePreview)
  );
}

/** Body der Anfrage wie `BookingSeriesRequest` (Zeitpunkte als UTC-Text). */
function body({ roomId, start, end, rhythm, until }: SeriesRequest): string {
  return JSON.stringify({
    roomId,
    start: start.toISOString(),
    end: end.toISOString(),
    rhythm,
    until,
  });
}

/**
 * Vorschau einer Serie, ohne zu buchen (`POST /booking-series/preview`): jeder Termin mit Status
 * und Grund. 400 nach den Regeln der Anfrage (`errors` an `start`, `end` oder `until`), 403 für
 * Studierende, 404 für einen Raum, den es nicht (mehr) gibt.
 */
export async function previewSeries(
  request: SeriesRequest,
  { signal }: { signal?: AbortSignal } = {},
): Promise<SeriesPreview> {
  const answer = await apiFetch<unknown>('/booking-series/preview', {
    method: 'POST',
    body: body(request),
    ...(signal ? { signal } : {}),
  });
  if (!isSeriesPreview(answer)) {
    throw new Error('POST /booking-series/preview lieferte keine Vorschau.');
  }
  return answer;
}

/**
 * Legt die Serie an und bucht die Termine, die jetzt frei sind (`POST /booking-series`, 201); die
 * übrigen nennt `skipped`. Ist keiner frei, 409 `SERIES_NOTHING_FREE` (`seriesNothingFree`), es
 * entsteht keine Serie. Kein Nachsehen bei fehlender Antwort (anders als `bookRoom`).
 */
export function createSeries(request: SeriesRequest): Promise<SeriesCreated> {
  return apiFetch<SeriesCreated>('/booking-series', { method: 'POST', body: body(request) });
}

/** Eine Serie mit allen Terminen (`GET /booking-series/{id}`): eigene, als Admin jede. */
export function fetchSeries(id: number): Promise<BookingSeries> {
  return apiFetch<BookingSeries>(`/booking-series/${id}`);
}

/**
 * Storniert die aktiven Termine einer Serie (`DELETE /booking-series/{id}`), mit `from` nur die ab
 * diesem Beginn („diesen und alle folgenden“), ohne alle. Nichts mehr zu tun: 200 mit leerer Liste.
 */
export function cancelSeries(id: number, from?: Date): Promise<SeriesCancelResult> {
  const query = from ? `?${new URLSearchParams({ from: from.toISOString() })}` : '';
  return apiFetch<SeriesCancelResult>(`/booking-series/${id}${query}`, { method: 'DELETE' });
}

/**
 * Die Termine einer 409 `SERIES_NOTHING_FREE` vom Anlegen, sonst `undefined` (auch bei einer 409
 * `ROOM_TAKEN`, die es nur theoretisch gibt, und bei einer Antwort in falscher Form).
 */
export function seriesNothingFree(error: unknown): SeriesOccurrencePreview[] | undefined {
  if (!(error instanceof ApiError) || error.status !== 409) return undefined;
  const problem = error.body as SeriesConflictProblem | undefined;
  if (problem?.code !== 'SERIES_NOTHING_FREE') return undefined;
  const { occurrences } = problem;
  return Array.isArray(occurrences) && occurrences.every(isOccurrencePreview)
    ? occurrences
    : undefined;
}

/**
 * Schlüssel der Vorschau: Raum, erster Termin, Rhythmus, Enddatum und Standort (Wert des Headers,
 * ein anderer Standort ändert den Vorlauf). Unter `['bookings']`, damit `refreshAfterBookingChange`
 * sie nach jeder Änderung an Buchungen neu lädt.
 */
export const seriesKeys = {
  preview: ({ roomId, start, end, rhythm, until }: SeriesRequest, location: string) =>
    [
      ...bookingKeys.all,
      'series-preview',
      roomId,
      start.toISOString(),
      end.toISOString(),
      rhythm,
      until,
      location,
    ] as const,
};
