import type {
  AccessType,
  AdminBuilding,
  AdminFloor,
  AdminRoom,
  BuildingRequest,
  FloorRequest,
  OpeningHours,
  RoomRequest,
} from '@/api/admin';
import type { Tag } from '@/api/rooms';
import { json, type FakeApiOverrides } from '@/test/fakeApi';

type FakeHandler = NonNullable<FakeApiOverrides['other']>;

/** Kernset wie im Seed, dazu zwei eigene Tags (einer in Räumen, einer in keinem). */
export const adminTags: Tag[] = [
  { id: 1, name: 'Beamer', predefined: true },
  { id: 2, name: 'Videokonferenz', predefined: true },
  { id: 3, name: 'Whiteboard', predefined: true },
  { id: 4, name: 'Flipchart', predefined: false },
  { id: 5, name: 'Moderationskoffer', predefined: false },
];

const byId = (id: number) => adminTags.find((tag) => tag.id === id)!;

const weekdays = (open: string, close: string): OpeningHours[] =>
  (['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY'] as const).map((weekday) => ({
    weekday,
    open,
    close,
  }));

/**
 * Gebäude wie im Seed (Zeiten mit Sekunden, wie Jackson sie schreiben kann). MCI IV hat ein leeres
 * 1. Obergeschoss ohne Namen (löschbar); MCI V ist deaktiviert und hat noch keine Stockwerke.
 */
export const adminBuildings: AdminBuilding[] = [
  {
    id: 1,
    name: 'MCI I',
    address: 'Universitätsstraße 15, 6020 Innsbruck',
    active: true,
    floors: [
      { id: 100, buildingId: 1, level: 0, name: 'Erdgeschoss' },
      { id: 101, buildingId: 1, level: 1, name: '1. Obergeschoss' },
      { id: 102, buildingId: 1, level: 2, name: '2. Obergeschoss' },
    ],
    openingHours: [
      ...weekdays('07:00:00', '22:00:00'),
      { weekday: 'SATURDAY', open: '08:00:00', close: '18:00:00' },
    ],
  },
  {
    id: 4,
    name: 'MCI IV',
    address: 'Universitätsstraße 7, 6020 Innsbruck',
    active: true,
    floors: [
      { id: 400, buildingId: 4, level: 0, name: 'Erdgeschoss' },
      { id: 401, buildingId: 4, level: 1, name: null },
    ],
    openingHours: weekdays('07:00:00', '20:00:00'),
  },
  { id: 5, name: 'MCI V', address: null, active: false, floors: [], openingHours: [] },
];

/** Raum mit allen Feldern der Admin-Antwort; `patch` überschreibt einzelne. */
export function adminRoom(patch: Partial<AdminRoom> & Pick<AdminRoom, 'id' | 'name'>): AdminRoom {
  return {
    buildingId: 1,
    buildingName: 'MCI I',
    floorId: 101,
    floorLevel: 1,
    floorName: '1. Obergeschoss',
    seats: 8,
    doors: 1,
    displayType: 'SCREEN',
    hasVentilation: false,
    hasShading: false,
    orientation: null,
    accessible: true,
    walkMinutes: 4,
    accessType: 'DIGITAL',
    studentBookable: false,
    keyPickupInfo: null,
    active: true,
    tags: [],
    openingHours: [],
    ...patch,
  };
}

/**
 * Räume der Admin-Liste. I-0.15 ist deaktiviert und hat trotzdem einen Tag; IV-0.01 ist eine
 * Schlüsselbox mit Code und Hinweis; I-2.01 hat eigene Öffnungszeiten am Freitag.
 */
export const adminRooms: AdminRoom[] = [
  adminRoom({
    id: 11,
    name: 'I-1.04 Meeting',
    displayType: 'PROJECTOR',
    hasVentilation: true,
    orientation: 'E',
    tags: [byId(1), byId(2), byId(4)],
  }),
  adminRoom({
    id: 12,
    name: 'I-2.01 Konferenz',
    floorId: 102,
    floorLevel: 2,
    floorName: '2. Obergeschoss',
    seats: 20,
    doors: 2,
    walkMinutes: 6,
    tags: [byId(1), byId(2), byId(3), byId(4)],
    openingHours: [{ weekday: 'FRIDAY', open: '08:00:00', close: '12:00:00' }],
  }),
  adminRoom({
    id: 13,
    name: 'I-0.15 Projektraum',
    floorId: 100,
    floorLevel: 0,
    floorName: 'Erdgeschoss',
    seats: 10,
    active: false,
    studentBookable: true,
    tags: [byId(4)],
  }),
  adminRoom({
    id: 41,
    name: 'IV-0.01 Altbau Salon',
    buildingId: 4,
    buildingName: 'MCI IV',
    floorId: 400,
    floorLevel: 0,
    floorName: 'Erdgeschoss',
    seats: 10,
    accessible: false,
    walkMinutes: 9,
    accessType: 'KEYBOX',
    keyboxPin: '4711',
    keyPickupInfo: 'Schlüsselbox neben der Tür',
    tags: [byId(1)],
  }),
];

export interface FakeAdminApi {
  /** Aktueller Stand im Speicher; Tests können ihn lesen und vorab ändern. */
  tags: Tag[];
  buildings: AdminBuilding[];
  rooms: AdminRoom[];
  /** Räume mit laufenden oder künftigen Buchungen: Deaktivieren ergibt 409. */
  bookedRoomIds: Set<number>;
  /** Für `installFakeApi({ other: admin.handle })`. */
  handle: FakeHandler;
}

function problem(status: number, detail: string, errors?: Record<string, string>) {
  return json(status, { type: 'about:blank', status, detail, ...(errors ? { errors } : {}) });
}

function invalid(errors: Record<string, string>) {
  return problem(400, 'Die Eingaben sind ungültig.', errors);
}

const blankToNull = (value: string | null | undefined) => value?.trim() || null;

/** Ganze Zahl im Bereich, sonst die Meldung; fehlend ergibt `missing` (fehlt sie, gilt der Standard). */
function intError(
  value: unknown,
  min: number,
  max: number,
  messages: { missing?: string; low: string; high: string },
): string | undefined {
  if (value === null || value === undefined) return messages.missing;
  if (typeof value !== 'number' || !Number.isInteger(value)) return 'Keine ganze Zahl.';
  if (value < min) return messages.low;
  if (value > max) return messages.high;
  return undefined;
}

/** Wie `OpeningHoursRules.validate`: Ende nach Beginn, ein Eintrag pro Wochentag. */
function hoursError(hours: OpeningHours[] | undefined): string | undefined {
  const seen = new Set<string>();
  for (const entry of hours ?? []) {
    if (entry.close.slice(0, 5) <= entry.open.slice(0, 5)) {
      return `Ende muss nach dem Beginn liegen (${entry.weekday}).`;
    }
    if (seen.has(entry.weekday)) {
      return `Pro Wochentag ist nur ein Eintrag erlaubt (${entry.weekday}).`;
    }
    seen.add(entry.weekday);
  }
  return undefined;
}

function compact(errors: Record<string, string | undefined>): Record<string, string> {
  return Object.fromEntries(
    Object.entries(errors).filter((entry): entry is [string, string] => Boolean(entry[1])),
  );
}

/**
 * Admin-Routen für `installFakeApi`, mit eigenem Stand je Aufruf (jeder Test beginnt frisch).
 * Regeln wie im Backend:
 * - Tags (`TagService`, `TagRequest`): Name getrimmt, leer oder über 50 Zeichen 400 mit
 *   `errors.name`, vergebener Name (Groß-/Kleinschreibung egal) 409, vordefinierte löschen 409,
 *   unbekannte ID 404; Löschen entfernt den Tag aus allen Räumen (ON DELETE CASCADE).
 * - Gebäude (`BuildingService`): Name Pflicht, höchstens 100, Adresse höchstens 255, Name
 *   vergeben 409; Öffnungszeiten wie `OpeningHoursRules` (400 `openingHours`); DELETE deaktiviert,
 *   mit gebuchten Räumen 409.
 * - Stockwerke (`FloorService`): Ebene -10 bis 100, Ebene im Gebäude vergeben 409, Gebäude nicht
 *   änderbar (400 `buildingId`); DELETE löscht nur ohne Räume, auch deaktivierte (sonst 409).
 * - Räume (`RoomService`, `RoomRequest`): Grenzen wie die Bean Validation, Boxcode nur bei KEYBOX
 *   und genau 4 Ziffern, unbekannte Tags 400 `tagIds`, Name auf dem Stockwerk vergeben 409;
 *   DELETE deaktiviert, mit Buchungen (`bookedRoomIds`) 409. PUT ersetzt alles.
 * Bedient auch `GET /tags`, damit die Liste die Änderungen zeigt.
 */
export function createFakeAdminApi(): FakeAdminApi {
  const state: Omit<FakeAdminApi, 'handle'> = {
    tags: structuredClone(adminTags),
    buildings: structuredClone(adminBuildings),
    rooms: structuredClone(adminRooms),
    bookedRoomIds: new Set(),
  };
  let nextTagId = Math.max(...state.tags.map((tag) => tag.id)) + 1;
  let nextId = 1000;

  function invalidName(raw: unknown): Response | undefined {
    const name = typeof raw === 'string' ? raw : '';
    if (!name.trim()) return invalid({ name: 'Name fehlt.' });
    if (name.length > 50) return invalid({ name: 'Höchstens 50 Zeichen.' });
    return undefined;
  }

  function taken(name: string, exceptId?: number): boolean {
    return state.tags.some(
      (tag) => tag.id !== exceptId && tag.name.toLowerCase() === name.toLowerCase(),
    );
  }

  const floorById = (id: number) =>
    state.buildings.flatMap((building) => building.floors).find((floor) => floor.id === id);
  const buildingById = (id: number) => state.buildings.find((building) => building.id === id);

  /** Räume tragen Gebäude und Stockwerk mit; nach Änderungen dort nachziehen. */
  function syncRooms() {
    state.rooms = state.rooms.map((room) => {
      const floor = floorById(room.floorId);
      const building = floor && buildingById(floor.buildingId);
      return floor && building
        ? {
            ...room,
            buildingId: building.id,
            buildingName: building.name,
            floorLevel: floor.level,
            floorName: floor.name,
          }
        : room;
    });
  }

  function buildingResponse(building: AdminBuilding): AdminBuilding {
    return { ...building, floors: [...building.floors].sort((a, b) => a.level - b.level) };
  }

  function handleBuildings(method: string, id: number | undefined, body: unknown) {
    if (id === undefined) {
      if (method === 'GET') {
        return json(
          200,
          [...state.buildings].sort((a, b) => a.name.localeCompare(b.name)).map(buildingResponse),
        );
      }
      if (method !== 'POST') return undefined;
    }
    const existing = id === undefined ? undefined : buildingById(id);
    if (id !== undefined && !existing) return problem(404, `Gebäude ${id} existiert nicht.`);
    if (method === 'GET') return json(200, buildingResponse(existing!));
    if (method === 'DELETE') {
      const floorIds = existing!.floors.map((floor) => floor.id);
      const booked = state.rooms.some(
        (room) => floorIds.includes(room.floorId) && state.bookedRoomIds.has(room.id),
      );
      if (booked) {
        return problem(
          409,
          'Das Gebäude hat Räume mit aktiven Buchungen und kann nicht deaktiviert werden.',
        );
      }
      existing!.active = false;
      return new Response(null, { status: 204 });
    }

    const request = body as BuildingRequest;
    const name = typeof request.name === 'string' ? request.name.trim() : '';
    const errors = compact({
      name: !name ? 'Name fehlt.' : name.length > 100 ? 'Höchstens 100 Zeichen.' : undefined,
      address: (request.address?.length ?? 0) > 255 ? 'Höchstens 255 Zeichen.' : undefined,
    });
    if (Object.keys(errors).length > 0) return invalid(errors);
    const hours = hoursError(request.openingHours);
    if (hours) return invalid({ openingHours: hours });
    if (state.buildings.some((building) => building.name === name && building.id !== id)) {
      return problem(409, `Ein Gebäude mit dem Namen „${name}“ existiert bereits.`);
    }
    const fields = {
      name,
      address: blankToNull(request.address),
      active: request.active ?? true,
      openingHours: structuredClone(request.openingHours ?? []),
    };
    if (existing) {
      Object.assign(existing, fields);
      syncRooms();
      return json(200, buildingResponse(existing));
    }
    const created: AdminBuilding = { id: nextId++, floors: [], ...fields };
    state.buildings.push(created);
    return json(201, buildingResponse(created));
  }

  function handleFloors(method: string, id: number | undefined, body: unknown) {
    if (id === undefined && method !== 'POST') return undefined;
    const existing = id === undefined ? undefined : floorById(id);
    if (id !== undefined && !existing) return problem(404, `Stockwerk ${id} existiert nicht.`);
    if (method === 'GET') return json(200, existing);
    if (method === 'DELETE') {
      if (state.rooms.some((room) => room.floorId === id)) {
        return problem(409, 'Das Stockwerk hat Räume. Räume zuerst verschieben oder deaktivieren.');
      }
      for (const building of state.buildings) {
        building.floors = building.floors.filter((floor) => floor.id !== id);
      }
      return new Response(null, { status: 204 });
    }

    const request = body as FloorRequest;
    const errors = compact({
      buildingId: request.buildingId == null ? 'Gebäude fehlt.' : undefined,
      level: intError(request.level, -10, 100, {
        missing: 'Ebene fehlt.',
        low: 'Ebene zu niedrig.',
        high: 'Ebene zu hoch.',
      }),
      name: (request.name?.length ?? 0) > 100 ? 'Höchstens 100 Zeichen.' : undefined,
    });
    if (Object.keys(errors).length > 0) return invalid(errors);
    if (existing && existing.buildingId !== request.buildingId) {
      return invalid({ buildingId: 'Das Gebäude eines Stockwerks kann nicht geändert werden.' });
    }
    const building = buildingById(request.buildingId);
    if (!building) return invalid({ buildingId: 'Gebäude existiert nicht.' });
    if (building.floors.some((floor) => floor.level === request.level && floor.id !== id)) {
      return problem(409, `Das Gebäude hat bereits ein Stockwerk auf Ebene ${request.level}.`);
    }
    if (existing) {
      existing.level = request.level;
      existing.name = blankToNull(request.name);
      syncRooms();
      return json(200, existing);
    }
    const created: AdminFloor = {
      id: nextId++,
      buildingId: building.id,
      level: request.level,
      name: blankToNull(request.name),
    };
    building.floors.push(created);
    return json(201, created);
  }

  function handleRooms(method: string, id: number | undefined, body: unknown) {
    if (id === undefined) {
      if (method === 'GET') return json(200, state.rooms);
      if (method !== 'POST') return undefined;
    }
    const existing = id === undefined ? undefined : state.rooms.find((room) => room.id === id);
    if (id !== undefined && !existing) return problem(404, `Raum ${id} existiert nicht.`);
    if (method === 'GET') return json(200, existing);
    if (method === 'DELETE') {
      if (state.bookedRoomIds.has(id!)) {
        return problem(409, 'Der Raum hat aktive Buchungen und kann nicht gelöscht werden.');
      }
      existing!.active = false;
      return new Response(null, { status: 204 });
    }

    const request = body as RoomRequest;
    const name = typeof request.name === 'string' ? request.name.trim() : '';
    const accessTypes: AccessType[] = ['DIGITAL', 'KEYBOX', 'OPEN'];
    const errors = compact({
      floorId: request.floorId == null ? 'Stockwerk fehlt.' : undefined,
      name: !name ? 'Name fehlt.' : name.length > 100 ? 'Höchstens 100 Zeichen.' : undefined,
      seats: intError(request.seats, 1, 1000, {
        missing: 'Sitzplätze fehlen.',
        low: 'Mindestens 1 Sitzplatz.',
        high: 'Höchstens 1000 Sitzplätze.',
      }),
      doors: intError(request.doors, 1, 20, {
        low: 'Mindestens 1 Tür.',
        high: 'Höchstens 20 Türen.',
      }),
      walkMinutes: intError(request.walkMinutes, 0, 120, {
        low: 'Gehzeit darf nicht negativ sein.',
        high: 'Höchstens 120 Minuten.',
      }),
      accessType: accessTypes.includes(request.accessType) ? undefined : 'Zugangsart fehlt.',
      keyPickupInfo:
        (request.keyPickupInfo?.length ?? 0) > 2000 ? 'Höchstens 2000 Zeichen.' : undefined,
      keyboxPin:
        request.keyboxPin != null && !/^\d{4}$/.test(request.keyboxPin)
          ? 'Boxcode muss aus 4 Ziffern bestehen.'
          : undefined,
    });
    if (Object.keys(errors).length > 0) return invalid(errors);
    if (request.keyboxPin != null && request.accessType !== 'KEYBOX') {
      return invalid({ keyboxPin: 'Ein Boxcode ist nur bei Zugangsart KEYBOX erlaubt.' });
    }
    const hours = hoursError(request.openingHours);
    if (hours) return invalid({ openingHours: hours });
    const floor = floorById(request.floorId);
    if (!floor) return invalid({ floorId: 'Stockwerk existiert nicht.' });
    const building = buildingById(floor.buildingId)!;
    const tagIds = [...new Set(request.tagIds ?? [])];
    const missing = tagIds.filter((tagId) => !state.tags.some((tag) => tag.id === tagId));
    if (missing.length > 0) return invalid({ tagIds: `Tag existiert nicht: [${missing}]` });
    const nameTaken = state.rooms.some(
      (room) => room.floorId === floor.id && room.name === name && room.id !== id,
    );
    if (nameTaken)
      return problem(409, `Auf diesem Stockwerk gibt es bereits einen Raum „${name}“.`);

    const saved: AdminRoom = {
      id: existing?.id ?? nextId++,
      name,
      buildingId: building.id,
      buildingName: building.name,
      floorId: floor.id,
      floorLevel: floor.level,
      floorName: floor.name,
      seats: request.seats,
      doors: request.doors ?? 1,
      displayType: request.displayType ?? 'NONE',
      hasVentilation: request.hasVentilation,
      hasShading: request.hasShading,
      orientation: request.orientation ?? null,
      accessible: request.accessible,
      walkMinutes: request.walkMinutes ?? 0,
      accessType: request.accessType,
      studentBookable: request.studentBookable,
      keyPickupInfo: blankToNull(request.keyPickupInfo),
      ...(request.keyboxPin != null ? { keyboxPin: request.keyboxPin } : {}),
      active: request.active ?? true,
      tags: state.tags
        .filter((tag) => tagIds.includes(tag.id))
        .sort((a, b) => a.name.localeCompare(b.name)),
      openingHours: structuredClone(request.openingHours ?? []),
    };
    if (existing) {
      state.rooms = state.rooms.map((room) => (room.id === saved.id ? saved : room));
      return json(200, saved);
    }
    state.rooms.push(saved);
    return json(201, saved);
  }

  const handle: FakeHandler = ({ url, init }) => {
    const method = (init?.method ?? 'GET').toUpperCase();
    const path = url.pathname.replace(/^\/api\/v1/, '');
    const body = init?.body ? (JSON.parse(String(init.body)) as unknown) : undefined;

    if (path === '/tags' && method === 'GET') {
      return json(
        200,
        [...state.tags].sort((a, b) => a.name.localeCompare(b.name)),
      );
    }

    const facility = path.match(/^\/admin\/(buildings|floors|rooms)(?:\/(\d+))?$/);
    if (facility) {
      const id = facility[2] === undefined ? undefined : Number(facility[2]);
      if (facility[1] === 'buildings') return handleBuildings(method, id, body);
      if (facility[1] === 'floors') return handleFloors(method, id, body);
      return handleRooms(method, id, body);
    }

    if (path === '/admin/tags' && method === 'POST') {
      const { name } = body as { name?: unknown };
      const invalidTag = invalidName(name);
      if (invalidTag) return invalidTag;
      const trimmed = String(name).trim();
      if (taken(trimmed)) return problem(409, `Ein Tag „${trimmed}“ existiert bereits.`);
      const tag: Tag = { id: nextTagId++, name: trimmed, predefined: false };
      state.tags.push(tag);
      return json(201, tag);
    }

    const match = path.match(/^\/admin\/tags\/(\d+)$/);
    if (!match) return undefined;
    const id = Number(match[1]);
    const tag = state.tags.find((entry) => entry.id === id);
    if (!tag) return problem(404, `Tag ${id} existiert nicht.`);

    if (method === 'GET') return json(200, tag);
    if (method === 'PUT') {
      const { name } = body as { name?: unknown };
      const invalidTag = invalidName(name);
      if (invalidTag) return invalidTag;
      const trimmed = String(name).trim();
      if (taken(trimmed, id)) return problem(409, `Ein Tag „${trimmed}“ existiert bereits.`);
      tag.name = trimmed;
      for (const room of state.rooms) {
        room.tags = room.tags.map((entry) => (entry.id === id ? { ...tag } : entry));
      }
      return json(200, tag);
    }
    if (method === 'DELETE') {
      if (tag.predefined) {
        return problem(
          409,
          `Der Tag „${tag.name}“ gehört zum Kernset und kann nicht gelöscht werden.`,
        );
      }
      state.tags = state.tags.filter((entry) => entry.id !== id);
      for (const room of state.rooms) {
        room.tags = room.tags.filter((entry) => entry.id !== id);
      }
      return new Response(null, { status: 204 });
    }
    return undefined;
  };

  return {
    get tags() {
      return state.tags;
    },
    set tags(value) {
      state.tags = value;
    },
    get buildings() {
      return state.buildings;
    },
    set buildings(value) {
      state.buildings = value;
    },
    get rooms() {
      return state.rooms;
    },
    set rooms(value) {
      state.rooms = value;
    },
    get bookedRoomIds() {
      return state.bookedRoomIds;
    },
    set bookedRoomIds(value) {
      state.bookedRoomIds = value;
    },
    handle,
  };
}
