import type { DisplayBooking, DisplayRoom } from '@/api/display';
import {
  chainEnd,
  displayNow,
  laterDay,
  screenShift,
  withoutConnection,
} from '@/display/displayNow';
import { viennaTime } from '@/lib/zone';

/** Mittwoch, 14. Oktober 2026, Wiener Zeit (das Gerät der Tests läuft in Los Angeles bzw. Tokio) */
function at(hours: number, minutes = 0, day = 14): Date {
  return viennaTime(2026, 10, day, hours, minutes);
}

function iso(hours: number, minutes = 0, day = 14): string {
  return at(hours, minutes, day).toISOString();
}

function booking(
  from: [number, number],
  to: [number, number],
  status: DisplayBooking['status'],
): DisplayBooking {
  return { start: iso(...from), end: iso(...to), status };
}

/** Raum I-1.04, heute 07:00 bis 22:00 geöffnet, ohne Buchungen; `changes` überschreibt Felder. */
function room(changes: Partial<DisplayRoom> = {}): DisplayRoom {
  return {
    roomId: 11,
    roomName: 'I-1.04 Meeting',
    buildingName: 'MCI I',
    floorName: '1. Obergeschoss',
    status: 'FREE',
    currentStart: null,
    currentEnd: null,
    checkinDeadline: null,
    nextStart: null,
    nextEnd: null,
    openToday: { date: '2026-10-14', open: iso(7), close: iso(22) },
    nextOpening: iso(7, 0, 15),
    todayBookings: [],
    generatedAt: iso(10, 42),
    ...changes,
  };
}

describe('displayNow', () => {
  it('nennt einen freien Raum frei bis zur nächsten Buchung', () => {
    const view = displayNow(
      room({
        nextStart: iso(13),
        nextEnd: iso(14),
        todayBookings: [booking([13, 0], [14, 0], 'RESERVED')],
      }),
      at(10, 42),
    );

    expect(view.tone).toBe('free');
    expect(view.detail).toBe('bis 13:00');
    expect(view.hint).toBeNull();
    expect(view.next).toEqual({ day: null, range: '13:00 bis 14:00' });
  });

  it('nennt einen freien Raum ohne weitere Buchung heute frei bis zum Schluss', () => {
    const view = displayNow(
      room({ nextStart: iso(9, 0, 15), nextEnd: iso(10, 0, 15) }),
      at(10, 42),
    );

    expect(view.detail).toBe('bis 22:00');
    expect(view.next).toEqual({ day: 'morgen', range: '09:00 bis 10:00' });
  });

  it('nennt bei direkt folgenden Buchungen das Ende der Kette, nicht das der laufenden', () => {
    const view = displayNow(
      room({
        status: 'OCCUPIED',
        currentStart: iso(12),
        currentEnd: iso(12, 30),
        nextStart: iso(12, 30),
        nextEnd: iso(13),
        todayBookings: [
          booking([12, 0], [12, 30], 'CHECKED_IN'),
          booking([12, 30], [13, 0], 'RESERVED'),
          booking([13, 0], [13, 45], 'RESERVED'),
          // Nach einer Lücke endet die Kette
          booking([14, 0], [15, 0], 'RESERVED'),
        ],
      }),
      at(12, 10),
    );

    expect(view.tone).toBe('occupied');
    expect(view.detail).toBe('bis 13:45');
    // Nächste ist die nach der Kette, nicht die schon im „bis“ enthaltene von 12:30
    expect(view.next).toEqual({ day: null, range: '14:00 bis 15:00' });
    // Um 12:30 kann der Status wechseln (die nächste ist nur reserviert): bis dahin gilt die Anzeige
    expect(view.validUntil).toEqual(at(12, 30));
  });

  it('nennt keine nächste Buchung, wenn die Kette den Rest des Tages füllt, sonst die vom Server danach', () => {
    const chain = {
      status: 'OCCUPIED' as const,
      currentStart: iso(17),
      currentEnd: iso(19),
      // Der Server nennt als nächste die von 19:00: Sie steckt schon im „bis 22:00“
      nextStart: iso(19),
      nextEnd: iso(22),
      todayBookings: [
        booking([17, 0], [19, 0], 'CHECKED_IN'),
        booking([19, 0], [22, 0], 'RESERVED'),
      ],
    };
    const full = displayNow(room(chain), at(17, 32));
    expect(full.detail).toBe('bis 22:00');
    expect(full.next).toBeNull();

    // Steht morgen etwas an, liefert der Server es erst, wenn heute nichts mehr kommt
    const tomorrow = displayNow(
      room({ ...chain, nextStart: iso(9, 0, 15), nextEnd: iso(10, 0, 15) }),
      at(17, 32),
    );
    expect(tomorrow.next).toEqual({ day: 'morgen', range: '09:00 bis 10:00' });
  });

  it('verlängert nicht über eine Lücke oder eine vergangene Buchung hinaus', () => {
    const view = displayNow(
      room({
        status: 'RESERVED',
        currentStart: iso(12),
        currentEnd: iso(12, 30),
        checkinDeadline: iso(12, 5),
        todayBookings: [
          booking([12, 0], [12, 30], 'RESERVED'),
          booking([12, 45], [13, 30], 'RESERVED'),
        ],
      }),
      at(12, 2),
    );

    expect(view.detail).toBe('bis 12:30');
    expect(chainEnd(at(9), [booking([8, 0], [10, 0], 'COMPLETED')])).toEqual(at(9));
  });

  it('zeigt bei einer laufenden Reservierung, bis wann man einchecken muss', () => {
    const view = displayNow(
      room({
        status: 'RESERVED',
        currentStart: iso(10, 30),
        currentEnd: iso(11, 30),
        checkinDeadline: iso(10, 35),
      }),
      at(10, 32),
    );

    expect(view.tone).toBe('reserved');
    expect(view.detail).toBe('bis 11:30');
    expect(view.hint).toBe('Check-in bis 10:35, sonst wird der Raum frei.');
  });

  it('zeigt einen belegten Raum mit dem Ende der laufenden Buchung, ohne Check-in-Hinweis', () => {
    const view = displayNow(
      room({
        status: 'OCCUPIED',
        currentStart: iso(9),
        currentEnd: iso(12),
        checkinDeadline: iso(9, 5),
        nextStart: iso(13),
        nextEnd: iso(15),
      }),
      at(10, 42),
    );

    expect(view.tone).toBe('occupied');
    expect(view.detail).toBe('bis 12:00');
    expect(view.hint).toBeNull();
    expect(view.next?.range).toBe('13:00 bis 15:00');
  });

  it('bleibt beim Status vom Server, auch wenn die Zeit der Buchung fehlt', () => {
    const view = displayNow(room({ status: 'OCCUPIED' }), at(10, 42));

    expect(view.tone).toBe('occupied');
    expect(view.detail).toBeNull();
  });

  it.each([
    ['vor der Öffnung', at(6, 30), iso(7), 'öffnet heute um 07:00'],
    ['nach Schluss', at(22, 30), iso(7, 0, 15), 'öffnet morgen um 07:00'],
    ['genau zum Schluss', at(22, 0), iso(7, 0, 15), 'öffnet morgen um 07:00'],
  ])(
    'sagt „geschlossen“, wenn der Server frei meldet, der Raum aber zu ist (%s)',
    (_, now, opens, text) => {
      const view = displayNow(room({ nextOpening: opens }), now);

      expect(view.tone).toBe('closed');
      expect(view.detail).toBe(text);
    },
  );

  it('sagt „geschlossen“ an einem Tag ohne Öffnungszeit und nennt die nächste Öffnung', () => {
    // Samstag, 17. Oktober; Montag wieder offen
    const view = displayNow(room({ openToday: null, nextOpening: iso(7, 0, 19) }), at(12, 0, 17));

    expect(view.tone).toBe('closed');
    expect(view.detail).toBe('öffnet am Montag um 07:00');
    expect(view.day).toBeNull();
  });

  it('sagt ohne bekannte Öffnung nur „geschlossen“ und ohne Buchung „keine weitere“', () => {
    const view = displayNow(room({ openToday: null, nextOpening: null }), at(12));

    expect(view.tone).toBe('closed');
    expect(view.detail).toBeNull();
    expect(view.next).toBeNull();
  });

  it('zeichnet den Tag in der Öffnungszeit, Vergangenes grau und ohne eigene Buchungen', () => {
    const view = displayNow(
      room({
        openToday: { date: '2026-10-14', open: iso(7, 30), close: iso(21, 15) },
        todayBookings: [
          booking([8, 0], [9, 30], 'COMPLETED'),
          booking([10, 0], [11, 30], 'CHECKED_IN'),
          booking([13, 0], [14, 0], 'RESERVED'),
        ],
      }),
      at(10, 42),
    );

    // Leiste auf volle Stunden um die Öffnungszeit gerundet
    expect(view.day?.dayStart).toBe(7 * 60);
    expect(view.day?.dayEnd).toBe(22 * 60);
    expect(view.day?.now).toBe(10 * 60 + 42);
    expect(view.day?.blocks).toEqual([
      { from: 480, to: 570, kind: 'past', label: 'Vorbei 08:00 bis 09:30' },
      { from: 600, to: 690, kind: 'occupied', label: 'Belegt 10:00 bis 11:30' },
      { from: 780, to: 840, kind: 'reserved', label: 'Reserviert 13:00 bis 14:00' },
    ]);
    expect(view.day?.kinds).toEqual(['occupied', 'reserved', 'past']);
  });

  it.each<[string, Partial<DisplayRoom>, Date, Date | null]>([
    ['frei bis zur nächsten Buchung', { nextStart: iso(13), nextEnd: iso(14) }, at(10, 42), at(13)],
    ['frei bis zum Schluss', {}, at(10, 42), at(22)],
    [
      'reserviert bis zur Check-in-Frist, nicht bis zum Ende',
      {
        status: 'RESERVED',
        currentStart: iso(10, 30),
        currentEnd: iso(11, 30),
        checkinDeadline: iso(10, 35),
      },
      at(10, 32),
      at(10, 35),
    ],
    [
      'belegt bis zum Ende',
      { status: 'OCCUPIED', currentStart: iso(9), currentEnd: iso(12) },
      at(10, 42),
      at(12),
    ],
    ['geschlossen bis zur nächsten Öffnung', {}, at(22, 30), at(7, 0, 15)],
    ['geschlossen ohne bekannte Öffnung', { openToday: null, nextOpening: null }, at(12), null],
  ])('weiß, bis wann die Anzeige stimmt (%s)', (_, changes, now, until) => {
    expect(displayNow(room(changes), now).validUntil).toEqual(until);
  });
});

describe('withoutConnection', () => {
  const free = room({ nextStart: iso(13), nextEnd: iso(14) });

  it('lässt den letzten Stand stehen, solange er stimmen kann', () => {
    const view = displayNow(free, at(10, 46));

    expect(withoutConnection(view, at(10, 42), at(10, 46))).toBe(view);
  });

  it('sagt nach fünf Minuten ohne Verbindung „Unbekannt“ statt „Frei“', () => {
    const view = withoutConnection(displayNow(free, at(10, 47)), at(10, 42), at(10, 47));

    expect(view.tone).toBe('unknown');
    expect(view.detail).toBe('seit 10:42');
    expect(view.hint).toBe('Keine Verbindung zum Server. Ob der Raum frei ist, zeigt die App.');
    // Weder die nächste Buchung noch der Tag sind ohne Verbindung sicher
    expect(view.next).toBeNull();
    expect(view.day).toBeNull();
  });

  it('sagt „Unbekannt“, sobald die Zeit abgelaufen ist, bis zu der der Stand galt', () => {
    // „Frei bis 13:00“, zuletzt um 12:58 abgerufen: um 13:00 kann schon jemand drin sein
    const view = withoutConnection(displayNow(free, at(13)), at(12, 58), at(13));

    expect(view.tone).toBe('unknown');
    expect(view.detail).toBe('seit 12:58');
  });

  it('nimmt eine Reservierung nach der Check-in-Frist nicht mehr als sicher', () => {
    const reserved = room({
      status: 'RESERVED',
      currentStart: iso(10, 30),
      currentEnd: iso(11, 30),
      checkinDeadline: iso(10, 35),
    });

    expect(withoutConnection(displayNow(reserved, at(10, 34)), at(10, 32), at(10, 34)).tone).toBe(
      'reserved',
    );
    expect(withoutConnection(displayNow(reserved, at(10, 35)), at(10, 32), at(10, 35)).tone).toBe(
      'unknown',
    );
  });
});

describe('screenShift', () => {
  it('rückt den Inhalt jede Minute um 2 px auf einen von neun Plätzen', () => {
    const places = Array.from({ length: 9 }, (_, minute) => screenShift(at(10, minute)));

    expect(new Set(places.map(({ x, y }) => `${x},${y}`)).size).toBe(9);
    for (const { x, y } of places) {
      expect([-2, 0, 2]).toContain(x);
      expect([-2, 0, 2]).toContain(y);
    }
    // Innerhalb einer Minute bleibt er stehen, nach neun Minuten ist er wieder am selben Platz
    expect(screenShift(new Date(at(10, 3).getTime() + 59_000))).toEqual(places[3]);
    expect(screenShift(at(10, 9))).toEqual(places[0]);
  });
});

describe('laterDay', () => {
  it.each([
    [at(13), null],
    [at(9, 0, 15), 'morgen'],
    [at(9, 0, 19), 'am Montag'],
    [at(9, 0, 20), 'am Dienstag'],
    // Ab einer Woche wäre der Wochentag mehrdeutig
    [at(9, 0, 21), 'am 21.10.'],
  ])('nennt den Tag von %s', (date, expected) => {
    expect(laterDay(date, at(10, 42))).toBe(expected);
  });

  it('rechnet mit dem Wiener Tag, auch wenn das Tablet in einer anderen Zone läuft', () => {
    // 23:30 in Wien ist in Tokio schon morgen, 00:30 in Wien in Los Angeles noch gestern
    expect(laterDay(at(8, 0, 15), at(23, 30))).toBe('morgen');
    expect(laterDay(at(23, 45), at(0, 30))).toBeNull();
  });
});

describe('displayNow in einer anderen Zone', () => {
  it('zeigt Zeiten und „geschlossen“ nach der Wiener Uhr', () => {
    // 22:30 in Wien: geschlossen seit 22:00, öffnet morgen um 07:00; in Tokio ist es 05:30 morgen
    const view = displayNow(room(), at(22, 30));

    expect(view.tone).toBe('closed');
    expect(view.detail).toBe('öffnet morgen um 07:00');
    expect(view.day?.now).toBe(22 * 60 + 30);
  });
});
