import { atClockTime, parseIsoDate } from '@/lib/zone';

/**
 * Filter der Raumliste. Sie stehen vollständig in der URL (`?gebaeude=1&plaetze=8&tags=1,3`), damit
 * eine Suche als Link teilbar ist und Zurück/Vor im Browser funktioniert. Datum und Uhrzeiten sind
 * Wiener Zeit (wie die Öffnungszeiten), auch auf Geräten in einer anderen Zone; erst für die API
 * werden daraus UTC-Zeitpunkte.
 */
export interface RoomFilters {
  buildingId: number | null;
  /** `JJJJ-MM-TT` (Kalendertag in Wien); leer = heute. */
  date: string;
  /** `HH:MM`; leer = kein Zeitfenster. */
  from: string;
  to: string;
  minSeats: number | null;
  tagIds: number[];
  accessible: boolean;
}

export const emptyFilters: RoomFilters = {
  buildingId: null,
  date: '',
  from: '',
  to: '',
  minSeats: null,
  tagIds: [],
  accessible: false,
};

/** Höchste Seitengröße der API; die Liste lädt alles in einer Seite (siehe TASKS.md, INT-21). */
export const PAGE_SIZE = 100;

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

function positiveInt(value: string | null): number | null {
  if (!value || !/^\d+$/.test(value)) return null;
  const number = Number(value);
  return number >= 1 ? number : null;
}

/** Liest die Filter aus der URL; ungültige Werte (von Hand geänderter Link) zählen als nicht gesetzt. */
export function parseFilters(params: URLSearchParams): RoomFilters {
  const date = params.get('datum') ?? '';
  const from = params.get('von') ?? '';
  const to = params.get('bis') ?? '';
  const tagIds = (params.get('tags') ?? '')
    .split(',')
    .map(positiveInt)
    .filter((id): id is number => id !== null);
  return {
    buildingId: positiveInt(params.get('gebaeude')),
    date: DATE.test(date) ? date : '',
    from: TIME.test(from) ? from : '',
    to: TIME.test(to) ? to : '',
    minSeats: positiveInt(params.get('plaetze')),
    tagIds: [...new Set(tagIds)].sort((a, b) => a - b),
    accessible: params.get('barrierefrei') === '1',
  };
}

/** Schreibt nur gesetzte Filter in die URL, damit Links kurz bleiben. */
export function toSearchParams(filters: RoomFilters): URLSearchParams {
  const params = new URLSearchParams();
  if (filters.buildingId !== null) params.set('gebaeude', String(filters.buildingId));
  if (filters.date) params.set('datum', filters.date);
  if (filters.from) params.set('von', filters.from);
  if (filters.to) params.set('bis', filters.to);
  if (filters.minSeats !== null) params.set('plaetze', String(filters.minSeats));
  if (filters.tagIds.length > 0) params.set('tags', filters.tagIds.join(','));
  if (filters.accessible) params.set('barrierefrei', '1');
  return params;
}

export type TimeWindow =
  | { kind: 'none' }
  | { kind: 'incomplete' }
  | { kind: 'invalid' }
  | { kind: 'valid'; from: Date; to: Date };

/**
 * Zeitfenster aus Datum, Von und Bis. Die API verlangt Beginn und Ende gemeinsam und Ende nach
 * Beginn; alles andere wird gar nicht erst gesendet.
 */
export function timeWindow(filters: RoomFilters, now = new Date()): TimeWindow {
  if (!filters.from && !filters.to) return { kind: 'none' };
  if (!filters.from || !filters.to) return { kind: 'incomplete' };
  const day = filters.date ? parseIsoDate(filters.date) : now;
  const from = atClockTime(day, filters.from);
  const to = atClockTime(day, filters.to);
  if (!from || !to || to <= from) return { kind: 'invalid' };
  return { kind: 'valid', from, to };
}

/** Eine Stunde nach `time`, höchstens 23:59; Vorschlag für „Bis“, sobald „Von“ gewählt ist. */
export function oneHourLater(time: string): string {
  const [hours = 0, minutes = 0] = time.split(':').map(Number);
  if (hours >= 23) return '23:59';
  return `${String(hours + 1).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

/** Parameter für `GET /api/v1/rooms`. */
export function toApiQuery(filters: RoomFilters, now = new Date()): string {
  const params = new URLSearchParams();
  if (filters.buildingId !== null) params.set('building', String(filters.buildingId));
  const window = timeWindow(filters, now);
  if (window.kind === 'valid') {
    params.set('from', window.from.toISOString());
    params.set('to', window.to.toISOString());
  }
  if (filters.minSeats !== null) params.set('minSeats', String(filters.minSeats));
  if (filters.tagIds.length > 0) params.set('tags', filters.tagIds.join(','));
  if (filters.accessible) params.set('accessible', 'true');
  params.set('size', String(PAGE_SIZE));
  return params.toString();
}

/** Zahl der gesetzten Filter; das Zeitfenster (Datum, Von, Bis) zählt als einer. */
export function activeFilterCount(filters: RoomFilters): number {
  return (
    (filters.buildingId !== null ? 1 : 0) +
    (filters.date || filters.from || filters.to ? 1 : 0) +
    (filters.minSeats !== null ? 1 : 0) +
    filters.tagIds.length +
    (filters.accessible ? 1 : 0)
  );
}

/**
 * Ob die Liste tatsächlich gefiltert ist, d. h. ob die API einen Filter bekommt. Ein Datum ohne
 * Von/Bis oder ein unvollständiges Zeitfenster filtert noch nicht.
 */
export function isFiltering(filters: RoomFilters, now = new Date()): boolean {
  return (
    filters.buildingId !== null ||
    timeWindow(filters, now).kind === 'valid' ||
    filters.minSeats !== null ||
    filters.tagIds.length > 0 ||
    filters.accessible
  );
}

/**
 * Router-State auf dem Weg von der Raumliste zu einem Raum: der Suchteil der Liste (`?plaetze=8`),
 * damit „Zurück zur Raumliste“ die Filter wiederherstellt. Zurück im Browser braucht ihn nicht, die
 * Filter stehen ohnehin in der URL.
 */
export interface RoomsListState {
  roomsSearch: string;
}

/**
 * Ob die Seite von der Raumliste aus geöffnet wurde (die Raumkarte gibt `roomsSearch` mit, auch
 * leer). Dann ist der vorige Eintrag im Verlauf die Liste, und „Zurück zur Raumliste“ geht dorthin
 * zurück, statt einen neuen Eintrag anzulegen.
 */
export function cameFromRoomsList(state: unknown): boolean {
  return (
    typeof state === 'object' &&
    state !== null &&
    'roomsSearch' in state &&
    typeof state.roomsSearch === 'string'
  );
}

/**
 * Ziel für „Zurück zur Raumliste“: die Liste mit den Filtern aus dem Router-State, ohne State (Link
 * geteilt, Seite neu geöffnet) die Liste ohne Filter. Übernommen wird nur ein Suchteil.
 */
export function roomsListPath(state: unknown): string {
  const search =
    typeof state === 'object' && state !== null && 'roomsSearch' in state
      ? state.roomsSearch
      : undefined;
  return typeof search === 'string' && /^\?[^#]+$/.test(search) ? `/${search}` : '/';
}
