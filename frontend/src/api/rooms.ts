import { queryOptions } from '@tanstack/react-query';
import { apiFetch } from '@/api/client';
import { rememberActiveBuildings } from '@/booking/network';
import type { RoomStatus } from '@/components/ui/StatusBadge';

export interface Tag {
  id: number;
  name: string;
  predefined: boolean;
}

/** ISO-Wochentag wie im Backend (`java.time.DayOfWeek`). */
export type Weekday =
  'MONDAY' | 'TUESDAY' | 'WEDNESDAY' | 'THURSDAY' | 'FRIDAY' | 'SATURDAY' | 'SUNDAY';

/**
 * Öffnungszeit an einem Wochentag (Backend `OpeningHoursDto`); kein Eintrag für einen Tag heißt
 * geschlossen. `open` und `close` sind Ortszeit des MCI als `HH:MM` oder `HH:MM:SS`.
 */
export interface OpeningHours {
  weekday: Weekday;
  open: string;
  close: string;
}

/** Gebäude aus `GET /buildings`; die Stockwerke braucht das Frontend bisher nicht. */
export interface Building {
  id: number;
  name: string;
  address: string;
  openingHours: OpeningHours[];
}

/** Zugangsart (CLAUDE.md, „Zugangsarten pro Raum“): PIN am Türsystem, Schlüsselbox oder offen. */
export type AccessType = 'DIGITAL' | 'KEYBOX' | 'OPEN';
export type DisplayType = 'NONE' | 'SCREEN' | 'PROJECTOR' | 'INTERACTIVE_DISPLAY';
/** Himmelsrichtung der Fensterseite. */
export type Orientation = 'N' | 'NE' | 'E' | 'SE' | 'S' | 'SW' | 'W' | 'NW';

/** Raum aus der Suche (`GET /rooms`); nur die Felder, die die Raumliste braucht. */
export interface Room {
  id: number;
  name: string;
  buildingId: number;
  buildingName: string;
  floorId: number;
  floorLevel: number;
  /** Optional im Backend: ohne Namen `null`, angezeigt wird dann `floorLabel` aus der Ebene. */
  floorName: string | null;
  seats: number;
  accessible: boolean;
  walkMinutes: number;
  tags: Tag[];
  /** Abweichende Öffnungszeiten des Raums je Wochentag; für alle übrigen Tage gilt das Gebäude. */
  openingHours: OpeningHours[];
  /** Aktueller, vom Backend berechneter Status (nur aus Buchungen, ohne Öffnungszeiten). */
  status: RoomStatus;
  /**
   * Buchung, aus der „reserviert“ oder „belegt“ folgt (UTC); fehlt bei „frei“. Nur ihr Ende, keine
   * Kette anschließender Buchungen.
   */
  currentBooking?: { start: string; end: string };
  /** Nächste Buchung, die nach jetzt beginnt (UTC); fehlt, wenn keine ansteht. */
  nextBooking?: { start: string; end: string };
}

/**
 * Ein Raum mit allen Feldern von `RoomResponse` (`GET /rooms/{id}`; die Suche liefert dieselben).
 * Den Code der Schlüsselbox gibt es nur in Admin-Antworten; das Frontend liest ihn hier nie.
 */
export interface RoomDetails extends Room {
  doors: number;
  displayType: DisplayType;
  hasVentilation: boolean;
  hasShading: boolean;
  /** Fehlt, wenn niemand die Richtung eingetragen hat. */
  orientation?: Orientation | null;
  accessType: AccessType;
  /** Dürfen Studierende den Raum buchen? */
  studentBookable: boolean;
  /** Freitext zum Schlüssel, z. B. wo die Box hängt; nie der Code selbst. */
  keyPickupInfo?: string | null;
  active: boolean;
}

export interface RoomPage {
  content: Room[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

/** Mehr Seiten lädt die Liste nicht nach (bei 100 je Seite 2000 Räume); der Rest wäre ein Fehler. */
const MAX_PAGES = 20;

/**
 * Raumsuche über alle Seiten; `query` sind die Parameter der API (siehe `toApiQuery`). Die Liste
 * ordnet nach Gebäude und Stockwerk und zählt je Gruppe: Mit nur der ersten Seite (höchstens 100)
 * stimmten die Zahlen nicht, und die Räume dahinter waren auch mit Filtern nicht erreichbar (Bug
 * INT-82). Die API sortiert stabil (zuletzt nach Name und ID), die Seiten passen also aneinander;
 * kommt ein Raum durch eine Änderung zwischen zwei Abrufen doppelt, zählt er einmal.
 */
export async function fetchRooms(query: string): Promise<RoomPage> {
  const first = await apiFetch<RoomPage>(`/rooms?${query}`);
  const pages = Math.min(first.totalPages, MAX_PAGES);
  if (pages <= 1) return first;
  const rest = await Promise.all(
    Array.from({ length: pages - 1 }, (_, index) => {
      const params = new URLSearchParams(query);
      params.set('page', String(index + 1));
      return apiFetch<RoomPage>(`/rooms?${params}`);
    }),
  );
  const byId = new Map<number, Room>();
  for (const room of [first, ...rest].flatMap((page) => page.content)) {
    if (!byId.has(room.id)) byId.set(room.id, room);
  }
  const content = [...byId.values()];
  return { ...first, content, page: 0, size: content.length, totalPages: 1 };
}

/** Ein Raum mit allen Angaben (`GET /rooms/{id}`), für die Raumdetails. */
export function fetchRoom(id: number): Promise<RoomDetails> {
  return apiFetch<RoomDetails>(`/rooms/${id}`);
}

/**
 * Aktive Gebäude. Die Antwort geht auch an den Standort (`booking/network.ts`): Ein gewähltes
 * Gebäude, das hier fehlt (deaktiviert), zählt dann auch im Header der Anfragen wie keine Wahl.
 */
export async function fetchBuildings(): Promise<Building[]> {
  const buildings = await apiFetch<Building[]>('/buildings');
  if (Array.isArray(buildings)) rememberActiveBuildings(buildings);
  return buildings;
}

/** Gebäude (mit Öffnungszeiten) und Tags ändern sich selten. */
export const MASTER_DATA_STALE_MS = 5 * 60_000;

/**
 * Die eine Abfrage der aktiven Gebäude (`['buildings']`) für Raumliste, Raumseite, Belegung,
 * Buchungsdialog und Standort: derselbe Schlüssel und dieselbe Frische an jeder Stelle. Wer sie
 * nur bei Bedarf lädt, ergänzt `enabled` (`useQuery({ ...buildingsQuery, enabled })`).
 */
export const buildingsQuery = queryOptions({
  queryKey: ['buildings'],
  queryFn: fetchBuildings,
  staleTime: MASTER_DATA_STALE_MS,
});

export function fetchTags(): Promise<Tag[]> {
  return apiFetch<Tag[]>('/tags');
}
