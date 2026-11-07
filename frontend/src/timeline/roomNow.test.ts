import type { BookingStatus } from '@/api/timeline';
import { isClosedNow, roomNow, spontaneousEnd } from '@/timeline/roomNow';
import type { TimelineBookingInput, TimelineRowInput } from '@/timeline/slots';
import { viennaTime } from '@/lib/zone';

// Wiener Zeit; das Gerät der Tests läuft in Los Angeles bzw. Tokio (vite.config.ts).
// Beispieltag Mittwoch, 14. Oktober 2026.
const DAY = viennaTime(2026, 10, 14);

function at(hours: number, minutes = 0, seconds = 0, ms = 0): Date {
  return viennaTime(2026, 10, 14, hours, minutes, seconds, ms);
}

/** Ein Folgetag (`plus` Tage nach dem Beispieltag), geöffnet wie angegeben, mit Buchungen in Stunden. */
function laterDay(
  plus: number,
  opening: [number, number] | null = [7, 22],
  booked: [number, number][] = [],
): TimelineRowInput {
  const on = (hour: number) => viennaTime(2026, 10, 14 + plus, hour);
  return {
    id: `+${plus}`,
    name: `Tag +${plus}`,
    day: viennaTime(2026, 10, 14 + plus),
    opening: opening ? { open: on(opening[0]), close: on(opening[1]) } : null,
    bookings: booked.map(([from, to]) => ({
      start: on(from),
      end: on(to),
      status: 'RESERVED' as const,
      mine: false,
    })),
  };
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

  it('beginnt beim frühesten erlaubten Beginn, den die Seite nach der Netzwerk-Regel vorgibt', () => {
    // 10:42 plus 60 Minuten Vorlauf (außerhalb des Gebäudes): ab 11:45, bis zur Buchung um 13:00
    const remote = roomNow(today([booking([13, 0], [14, 0])]), at(10, 42), [], at(11, 45));
    expect(remote.spontaneous).toMatchObject({ start: at(11, 45), end: at(12, 45) });
    // Liegt der früheste Beginn in einer Buchung oder bleiben keine 30 Minuten, geht es nicht
    expect(
      roomNow(today([booking([11, 30], [12, 0])]), at(10, 42), [], at(11, 45)).spontaneous,
    ).toBeNull();
    expect(
      roomNow(today([booking([12, 0], [13, 0])]), at(10, 42), [], at(11, 45)).spontaneous,
    ).toBeNull();
    // Der Raum muss jetzt frei sein, sonst ist es keine Spontanbuchung
    expect(
      roomNow(today([booking([10, 0], [11, 0])]), at(10, 42), [], at(11, 0)).spontaneous,
    ).toBeNull();
  });

  it('rundet auf die nächste Viertelstunde auf, auch knapp danach', () => {
    expect(roomNow(today(), at(10, 45)).spontaneous?.start).toEqual(at(10, 45));
    expect(roomNow(today(), at(10, 45, 20)).spontaneous?.start).toEqual(at(11, 0));
    // Kurz vor Schluss reicht es nicht mehr
    expect(roomNow(today(), at(21, 40)).spontaneous).toBeNull();
    expect(roomNow(today(), at(21, 40)).freeUntil).toEqual(at(22, 0));
    expect(roomNow(today(), at(21, 40)).closes).toEqual(at(22, 0));
  });

  // Die Uhr der App tickt knapp nach dem Minutenwechsel; um 10:45:00,003 ist 10:45 im Raster schon
  // vorbei. „Jetzt buchen“ blieb dann eine Minute lang aus, obwohl der Raum bis 22:00 frei war.
  it('bietet „Jetzt buchen“ auch im Takt der Uhr zur vollen Viertelstunde an', () => {
    const state = roomNow(today(), at(10, 45, 0, 3));

    expect(state.freeUntil).toEqual(at(22, 0));
    expect(state.spontaneous).toMatchObject({ start: at(11, 0), end: at(12, 0) });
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

  it('sucht die nächste freie Zeit an den Folgetagen, wenn heute nichts mehr frei ist', () => {
    // Belegt bis Schluss; morgen bis 09:00 gebucht, danach frei
    const state = roomNow(today([booking([10, 0], [22, 0], 'CHECKED_IN')]), at(10, 42), [
      laterDay(1, [7, 22], [[7, 9]]),
    ]);

    expect(state.current).toMatchObject({ kind: 'occupied', end: at(22, 0) });
    expect(state.nextFree?.start).toEqual(viennaTime(2026, 10, 15, 9, 0));
    // Ohne Folgetage weiß die Seite nur, dass heute nichts mehr frei ist
    expect(
      roomNow(today([booking([10, 0], [22, 0], 'CHECKED_IN')]), at(10, 42)).nextFree,
    ).toBeNull();
  });

  it('nennt die nächste Öffnung: heute vor der Öffnung, sonst am nächsten offenen Tag', () => {
    expect(roomNow(today(), at(6, 30)).opensAt).toEqual(at(7, 0));
    // Mittwochabend, Donnerstag zu, Freitag ab 08:00
    const late = roomNow(today(), at(22, 15), [laterDay(1, null), laterDay(2, [8, 18])]);
    expect(late.opensAt).toEqual(viennaTime(2026, 10, 16, 8, 0));
    expect(late.nextFree?.start).toEqual(viennaTime(2026, 10, 16, 8, 0));
    // Heute ganz zu: die Folgetage zählen
    expect(roomNow(today([], null), at(10, 42), [laterDay(1)]).opensAt).toEqual(
      viennaTime(2026, 10, 15, 7, 0),
    );
    // Offen: keine Öffnung zu nennen
    expect(roomNow(today(), at(10, 42), [laterDay(1)]).opensAt).toBeNull();
  });

  it('nennt einen Raum nur geschlossen, wenn der Server ihn frei sieht und nichts läuft', () => {
    const open = roomNow(today(), at(10, 42));
    expect(isClosedNow('FREE', open)).toBe(false);
    expect(isClosedNow('FREE', null)).toBe(false);
    expect(isClosedNow('OCCUPIED', roomNow(today(), at(23, 0)))).toBe(false);
  });
});

describe('spontaneousEnd (Ende einer Spontanbuchung, für „Jetzt buchen“ und den Buchungsdialog)', () => {
  it('schlägt eine Stunde vor, höchstens bis zur nächsten Buchung, und nichts unter 30 Minuten', () => {
    expect(spontaneousEnd(at(10), at(13))).toEqual(at(11));
    expect(spontaneousEnd(at(10), at(10, 45))).toEqual(at(10, 45));
    expect(spontaneousEnd(at(10), at(10, 30))).toEqual(at(10, 30));
    expect(spontaneousEnd(at(10), at(10, 15))).toBeNull();
  });
});
