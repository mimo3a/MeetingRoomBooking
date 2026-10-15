import type { DisplayBooking, DisplayRoom } from '@/api/display';
import { displayNow, laterDay } from '@/display/displayNow';

/** Mittwoch, 14. Oktober 2026 (Tests laufen in Europe/Vienna) */
function at(hours: number, minutes = 0, day = 14): Date {
  return new Date(2026, 9, day, hours, minutes);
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
});
