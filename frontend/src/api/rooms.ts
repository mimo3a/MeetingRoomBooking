import { apiFetch } from '@/api/client';
import type { RoomStatus } from '@/components/ui/StatusBadge';

export interface Tag {
  id: number;
  name: string;
  predefined: boolean;
}

export interface Building {
  id: number;
  name: string;
  address: string;
}

/** Raum aus der Suche (`GET /rooms`); nur die Felder, die das Frontend bisher braucht. */
export interface Room {
  id: number;
  name: string;
  buildingId: number;
  buildingName: string;
  floorId: number;
  floorLevel: number;
  floorName: string;
  seats: number;
  accessible: boolean;
  walkMinutes: number;
  tags: Tag[];
  /** Aktueller, vom Backend berechneter Status. */
  status: RoomStatus;
  /** Nächste Buchung, die nach jetzt beginnt (UTC); fehlt, wenn keine ansteht. */
  nextBooking?: { start: string; end: string };
}

export interface RoomPage {
  content: Room[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

/** Raumsuche; `query` sind die Parameter der API (siehe `toApiQuery`). */
export function fetchRooms(query: string): Promise<RoomPage> {
  return apiFetch<RoomPage>(`/rooms?${query}`);
}

/**
 * Ein Raum (`GET /rooms/{id}`), etwa für die Raumdetails. Die Antwort enthält mehr Felder als
 * `Room` (Zugangsart, Anzeige, Öffnungszeiten); wer sie braucht, ergänzt den Typ.
 */
export function fetchRoom(id: number): Promise<Room> {
  return apiFetch<Room>(`/rooms/${id}`);
}

export function fetchBuildings(): Promise<Building[]> {
  return apiFetch<Building[]>('/buildings');
}

export function fetchTags(): Promise<Tag[]> {
  return apiFetch<Tag[]>('/tags');
}
