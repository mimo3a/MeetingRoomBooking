import { afterEach, describe, expect, it, vi } from 'vitest';
import { fetchRooms, type Room } from '@/api/rooms';

function room(id: number): Room {
  return {
    id,
    name: `H${id}.01 Raum`,
    buildingId: 5,
    buildingName: 'MCI Hochhaus',
    floorId: Math.ceil(id / 8),
    floorLevel: Math.ceil(id / 8),
    floorName: `${Math.ceil(id / 8)}. Obergeschoss`,
    seats: 6,
    accessible: true,
    walkMinutes: 2,
    tags: [],
    openingHours: [],
    status: 'FREE',
  };
}

/** Raumsuche wie das Backend: `size` je Seite, stabile Reihenfolge, `totalPages`. */
function pagedSearch(total: number) {
  const all = Array.from({ length: total }, (_, index) => room(index + 1));
  return vi.fn(async (input: string) => {
    const query = new URL(input, 'http://localhost').searchParams;
    const page = Number(query.get('page') ?? 0);
    const size = Number(query.get('size') ?? 20);
    const body = {
      content: all.slice(page * size, page * size + size),
      page,
      size,
      totalElements: total,
      totalPages: Math.ceil(total / size),
    };
    return new Response(JSON.stringify(body), { status: 200 });
  });
}

describe('fetchRooms', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('lädt bei mehr als 100 Treffern alle Seiten, damit Zahlen und Gruppen stimmen', async () => {
    const fetchMock = pagedSearch(135);
    vi.stubGlobal('fetch', fetchMock);

    const result = await fetchRooms('size=100&page=0&building=5');

    expect(result.content).toHaveLength(135);
    expect(result.totalElements).toBe(135);
    expect(result.content.at(-1)?.id).toBe(135);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    // Die Filter gehen auch an die zweite Seite
    expect(String(fetchMock.mock.calls[1]?.[0])).toContain('building=5');
    expect(String(fetchMock.mock.calls[1]?.[0])).toContain('page=1');
  });

  it('fragt bei einer Seite nur einmal', async () => {
    const fetchMock = pagedSearch(15);
    vi.stubGlobal('fetch', fetchMock);

    const result = await fetchRooms('size=100&page=0');

    expect(result.content).toHaveLength(15);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
