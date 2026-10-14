import type { BookingStatus } from '@/api/timeline';
import { isClosedNow, roomNow } from '@/timeline/roomNow';
import type { TimelineBookingInput, TimelineRowInput } from '@/timeline/slots';

// Die Tests laufen in Europe/Vienna (vite.config.ts). Beispieltag Mittwoch, 14. Oktober 2026.
const DAY = new Date(2026, 9, 14);

function at(hours: number, minutes = 0, seconds = 0): Date {
  return new Date(2026, 9, 14, hours, minutes, seconds);
}

function booking(
  from: [number, number],
  to: [number, number],
  status: BookingStatus = 'RESERVED',
  mine = false,
): TimelineBookingInput {
  return { start: at(...from), end: at(...to), status, mine };
}

function today(bookings: TimelineBookingInput[] = [], opening: [number, number] | null = [7, 22]) {
  const row: TimelineRowInput = {
    id: '2026-10-14',
    name: 'Mittwoch, 14. Oktober',
    day: DAY,
    opening: opening ? { open: at(opening[0]), close: at(opening[1]) } : null,
    bookings,
  };
  return row;
}

describe('roomNow', () => {
  it('schlägt ab der nächsten Viertelstunde eine Stunde vor und sagt, bis wann frei ist', () => {
    const state = roomNow(
      today([booking([8, 0], [9, 30], 'COMPLETED'), booking([13, 0], [14, 0])]),
      at(10, 42),
    );

    expect(state.open).toBe(true);
    expect(state.current).toBeNull();
    expect(state.freeUntil).toEqual(at(13, 0));
    expect(state.nextFree?.start).toEqual(at(10, 45));
    expect(state.spontaneous).toMatchObject({
      start: at(10, 45),
      end: at(11, 45),
      freeFrom: at(10, 45),
      freeUntil: at(13, 0),
    });
  });

  it('kürzt den Vorschlag bis zur nächsten Buchung, aber nicht unter 30 Minuten', () => {
    expect(roomNow(today([booking([11, 30], [12, 0])]), at(10, 42)).spontaneous).toMatchObject({
      start: at(10, 45),
      end: at(11, 30),
    });
    // 10:45 bis 11:00 sind nur 15 Minuten: frei, aber zu kurz für eine Spontanbuchung
    const short = roomNow(today([booking([11, 0], [12, 0])]), at(10, 42));
    expect(short.freeUntil).toEqual(at(11, 0));
    expect(short.spontaneous).toBeNull();
  });

  it('rundet auf die nächste Viertelstunde auf, auch knapp danach', () => {
    expect(roomNow(today(), at(10, 45)).spontaneous?.start).toEqual(at(10, 45));
    expect(roomNow(today(), at(10, 45, 20)).spontaneous?.start).toEqual(at(11, 0));
    // Kurz vor Schluss reicht es nicht mehr
    expect(roomNow(today(), at(21, 40)).spontaneous).toBeNull();
    expect(roomNow(today(), at(21, 40)).freeUntil).toEqual(at(22, 0));
  });

  it('bietet nichts an, wenn die nächste Viertelstunde schon gebucht ist', () => {
    const state = roomNow(today([booking([10, 45], [12, 0])]), at(10, 42));

    expect(state.current).toBeNull();
    expect(state.freeUntil).toEqual(at(10, 45));
    expect(state.nextFree?.start).toEqual(at(12, 0));
    expect(state.spontaneous).toBeNull();
  });

  it('nennt die laufende Buchung und die nächste freie Zeit danach', () => {
    const state = roomNow(
      today([booking([9, 0], [12, 0], 'CHECKED_IN'), booking([12, 0], [13, 0])]),
      at(10, 42),
    );

    expect(state.current).toMatchObject({ kind: 'occupied', end: at(12, 0) });
    expect(state.freeUntil).toBeNull();
    expect(state.nextFree?.start).toEqual(at(13, 0));
    expect(state.spontaneous).toBeNull();
  });

  it('erkennt die eigene laufende Buchung', () => {
    const state = roomNow(today([booking([10, 0], [11, 0], 'RESERVED', true)]), at(10, 42));

    expect(state.current).toMatchObject({ kind: 'mine', end: at(11, 0) });
  });

  it('zählt eine abgeschlossene Buchung ab jetzt als frei', () => {
    // Vorzeitig ausgecheckt: Die Buchung reichte bis 11:00, der Raum ist ab jetzt frei
    const state = roomNow(today([booking([10, 0], [11, 0], 'COMPLETED')]), at(10, 42));

    expect(state.current).toBeNull();
    expect(state.spontaneous?.start).toEqual(at(10, 45));
  });

  it('ist vor der Öffnung, nach Schluss und an geschlossenen Tagen zu', () => {
    for (const state of [
      roomNow(today(), at(6, 30)),
      roomNow(today(), at(22, 0)),
      roomNow(today([], null), at(10, 42)),
    ]) {
      expect(state.open).toBe(false);
      expect(state.freeUntil).toBeNull();
      expect(state.spontaneous).toBeNull();
      expect(isClosedNow('FREE', state)).toBe(true);
    }
    // Vor der Öffnung steht die erste freie Zeit des Tages bereit
    expect(roomNow(today(), at(6, 30)).nextFree?.start).toEqual(at(7, 0));
  });

  it('nennt einen Raum nur geschlossen, wenn der Server ihn frei sieht und nichts läuft', () => {
    const open = roomNow(today(), at(10, 42));
    expect(isClosedNow('FREE', open)).toBe(false);
    expect(isClosedNow('FREE', null)).toBe(false);
    expect(isClosedNow('OCCUPIED', roomNow(today(), at(23, 0)))).toBe(false);
  });
});
