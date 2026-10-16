import type { QueryClient } from '@tanstack/react-query';
import type {
  AccessType,
  AdminBuilding,
  AdminFloor,
  AdminRoom,
  DisplayType,
  Orientation,
} from '@/api/admin';
import { adminRoomsKey, roomsKey, tagsKey } from '@/admin/tags';
import { floorLabel } from '@/rooms/roomFacts';

/** Gebäude der Verwaltung (auch deaktivierte, mit Stockwerken). */
export const adminBuildingsKey = ['admin', 'buildings'] as const;
/** Gebäudeliste des Raumfilters (`RoomsPage`), nur aktive Gebäude. */
export const buildingsKey = ['buildings'] as const;
export { adminRoomsKey, tagsKey };

/**
 * Nach einer Änderung an Gebäuden, Stockwerken oder Räumen neu laden: die Verwaltung und die
 * Raumsuche samt Gebäudefilter. Inaktive Abfragen werden nur als veraltet markiert.
 */
export function refreshFacilityData(client: QueryClient) {
  for (const queryKey of [adminBuildingsKey, adminRoomsKey, roomsKey, buildingsKey]) {
    void client.invalidateQueries({ queryKey });
  }
}

/**
 * Schreibt eine Antwort sofort in die Listen der Verwaltung, damit die neue oder geänderte Zeile
 * da ist, wenn das Sheet schließt und der Fokus zu ihr springt; der Abgleich folgt über
 * `refreshFacilityData`.
 */
export function putBuildingInCache(client: QueryClient, building: AdminBuilding) {
  client.setQueryData<AdminBuilding[]>(adminBuildingsKey, (old) =>
    old ? upsert(old, building) : old,
  );
}

export function putFloorInCache(client: QueryClient, floor: AdminFloor) {
  client.setQueryData<AdminBuilding[]>(adminBuildingsKey, (old) =>
    old?.map((building) => {
      const floors = building.floors.filter((entry) => entry.id !== floor.id);
      return building.id === floor.buildingId
        ? { ...building, floors: [...floors, floor] }
        : { ...building, floors };
    }),
  );
  // Räume tragen Ebene und Namen ihres Stockwerks mit
  client.setQueryData<AdminRoom[]>(adminRoomsKey, (old) =>
    old?.map((room) =>
      room.floorId === floor.id
        ? { ...room, floorLevel: floor.level, floorName: floor.name }
        : room,
    ),
  );
}

export function dropFloorFromCache(client: QueryClient, floorId: number) {
  client.setQueryData<AdminBuilding[]>(adminBuildingsKey, (old) =>
    old?.map((building) => ({
      ...building,
      floors: building.floors.filter((floor) => floor.id !== floorId),
    })),
  );
}

export function putRoomInCache(client: QueryClient, room: AdminRoom) {
  client.setQueryData<AdminRoom[]>(adminRoomsKey, (old) => (old ? upsert(old, room) : old));
}

function upsert<T extends { id: number }>(list: readonly T[], item: T): T[] {
  return list.some((entry) => entry.id === item.id)
    ? list.map((entry) => (entry.id === item.id ? item : entry))
    : [...list, item];
}

/** Name eines Stockwerks: der eingetragene, sonst aus der Ebene (wie in der Raumliste). */
export function floorTitle(floor: Pick<AdminFloor, 'level' | 'name'>): string {
  return floorLabel(floor.level, floor.name);
}

/** „Ebene 2“, für Screenreader und Angaben; „Ebene -1“ für das erste Untergeschoss. */
export function levelText(level: number): string {
  return `Ebene ${level}`;
}

/**
 * Teilt „I-0.12 Besprechung“ in Raumcode und Namen, damit der Code in der Schildstimme stehen
 * kann. Ein Code ist das erste Wort, wenn es eine Ziffer enthält; sonst gibt es keinen.
 */
export function splitRoomName(name: string): { code?: string; rest: string } {
  const [, code, rest] = /^(\S*\d\S*)\s+(.+)$/.exec(name.trim()) ?? [];
  return code && rest ? { code, rest } : { rest: name.trim() };
}

/** Zugangsarten mit dem Satz, der sie im Formular erklärt (wie in CLAUDE.md und im Entwurf). */
export const accessTypes: { value: AccessType; label: string; description: string }[] = [
  {
    value: 'DIGITAL',
    label: 'Digital',
    description: 'PIN am Türsystem. Nur die buchende Person bekommt ihn.',
  },
  {
    value: 'KEYBOX',
    label: 'Schlüsselbox',
    description: 'Der Code der Box steht in der App bei der Buchung.',
  },
  { value: 'OPEN', label: 'Offen', description: 'Unversperrt. Check-in in der App.' },
];

export function accessTypeLabel(value: AccessType): string {
  return accessTypes.find((entry) => entry.value === value)?.label ?? value;
}

export const displayTypes: { value: DisplayType; label: string }[] = [
  { value: 'NONE', label: 'Kein Bildschirm' },
  { value: 'SCREEN', label: 'Bildschirm' },
  { value: 'PROJECTOR', label: 'Beamer' },
  { value: 'INTERACTIVE_DISPLAY', label: 'Interaktives Display' },
];

export const orientations: { value: Orientation; label: string }[] = [
  { value: 'N', label: 'Norden' },
  { value: 'NE', label: 'Nordosten' },
  { value: 'E', label: 'Osten' },
  { value: 'SE', label: 'Südosten' },
  { value: 'S', label: 'Süden' },
  { value: 'SW', label: 'Südwesten' },
  { value: 'W', label: 'Westen' },
  { value: 'NW', label: 'Nordwesten' },
];

export function seatsLabel(seats: number): string {
  return seats === 1 ? '1 Platz' : `${seats} Plätze`;
}

/** Ein Stockwerk im Baum mit seinen Räumen (nach Namen). */
export interface FloorNode {
  floor: AdminFloor;
  rooms: AdminRoom[];
}

/** Ein Gebäude im Baum mit seinen Stockwerken (von unten nach oben). */
export interface BuildingNode {
  building: AdminBuilding;
  floors: FloorNode[];
  roomCount: number;
}

const byName = new Intl.Collator('de', { numeric: true, sensitivity: 'base' });

/**
 * Baut den Baum Gebäude → Stockwerk → Raum aus den beiden Admin-Listen. Gebäude nach Namen,
 * Stockwerke nach Ebene, Räume nach Namen (Ziffern als Zahl: „I-0.9“ vor „I-0.12“). Ein Raum,
 * dessen Stockwerk (noch) in keinem Gebäude steht, fehlt, bis beide Listen wieder zusammenpassen.
 */
export function buildFacilityTree(
  buildings: readonly AdminBuilding[],
  rooms: readonly AdminRoom[],
): BuildingNode[] {
  const roomsByFloor = new Map<number, AdminRoom[]>();
  for (const room of rooms) {
    const list = roomsByFloor.get(room.floorId) ?? [];
    list.push(room);
    roomsByFloor.set(room.floorId, list);
  }
  return [...buildings]
    .sort((a, b) => byName.compare(a.name, b.name))
    .map((building) => {
      const floors = [...building.floors]
        .sort((a, b) => a.level - b.level)
        .map((floor) => ({
          floor,
          rooms: [...(roomsByFloor.get(floor.id) ?? [])].sort((a, b) =>
            byName.compare(a.name, b.name),
          ),
        }));
      return {
        building,
        floors,
        roomCount: floors.reduce((sum, node) => sum + node.rooms.length, 0),
      };
    });
}

/** Das Gebäude, zu dem ein Stockwerk gehört. */
export function buildingOfFloor(
  buildings: readonly AdminBuilding[],
  floorId: number,
): AdminBuilding | undefined {
  return buildings.find((building) => building.floors.some((floor) => floor.id === floorId));
}

/** „MCI I · Erdgeschoss“: Ort eines Stockwerks in einer Zeile. */
export function floorLocation(building: Pick<AdminBuilding, 'name'>, floor: AdminFloor): string {
  return `${building.name} · ${floorTitle(floor)}`;
}

/**
 * Auswahl der Stockwerke im Raumformular: je Gebäude eine Gruppe (`optgroup`), sortiert. In jeder
 * Option steht das Stockwerk vorn („Erdgeschoss · MCI I“): Das geschlossene Feld zeigt nur die
 * Option, und bei langen Gebäudenamen war das unterscheidende Stockwerk abgeschnitten.
 */
export function floorOptions(buildings: readonly AdminBuilding[]): {
  label: string;
  options: { value: string; label: string }[];
}[] {
  return [...buildings]
    .sort((a, b) => byName.compare(a.name, b.name))
    .filter((building) => building.floors.length > 0)
    .map((building) => ({
      label: `${building.name}${building.active ? '' : ' (Gebäude deaktiviert)'}`,
      options: [...building.floors]
        .sort((a, b) => a.level - b.level)
        .map((floor) => ({
          value: String(floor.id),
          label: `${floorTitle(floor)} · ${building.name}`,
        })),
    }));
}

/** IDs der Bedienelemente im Baum; dorthin geht der Fokus, wenn ein Sheet schließt. */
export const treeIds = {
  createBuilding: 'facility-create-building',
  buildingToggle: (id: number) => `building-${id}-toggle`,
  buildingEdit: (id: number) => `building-${id}-edit`,
  buildingContent: (id: number) => `building-${id}-content`,
  addFloor: (buildingId: number) => `building-${buildingId}-add-floor`,
  floorEdit: (id: number) => `floor-${id}-edit`,
  addRoom: (floorId: number) => `floor-${floorId}-add-room`,
  room: (id: number) => `room-${id}-edit`,
};
