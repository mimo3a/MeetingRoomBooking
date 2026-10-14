import {
  activeFilterCount,
  emptyFilters,
  isFiltering,
  oneHourLater,
  parseFilters,
  roomsListPath,
  timeWindow,
  toApiQuery,
  toSearchParams,
  type RoomFilters,
} from '@/rooms/roomFilters';

const full: RoomFilters = {
  buildingId: 2,
  date: '2026-10-14',
  from: '09:00',
  to: '10:30',
  minSeats: 8,
  tagIds: [1, 3],
  accessible: true,
};

describe('roomFilters', () => {
  it('schreibt Filter in die URL und liest sie unverändert zurück', () => {
    const params = toSearchParams(full);

    expect(params.toString()).toBe(
      'gebaeude=2&datum=2026-10-14&von=09%3A00&bis=10%3A30&plaetze=8&tags=1%2C3&barrierefrei=1',
    );
    expect(parseFilters(params)).toEqual(full);
  });

  it('lässt nicht gesetzte Filter aus der URL weg', () => {
    expect(toSearchParams(emptyFilters).toString()).toBe('');
    expect(parseFilters(new URLSearchParams())).toEqual(emptyFilters);
  });

  it('ignoriert ungültige Werte aus einem von Hand geänderten Link', () => {
    const params = new URLSearchParams(
      'gebaeude=abc&datum=morgen&von=25:00&bis=9&plaetze=-3&tags=2,x,2,0&barrierefrei=ja',
    );

    expect(parseFilters(params)).toEqual({ ...emptyFilters, tagIds: [2] });
  });

  it('baut die API-Parameter mit dem Zeitfenster als UTC-Zeitpunkte', () => {
    const query = new URLSearchParams(toApiQuery(full));

    expect(query.get('building')).toBe('2');
    expect(query.get('from')).toBe(new Date('2026-10-14T09:00:00').toISOString());
    expect(query.get('to')).toBe(new Date('2026-10-14T10:30:00').toISOString());
    expect(query.get('minSeats')).toBe('8');
    expect(query.get('tags')).toBe('1,3');
    expect(query.get('accessible')).toBe('true');
    expect(query.get('size')).toBe('100');
  });

  it('nimmt ohne Datum den heutigen Tag', () => {
    const now = new Date('2026-10-13T08:00:00');

    const window = timeWindow({ ...emptyFilters, from: '14:00', to: '15:00' }, now);

    expect(window).toEqual({
      kind: 'valid',
      from: new Date('2026-10-13T14:00:00'),
      to: new Date('2026-10-13T15:00:00'),
    });
  });

  it('sendet kein Zeitfenster, wenn es unvollständig ist oder das Ende vor dem Beginn liegt', () => {
    const incomplete = { ...emptyFilters, date: '2026-10-14', from: '09:00' };
    const invalid = { ...emptyFilters, date: '2026-10-14', from: '10:00', to: '09:00' };

    expect(timeWindow(incomplete).kind).toBe('incomplete');
    expect(timeWindow(invalid).kind).toBe('invalid');
    expect(toApiQuery(incomplete)).toBe('size=100');
    expect(toApiQuery(invalid)).toBe('size=100');
  });

  it('zählt das Zeitfenster als einen Filter und jeden Tag einzeln', () => {
    expect(activeFilterCount(emptyFilters)).toBe(0);
    expect(activeFilterCount(full)).toBe(6);
  });

  it('schlägt als Ende eine Stunde nach dem Beginn vor', () => {
    expect(oneHourLater('09:15')).toBe('10:15');
    expect(oneHourLater('23:30')).toBe('23:59');
  });

  it('erkennt, ob die API tatsächlich einen Filter bekommt', () => {
    expect(isFiltering(emptyFilters)).toBe(false);
    expect(isFiltering({ ...emptyFilters, date: '2026-10-14' })).toBe(false);
    expect(isFiltering({ ...emptyFilters, from: '09:00' })).toBe(false);
    expect(isFiltering({ ...emptyFilters, from: '10:00', to: '09:00' })).toBe(false);
    expect(isFiltering({ ...emptyFilters, from: '09:00', to: '10:00' })).toBe(true);
    expect(isFiltering({ ...emptyFilters, accessible: true })).toBe(true);
    expect(isFiltering(full)).toBe(true);
  });

  it('führt mit dem Router-State der Raumkarte zur gefilterten Liste zurück, sonst zur ganzen', () => {
    expect(roomsListPath({ roomsSearch: '?gebaeude=1&plaetze=8' })).toBe('/?gebaeude=1&plaetze=8');
    // Ohne Filter, ohne State (Link geteilt) oder mit fremdem State: die Liste ohne Filter
    expect(roomsListPath({ roomsSearch: '' })).toBe('/');
    expect(roomsListPath(null)).toBe('/');
    expect(roomsListPath({ roomsSearch: 'https://example.org' })).toBe('/');
    expect(roomsListPath({ roomsSearch: 42 })).toBe('/');
  });
});
