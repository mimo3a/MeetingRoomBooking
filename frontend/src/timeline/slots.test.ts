import type { BookingStatus, BuildingTimeline, RoomTimeline } from '@/api/timeline';
import { buildingRows, roomDayRows } from '@/timeline/fromApi';
import {
  addDays,
  atMinutes,
  isoDate,
  minutesInDay,
  parseIsoDate,
  startOfWeek,
  viennaTime,
  wallClock,
} from '@/lib/zone';
import { slotLabel, splitRoomName } from '@/timeline/labels';
import {
  buildRow,
  buildTimeline,
  fractionOf,
  gridBounds,
  hourColumns,
  listEntries,
  selectionAt,
  selectionForGap,
  type TimelineBookingInput,
  type TimelineRowInput,
} from '@/timeline/slots';

// Gerechnet wird in Wiener Zeit, egal in welcher Zone die Tests laufen (vite.config.ts: mehrere).
// Beispieltag Mittwoch, 14. Oktober 2026, 10:42.
const DAY = viennaTime(2026, 10, 14);

function at(hours: number, minutes = 0, day = DAY): Date {
  return atMinutes(day, hours * 60 + minutes);
}

const NOW = at(10, 42);

function booking(
  from: [number, number],
  to: [number, number],
  status: BookingStatus = 'RESERVED',
  mine = false,
  day = DAY,
): TimelineBookingInput {
  return { start: at(from[0], from[1], day), end: at(to[0], to[1], day), status, mine };
}

function row(overrides: Partial<TimelineRowInput> = {}): TimelineRowInput {
  const day = overrides.day ?? DAY;
  return {
    id: 'raum',
    name: 'I-1.04 Meeting',
    day,
    opening: { open: at(7, 0, day), close: at(22, 0, day) },
    bookings: [],
    ...overrides,
  };
}

/** Eine Zeile im Raster ihrer eigenen Öffnungszeit. */
function model(input: TimelineRowInput, now = NOW) {
  const timeline = buildTimeline([input], now);
  if (!timeline) throw new Error('Raster erwartet');
  return timeline.rows[0]!;
}

function slotAt(rowModel: ReturnType<typeof model>, hours: number, minutes = 0) {
  return rowModel.slots.find((slot) => slot.from === hours * 60 + minutes)!;
}

describe('Tage und Uhrzeiten', () => {
  it('rechnet Minuten nach der Wanduhr, auch am Tag der Zeitumstellung', () => {
    // 25.10.2026: um 03:00 wird auf 02:00 zurückgestellt, der Tag hat 25 Stunden
    const autumn = viennaTime(2026, 10, 25);
    expect(minutesInDay(at(7, 0, autumn), autumn)).toBe(420);
    expect(minutesInDay(addDays(autumn, 1), autumn)).toBe(1440);
    expect(atMinutes(autumn, 420).toISOString()).toBe('2026-10-25T06:00:00.000Z');
    expect(atMinutes(addDays(autumn, -1), 420).toISOString()).toBe('2026-10-24T05:00:00.000Z');

    // 29.03.2026: um 02:00 wird auf 03:00 vorgestellt, der Tag hat 23 Stunden
    const spring = viennaTime(2026, 3, 29);
    expect(atMinutes(spring, 420).toISOString()).toBe('2026-03-29T05:00:00.000Z');
    expect(minutesInDay(at(22, 0, spring), spring)).toBe(1320);
  });

  it('zählt Zeitpunkte am Vortag negativ und am Folgetag ab 1440', () => {
    expect(minutesInDay(at(23, 0, addDays(DAY, -1)), DAY)).toBe(-60);
    expect(minutesInDay(at(1, 30, addDays(DAY, 1)), DAY)).toBe(1530);
  });

  it('beginnt die Woche am Montag und zählt Tage über die Umstellung hinweg', () => {
    const sunday = viennaTime(2026, 10, 25, 15, 30);
    const monday = startOfWeek(sunday);
    expect(isoDate(monday)).toBe('2026-10-19');
    expect(wallClock(monday).hour).toBe(0);
    expect(isoDate(startOfWeek(monday))).toBe('2026-10-19');

    const nextMonday = addDays(sunday, 1);
    expect(isoDate(nextMonday)).toBe('2026-10-26');
    expect(wallClock(nextMonday).hour).toBe(0);
  });

  it('liest Kalendertage als Mitternacht in Wien', () => {
    const day = parseIsoDate('2026-10-14');
    expect(day.toISOString()).toBe('2026-10-13T22:00:00.000Z');
    expect(wallClock(day)).toMatchObject({ day: 14, hour: 0, minute: 0 });
    expect(isoDate(day)).toBe('2026-10-14');
  });
});

describe('Raster', () => {
  it('teilt die Öffnungszeit in Viertelstunden', () => {
    const timeline = buildTimeline([row()], NOW)!;

    expect(timeline.from).toBe(420);
    expect(timeline.to).toBe(1320);
    expect(timeline.hours).toEqual([7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22]);
    const slots = timeline.rows[0]!.slots;
    expect(slots).toHaveLength(60);
    expect(slotLabel(slots[0]!)).toBe('07:00 bis 07:15, vorbei');
    expect(slotLabel(slots.at(-1)!)).toBe('21:45 bis 22:00, frei');
  });

  it('legt alle Öffnungszeiten zu einem Raster zusammen, auf Viertelstunden gerundet', () => {
    const saturday = row({ id: 'sa', opening: { open: at(8, 10), close: at(18, 0) } });
    const weekday = row({ id: 'mo', opening: { open: at(7, 0), close: at(21, 50) } });

    expect(gridBounds([saturday, weekday])).toEqual({ from: 420, to: 1320 });
    const timeline = buildTimeline([saturday, weekday], at(6, 0))!;
    const first = timeline.rows[0]!;
    // 08:00 bis 08:15 ist nur zum Teil offen und damit nicht buchbar
    expect(slotAt(first, 8, 0).state).toBe('closed');
    expect(slotAt(first, 8, 15).state).toBe('free');
    expect(slotAt(first, 18, 0).state).toBe('closed');
    expect(slotAt(timeline.rows[1]!, 21, 45).state).toBe('closed');
  });

  it('fasst die Viertelstunden je Stunde zu Spaltenköpfen zusammen, auch angebrochene', () => {
    expect(hourColumns({ from: 450, to: 600 })).toEqual([
      { hour: 7, first: 0, span: 2 },
      { hour: 8, first: 2, span: 4 },
      { hour: 9, first: 6, span: 4 },
    ]);
    expect(hourColumns({ from: 420, to: 1320 })).toHaveLength(15);
  });

  it('liefert kein Raster, wenn nirgends geöffnet ist', () => {
    expect(buildTimeline([row({ opening: null })], NOW)).toBeNull();
    expect(gridBounds([])).toBeNull();
  });

  it('schließt eine Zeile ohne Öffnungszeit ganz', () => {
    const timeline = buildTimeline(
      [row(), row({ id: 'zu', opening: null, bookings: [booking([9, 0], [10, 0])] })],
      NOW,
    )!;
    const closed = timeline.rows[1]!;

    expect(closed.open).toBeNull();
    expect(closed.slots.every((slot) => slot.state === 'closed')).toBe(true);
    expect(closed.blocks).toEqual([]);
    expect(closed.gaps).toEqual([]);
  });

  it('rechnet am Tag der Zeitumstellung mit 60 Viertelstunden von 07:00 bis 22:00', () => {
    const autumn = viennaTime(2026, 10, 25);
    const timeline = buildTimeline(
      [
        row({
          day: autumn,
          opening: {
            open: new Date('2026-10-25T06:00:00Z'),
            close: new Date('2026-10-25T21:00:00Z'),
          },
        }),
      ],
      at(6, 0, autumn),
    )!;

    const slots = timeline.rows[0]!.slots;
    expect(slots).toHaveLength(60);
    expect(slots[0]!.start.toISOString()).toBe('2026-10-25T06:00:00.000Z');
    expect(slots.at(-1)!.end.toISOString()).toBe('2026-10-25T21:00:00.000Z');
    expect(slotLabel(slots[0]!)).toBe('07:00 bis 07:15, frei');
  });
});

describe('Blöcke', () => {
  it('ordnet Status und eigene Buchung den Arten zu', () => {
    const rowModel = model(
      row({
        bookings: [
          booking([8, 0], [9, 30], 'COMPLETED'),
          booking([10, 0], [11, 30], 'CHECKED_IN'),
          booking([13, 0], [14, 0], 'RESERVED', true),
          booking([15, 0], [17, 0], 'RESERVED'),
        ],
      }),
    );

    expect(rowModel.blocks.map((block) => [block.kind, block.from, block.to])).toEqual([
      ['past', 480, 570],
      ['occupied', 600, 690],
      ['mine', 780, 840],
      ['reserved', 900, 1020],
    ]);
  });

  it('zeigt eine eigene Buchung, die schon vorbei ist, als vorbei', () => {
    const rowModel = model(row({ bookings: [booking([8, 0], [9, 0], 'COMPLETED', true)] }));
    expect(rowModel.blocks[0]!.kind).toBe('past');
  });

  it('fasst aneinanderstoßende Buchungen derselben Art zusammen', () => {
    const rowModel = model(
      row({
        bookings: [
          booking([16, 0], [17, 0]),
          booking([15, 0], [16, 0]),
          booking([17, 0], [18, 0], 'RESERVED', true),
        ],
      }),
    );

    expect(rowModel.blocks.map((block) => [block.kind, block.from, block.to])).toEqual([
      ['reserved', 900, 1020],
      ['mine', 1020, 1080],
    ]);
    expect(rowModel.blocks[0]!.end).toEqual(at(17, 0));
  });

  it('kürzt eine abgeschlossene Buchung auf jetzt und gibt die Zeit danach frei', () => {
    // Um 10:42 schon ausgecheckt, gebucht war bis 12:00
    const rowModel = model(row({ bookings: [booking([10, 0], [12, 0], 'COMPLETED')] }));

    expect(rowModel.blocks).toHaveLength(1);
    expect(rowModel.blocks[0]!.kind).toBe('past');
    expect(rowModel.blocks[0]!.to).toBe(642);
    expect(slotAt(rowModel, 10, 45).state).toBe('free');
    expect(rowModel.gaps[0]!.from).toBe(645);
  });

  it('lässt bei Überschneidung den wichtigeren Block stehen', () => {
    // Früher ausgecheckt, danach hat jemand neu reserviert
    const rowModel = model(
      row({ bookings: [booking([9, 0], [11, 0], 'COMPLETED'), booking([10, 30], [11, 30])] }),
    );

    expect(rowModel.blocks.map((block) => [block.kind, block.from, block.to])).toEqual([
      ['past', 540, 630],
      ['reserved', 630, 690],
    ]);
  });

  it('zeigt eine umschließende Buchung vor und nach der wichtigeren weiter', () => {
    // Die Datenbank verhindert das für aktive Buchungen; die Rechnung verliert trotzdem nichts
    const rowModel = model(
      row({
        bookings: [
          booking([9, 0], [12, 0], 'CHECKED_IN'),
          booking([10, 0], [11, 0], 'RESERVED', true),
        ],
      }),
    );

    expect(rowModel.blocks.map((block) => [block.kind, block.from, block.to])).toEqual([
      ['occupied', 540, 600],
      ['mine', 600, 660],
      ['occupied', 660, 720],
    ]);
    expect(rowModel.blocks[2]!.start).toEqual(at(11, 0));
    expect(rowModel.blocks[2]!.end).toEqual(at(12, 0));
    expect(slotAt(rowModel, 11, 30).state).toBe('occupied');
    expect(rowModel.gaps[0]!.from).toBe(720);
  });

  it('zeigt Buchungen über Mitternacht an beiden Tagen, beschnitten auf die Öffnungszeit', () => {
    const nextDay = addDays(DAY, 1);
    const overnight: TimelineBookingInput = {
      start: at(21, 0),
      end: at(8, 30, nextDay),
      status: 'RESERVED',
      mine: false,
    };
    const today = model(row({ bookings: [overnight] }), at(6, 0));
    const tomorrow = model(row({ day: nextDay, bookings: [overnight] }), at(6, 0));

    expect(today.blocks.map((block) => [block.from, block.to])).toEqual([[1260, 1320]]);
    expect(today.blocks[0]!.end).toEqual(at(22, 0));
    expect(tomorrow.blocks.map((block) => [block.from, block.to])).toEqual([[420, 510]]);
    expect(tomorrow.blocks[0]!.start).toEqual(at(7, 0, nextDay));
    expect(slotAt(tomorrow, 8, 15).state).toBe('reserved');
    expect(slotAt(tomorrow, 8, 30).state).toBe('free');
  });

  it('zeigt Buchungen ganz außerhalb der Öffnungszeit nicht', () => {
    const rowModel = model(row({ bookings: [booking([22, 0], [23, 0]), booking([5, 0], [7, 0])] }));
    expect(rowModel.blocks).toEqual([]);
  });

  it('schneidet Blöcke auf die Öffnungszeit zu', () => {
    const rowModel = model(
      row({
        bookings: [booking([6, 0], [8, 0]), booking([21, 0], [23, 0]), booking([5, 0], [6, 30])],
      }),
      at(5, 0),
    );

    expect(rowModel.blocks.map((block) => [block.from, block.to])).toEqual([
      [420, 480],
      [1260, 1320],
    ]);
    expect(rowModel.blocks[0]!.start).toEqual(at(7, 0));
  });

  it('übergeht stornierte und freigegebene Buchungen', () => {
    const rowModel = model(
      row({
        bookings: [booking([12, 0], [13, 0], 'CANCELLED'), booking([14, 0], [15, 0], 'RELEASED')],
      }),
    );
    expect(rowModel.blocks).toEqual([]);
    expect(slotAt(rowModel, 12, 0).state).toBe('free');
  });
});

describe('Viertelstunden und freie Lücken', () => {
  it('sperrt jede Viertelstunde, die eine Buchung auch nur berührt', () => {
    const rowModel = model(row({ bookings: [booking([9, 10], [9, 50])] }), at(6, 0));

    expect(slotAt(rowModel, 8, 45).state).toBe('free');
    for (const minutes of [0, 15, 30, 45]) {
      expect(slotAt(rowModel, 9, minutes).state).toBe('reserved');
    }
    expect(slotAt(rowModel, 10, 0).state).toBe('free');
    expect(rowModel.gaps.map((gap) => [gap.from, gap.to])).toEqual([
      [420, 540],
      [600, 1320],
    ]);
  });

  it('zählt Viertelstunden, die vor jetzt beginnen, als vorbei', () => {
    const rowModel = model(row());

    expect(slotAt(rowModel, 10, 30).state).toBe('elapsed');
    expect(slotAt(rowModel, 10, 45).state).toBe('free');
    expect(rowModel.gaps[0]!.start).toEqual(at(10, 45));
  });

  it('findet die freien Lücken zwischen den Buchungen', () => {
    const rowModel = model(
      row({ bookings: [booking([13, 0], [14, 0], 'RESERVED', true), booking([15, 0], [17, 0])] }),
    );

    expect(rowModel.gaps.map((gap) => [gap.from, gap.to])).toEqual([
      [645, 780],
      [840, 900],
      [1020, 1320],
    ]);
  });

  it('nennt bei belegten Viertelstunden die ganze Buchung', () => {
    const rowModel = model(row({ bookings: [booking([10, 0], [11, 30], 'CHECKED_IN')] }));

    expect(slotLabel(slotAt(rowModel, 11, 0))).toBe('11:00 bis 11:15, belegt von 10:00 bis 11:30');
    expect(slotLabel(slotAt(rowModel, 9, 0))).toBe('09:00 bis 09:15, vorbei');
  });
});

describe('Jetzt-Linie', () => {
  it('steht nur in der Zeile von heute, an der Stelle der aktuellen Zeit', () => {
    const monday = viennaTime(2026, 10, 12);
    const rows = Array.from({ length: 7 }, (_, offset) => {
      const day = addDays(monday, offset);
      return row({ id: isoDate(day), day });
    });
    const timeline = buildTimeline(rows, NOW)!;

    expect(timeline.rows.map((rowModel) => rowModel.now)).toEqual([
      null,
      null,
      642,
      null,
      null,
      null,
      null,
    ]);
    expect(timeline.rows[2]!.isToday).toBe(true);
    expect(fractionOf(642, timeline)).toBeCloseTo(0.24667, 4);
    // Montag und Dienstag sind vorbei: kein freier Platz mehr, und die Zeile weiß es
    expect(timeline.rows.map((rowModel) => rowModel.isPast)).toEqual([
      true,
      true,
      false,
      false,
      false,
      false,
      false,
    ]);
    expect(timeline.rows[0]!.gaps).toEqual([]);
  });

  it('fehlt, wenn jetzt außerhalb des Rasters liegt', () => {
    const rowModel = model(row(), at(23, 0));
    expect(rowModel.isToday).toBe(true);
    expect(rowModel.now).toBeNull();
  });
});

describe('Auswahl', () => {
  const busy = row({ bookings: [booking([13, 0], [14, 0], 'CHECKED_IN')] });

  it('füllt eine Stunde ab der gewählten Viertelstunde vor', () => {
    const rowModel = model(busy);
    const selection = selectionAt(rowModel, slotAt(rowModel, 11, 30).index);

    expect(selection).toEqual({
      rowId: 'raum',
      start: at(11, 30),
      end: at(12, 30),
      freeFrom: at(10, 45),
      freeUntil: at(13, 0),
    });
  });

  it('kürzt die Vorauswahl auf das Ende der freien Lücke', () => {
    const rowModel = model(busy);
    expect(selectionAt(rowModel, slotAt(rowModel, 12, 30).index)?.end).toEqual(at(13, 0));
  });

  it('wählt nichts, was nicht frei ist', () => {
    const rowModel = model(busy);
    expect(selectionAt(rowModel, slotAt(rowModel, 13, 15).index)).toBeNull();
    expect(selectionAt(rowModel, slotAt(rowModel, 9, 0).index)).toBeNull();
    expect(selectionAt(rowModel, 999)).toBeNull();
  });

  it('wählt in der Liste eine ganze Lücke ab ihrem Beginn', () => {
    const rowModel = model(busy);
    const selection = selectionForGap(rowModel, rowModel.gaps[1]!);
    expect([selection.start, selection.end, selection.freeUntil]).toEqual([
      at(14, 0),
      at(15, 0),
      at(22, 0),
    ]);
  });
});

describe('Liste', () => {
  it('stellt Blöcke und freie Lücken in zeitlicher Reihenfolge auf', () => {
    const rowModel = model(
      row({
        bookings: [booking([8, 0], [9, 0], 'COMPLETED'), booking([12, 0], [13, 0], 'CHECKED_IN')],
      }),
    );

    expect(listEntries(rowModel).map((entry) => [entry.kind, entry.from])).toEqual([
      ['past', 480],
      ['free', 645],
      ['occupied', 720],
      ['free', 780],
    ]);
  });
});

// Netzwerk-Regel (INT-29): freie Zeit vor dem frühesten Beginn ist „erst ab … buchbar“
describe('Mindestvorlauf', () => {
  it('sperrt freie Viertelstunden vor dem frühesten Beginn, ohne Buchungen zu überdecken', () => {
    // 10:42, nicht im MCI-Netz: buchbar ab 11:45 (jetzt plus 60 Minuten und eine Minute Luft)
    const timeline = buildTimeline(
      [row({ bookings: [booking([11, 0], [11, 30], 'CHECKED_IN')] })],
      NOW,
      () => at(11, 45),
    )!;
    const rowModel = timeline.rows[0]!;

    expect(slotAt(rowModel, 10, 30).state).toBe('elapsed');
    expect(slotAt(rowModel, 10, 45).state).toBe('tooSoon');
    expect(slotAt(rowModel, 11, 0).state).toBe('occupied');
    expect(slotAt(rowModel, 11, 30).state).toBe('tooSoon');
    expect(slotAt(rowModel, 11, 45).state).toBe('free');
    expect(rowModel.bookableFrom).toEqual(at(11, 45));
    expect(rowModel.soon.map((run) => [run.from, run.to])).toEqual([
      [645, 660],
      [690, 705],
    ]);
    expect(rowModel.gaps[0]!.start).toEqual(at(11, 45));
    // Name und Auswahl: frei, aber nicht wählbar
    expect(slotLabel(slotAt(rowModel, 10, 45))).toBe(
      '10:45 bis 11:00, frei, erst ab 11:45 buchbar',
    );
    expect(selectionAt(rowModel, slotAt(rowModel, 10, 45).index)).toBeNull();
    expect(selectionAt(rowModel, slotAt(rowModel, 11, 45).index)?.start).toEqual(at(11, 45));
  });

  it('nennt gesperrte Zeit in der Liste als eigene Zeile vor den freien Lücken', () => {
    const rowModel = buildTimeline([row()], NOW, () => at(11, 45))!.rows[0]!;

    expect(listEntries(rowModel).map((entry) => [entry.kind, entry.from])).toEqual([
      ['tooSoon', 645],
      ['free', 705],
    ]);
    const soon = listEntries(rowModel)[0]!;
    expect(soon.kind === 'tooSoon' && soon.bookableFrom).toEqual(at(11, 45));
  });

  it('gilt nur heute: an späteren Tagen und ohne Angabe ist alles ab jetzt buchbar', () => {
    const tomorrow = addDays(DAY, 1);
    const timeline = buildTimeline([row(), row({ id: 'morgen', day: tomorrow })], NOW, () =>
      at(11, 45),
    )!;
    expect(timeline.rows[1]!.soon).toEqual([]);
    expect(slotAt(timeline.rows[1]!, 7, 0).state).toBe('free');
    // Ohne Vorlauf (Standard) wie bisher
    expect(model(row()).soon).toEqual([]);
    expect(slotAt(model(row()), 10, 45).state).toBe('free');
  });

  it('am Rand der Öffnungszeit: ab der Öffnung frei, nach dem Schluss nichts mehr buchbar', () => {
    // 06:10 mit Gehzeit: frühester Beginn 06:30, vor der Öffnung um 07:00: alles frei
    const early = buildTimeline([row()], at(6, 10), () => at(6, 30))!.rows[0]!;
    expect(early.soon).toEqual([]);
    expect(slotAt(early, 7, 0).state).toBe('free');
    // Genau zur Öffnung: 07:00 ist buchbar
    const atOpening = buildTimeline([row()], at(6, 10), () => at(7, 0))!.rows[0]!;
    expect(slotAt(atOpening, 7, 0).state).toBe('free');
    // 21:00 nicht im MCI-Netz: frühester Beginn 22:15, nach dem Schluss um 22:00. Kein „erst ab
    // 22:15“: an diesem Tag geht nichts mehr (die Zeile kennt den Beginn trotzdem)
    const late = buildTimeline([row()], at(21, 0), () => at(22, 15))!.rows[0]!;
    expect(late.gaps).toEqual([]);
    expect(late.soon.map((run) => [run.start, run.end])).toEqual([[at(21, 0), at(22, 0)]]);
    expect(late.bookableFrom).toEqual(at(22, 15));
    expect(slotAt(late, 21, 45).bookableFrom).toBeUndefined();
    expect(slotLabel(slotAt(late, 21, 45))).toBe(
      '21:45 bis 22:00, frei, an diesem Tag nicht mehr buchbar',
    );
    expect(listEntries(late)).toContainEqual(
      expect.objectContaining({ kind: 'tooSoon', start: at(21, 0), bookableFrom: undefined }),
    );
  });

  it('sagt auch dann „nicht mehr buchbar“, wenn nach dem Vorlauf alles belegt ist', () => {
    // 20:30, frühester Beginn 21:45; von 21:30 bis zum Schluss ist der Raum reserviert
    const busy = row({ bookings: [booking([21, 30], [22, 0], 'RESERVED')] });
    const rowModel = buildTimeline([busy], at(20, 30), () => at(21, 45))!.rows[0]!;
    expect(rowModel.gaps).toEqual([]);
    expect(slotLabel(slotAt(rowModel, 20, 45))).toBe(
      '20:45 bis 21:00, frei, an diesem Tag nicht mehr buchbar',
    );
    // Kommt danach noch freie Zeit, nennt sie den Beginn wie bisher
    const open = buildTimeline([row()], at(20, 30), () => at(21, 45))!.rows[0]!;
    expect(slotLabel(slotAt(open, 20, 45))).toBe('20:45 bis 21:00, frei, erst ab 21:45 buchbar');
  });

  it.each([
    // 25. Oktober 2026: seit 03:00 wieder Winterzeit (UTC+1)
    ['Winterzeit', viennaTime(2026, 10, 25), '2026-10-25T08:50:00Z', '2026-10-25T10:00:00Z'],
    // 28. März 2027: seit 02:00 Sommerzeit (UTC+2)
    ['Sommerzeit', viennaTime(2027, 3, 28), '2027-03-28T07:50:00Z', '2027-03-28T09:00:00Z'],
  ])(
    'rechnet am Tag der Umstellung auf %s mit Zeitpunkten (09:50, buchbar ab 11:00)',
    (_name, day, now, from) => {
      const rowModel = buildTimeline([row({ day })], new Date(now), () => new Date(from))!.rows[0]!;
      expect(slotAt(rowModel, 9, 45).state).toBe('elapsed');
      expect(slotAt(rowModel, 10, 45).state).toBe('tooSoon');
      expect(slotAt(rowModel, 11, 0).state).toBe('free');
      expect(rowModel.soon.map((run) => [run.from, run.to])).toEqual([[600, 660]]);
      expect(slotLabel(slotAt(rowModel, 10, 45))).toBe(
        '10:45 bis 11:00, frei, erst ab 11:00 buchbar',
      );
    },
  );
});

describe('Antworten der API', () => {
  it('macht aus der Gebäude-Timeline eine Zeile je Raum mit der Öffnungszeit des Tages', () => {
    const response: BuildingTimeline = {
      buildingId: 1,
      buildingName: 'MCI I',
      from: '2026-10-13T22:00:00Z',
      to: '2026-10-14T22:00:00Z',
      rooms: [
        {
          roomId: 11,
          roomName: 'I-1.04 Meeting',
          from: '2026-10-13T22:00:00Z',
          to: '2026-10-14T22:00:00Z',
          openingHours: [
            { date: '2026-10-14', open: '2026-10-14T05:00:00Z', close: '2026-10-14T20:00:00Z' },
          ],
          bookings: [
            {
              id: null,
              start: '2026-10-14T08:00:00Z',
              end: '2026-10-14T09:30:00Z',
              status: 'CHECKED_IN',
              mine: false,
            },
          ],
        },
      ],
    };

    const [first] = buildingRows(response, '2026-10-14');
    expect(first).toEqual({
      id: '11',
      name: 'I-1.04 Meeting',
      day: DAY,
      opening: { open: at(7, 0), close: at(22, 0) },
      bookings: [{ start: at(10, 0), end: at(11, 30), status: 'CHECKED_IN', mine: false }],
    });
  });

  it('verteilt die Wochen-Timeline auf sieben Tage, ohne Öffnungszeit geschlossen', () => {
    const response: RoomTimeline = {
      roomId: 11,
      roomName: 'I-1.04 Meeting',
      from: '2026-10-18T22:00:00Z',
      to: '2026-10-25T23:00:00Z',
      openingHours: [
        { date: '2026-10-19', open: '2026-10-19T05:00:00Z', close: '2026-10-19T20:00:00Z' },
        { date: '2026-10-24', open: '2026-10-24T06:00:00Z', close: '2026-10-24T16:00:00Z' },
      ],
      bookings: [
        {
          id: 7,
          start: '2026-10-19T07:00:00Z',
          end: '2026-10-19T08:00:00Z',
          status: 'RESERVED',
          mine: true,
        },
      ],
    };

    const rows = roomDayRows(response, '2026-10-19', 7);
    expect(rows.map((day) => day.id)).toEqual([
      '2026-10-19',
      '2026-10-20',
      '2026-10-21',
      '2026-10-22',
      '2026-10-23',
      '2026-10-24',
      '2026-10-25',
    ]);
    expect(rows[0]!.name).toBe('Montag, 19. Oktober');
    expect(rows[0]!.bookings).toHaveLength(1);
    expect(rows[1]!.bookings).toHaveLength(0);
    expect(rows[1]!.opening).toBeNull();
    // Samstag 08:00 bis 18:00 Wiener Zeit
    const saturday = viennaTime(2026, 10, 24);
    expect(rows[5]!.opening).toEqual({
      open: at(8, 0, saturday),
      close: at(18, 0, saturday),
    });
    expect(rows[6]!.day).toEqual(viennaTime(2026, 10, 25));
  });
});

describe('Raumnamen', () => {
  it('trennt Raumcode und Namen', () => {
    expect(splitRoomName('I-1.04 Meeting')).toEqual({ code: 'I-1.04', label: 'Meeting' });
    expect(splitRoomName('IV-0.01 Altbau Salon')).toEqual({
      code: 'IV-0.01',
      label: 'Altbau Salon',
    });
    expect(splitRoomName('Bibliothek')).toEqual({ code: '', label: 'Bibliothek' });
  });
});

it('baut eine Zeile auch in einem fremden Raster', () => {
  // Eine Zeile mit 08:00 bis 18:00 im Raster 07:00 bis 22:00 (wie der Samstag in der Woche)
  const rowModel = buildRow(
    row({ opening: { open: at(8, 0), close: at(18, 0) } }),
    { from: 420, to: 1320 },
    at(6, 0),
  );
  expect(rowModel.slots).toHaveLength(60);
  expect(rowModel.open).toEqual({ from: 480, to: 1080 });
  expect(rowModel.gaps).toEqual([{ start: at(8, 0), end: at(18, 0), from: 480, to: 1080 }]);
});
