import type { AdminRoom } from '@/api/admin';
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

/** Räume der Admin-Liste; I-0.15 ist deaktiviert und hat trotzdem einen Tag. */
export const adminRooms: AdminRoom[] = [
  {
    id: 11,
    name: 'I-1.04 Meeting',
    buildingName: 'MCI I',
    floorName: '1. OG',
    active: true,
    tags: [byId(1), byId(2), byId(4)],
  },
  {
    id: 12,
    name: 'I-2.01 Konferenz',
    buildingName: 'MCI I',
    floorName: '2. OG',
    active: true,
    tags: [byId(1), byId(2), byId(3), byId(4)],
  },
  {
    id: 13,
    name: 'I-0.15 Projektraum',
    buildingName: 'MCI I',
    floorName: 'Erdgeschoss',
    active: false,
    tags: [byId(4)],
  },
  {
    id: 41,
    name: 'IV-0.01 Altbau Salon',
    buildingName: 'MCI IV',
    floorName: 'Erdgeschoss',
    active: true,
    tags: [byId(1)],
  },
];

export interface FakeAdminApi {
  /** Aktueller Stand im Speicher; Tests können ihn lesen und vorab ändern. */
  tags: Tag[];
  rooms: AdminRoom[];
  /** Für `installFakeApi({ other: admin.handle })`. */
  handle: FakeHandler;
}

function problem(status: number, detail: string, errors?: Record<string, string>) {
  return json(status, { type: 'about:blank', status, detail, ...(errors ? { errors } : {}) });
}

/**
 * Admin-Routen für `installFakeApi`, mit eigenem Stand je Aufruf (jeder Test beginnt frisch), damit
 * Anlegen, Umbenennen und Löschen hintereinander prüfbar sind. Regeln wie im Backend (`TagService`,
 * `TagRequest`): Name wird getrimmt, leer oder über 50 Zeichen ergibt 400 mit `errors.name`,
 * ein vergebener Name (Groß-/Kleinschreibung egal) 409, vordefinierte Tags löschen 409, unbekannte
 * ID 404. Löschen entfernt den Tag aus allen Räumen, auch deaktivierten (ON DELETE CASCADE).
 * Bedient auch `GET /tags`, damit die Liste die Änderungen zeigt.
 */
export function createFakeAdminApi(): FakeAdminApi {
  const state: Pick<FakeAdminApi, 'tags' | 'rooms'> = {
    tags: structuredClone(adminTags),
    rooms: structuredClone(adminRooms),
  };
  let nextId = Math.max(...state.tags.map((tag) => tag.id)) + 1;

  function invalidName(raw: unknown): Response | undefined {
    const name = typeof raw === 'string' ? raw : '';
    if (!name.trim()) return problem(400, 'Die Eingaben sind ungültig.', { name: 'Name fehlt.' });
    if (name.length > 50) {
      return problem(400, 'Die Eingaben sind ungültig.', { name: 'Höchstens 50 Zeichen.' });
    }
    return undefined;
  }

  function taken(name: string, exceptId?: number): boolean {
    return state.tags.some(
      (tag) => tag.id !== exceptId && tag.name.toLowerCase() === name.toLowerCase(),
    );
  }

  const handle: FakeHandler = ({ url, init }) => {
    const method = (init?.method ?? 'GET').toUpperCase();
    const path = url.pathname.replace(/^\/api\/v1/, '');

    if (path === '/tags' && method === 'GET') {
      return json(
        200,
        [...state.tags].sort((a, b) => a.name.localeCompare(b.name)),
      );
    }
    if (path === '/admin/rooms' && method === 'GET') return json(200, state.rooms);

    if (path === '/admin/tags' && method === 'POST') {
      const { name } = JSON.parse(String(init?.body)) as { name?: unknown };
      const invalid = invalidName(name);
      if (invalid) return invalid;
      const trimmed = String(name).trim();
      if (taken(trimmed)) return problem(409, `Ein Tag „${trimmed}“ existiert bereits.`);
      const tag: Tag = { id: nextId++, name: trimmed, predefined: false };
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
      const { name } = JSON.parse(String(init?.body)) as { name?: unknown };
      const invalid = invalidName(name);
      if (invalid) return invalid;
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
    get rooms() {
      return state.rooms;
    },
    set rooms(value) {
      state.rooms = value;
    },
    handle,
  };
}
