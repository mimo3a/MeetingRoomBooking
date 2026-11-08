import type { MyBooking } from '@/api/bookings';
import type { SeriesOccurrencePreview } from '@/api/series';
import {
  bookButtonLabel,
  bookedAnnouncement,
  defaultUntil,
  earliestUntil,
  firstOccurrenceProblem,
  followingOccurrences,
  latestUntil,
  occurrencesText,
  previewAnnouncement,
  previewSummary,
  rhythmPhrase,
  rhythmWord,
  sentence,
  seriesDay,
  seriesPlan,
  seriesPosition,
  untilHint,
  untilProblem,
} from '@/booking/series';
import { viennaTime } from '@/lib/zone';

/** Dienstag, 10. November 2026, 10:00 bis 11:00 in Wien (09:00Z, Winterzeit). */
const START = viennaTime(2026, 11, 10, 10);
const END = viennaTime(2026, 11, 10, 11);
const NOW = viennaTime(2026, 11, 9, 9, 50);

const text = (date: Date) => date.toISOString().replace('.000Z', 'Z');

function occurrence(
  number: number,
  status: SeriesOccurrencePreview['status'],
): SeriesOccurrencePreview {
  return { number, start: text(START), end: text(END), status };
}

describe('Plan einer Serie (wie SeriesPlan im Backend)', () => {
  it('legt jede Woche einen Termin bis einschließlich zum Enddatum an', () => {
    const plan = seriesPlan({ start: START, end: END, rhythm: 'WEEKLY', until: '2026-12-01' });
    expect(plan.map((entry) => [entry.number, text(entry.start), text(entry.end)])).toEqual([
      [1, '2026-11-10T09:00:00Z', '2026-11-10T10:00:00Z'],
      [2, '2026-11-17T09:00:00Z', '2026-11-17T10:00:00Z'],
      [3, '2026-11-24T09:00:00Z', '2026-11-24T10:00:00Z'],
      [4, '2026-12-01T09:00:00Z', '2026-12-01T10:00:00Z'],
    ]);
    // Einen Tag vorher endet der Plan nach dem dritten
    expect(
      seriesPlan({ start: START, end: END, rhythm: 'WEEKLY', until: '2026-11-30' }),
    ).toHaveLength(3);
  });

  it('alle 2 Wochen: jeder zweite Dienstag', () => {
    const plan = seriesPlan({ start: START, end: END, rhythm: 'BIWEEKLY', until: '2026-12-08' });
    expect(plan.map((entry) => text(entry.start))).toEqual([
      '2026-11-10T09:00:00Z',
      '2026-11-24T09:00:00Z',
      '2026-12-08T09:00:00Z',
    ]);
  });

  it('behält die Wiener Wanduhrzeit über die Zeitumstellung (10:00 bleibt 10:00)', () => {
    const start = viennaTime(2026, 10, 20, 10);
    const plan = seriesPlan({
      start,
      end: viennaTime(2026, 10, 20, 11),
      rhythm: 'WEEKLY',
      until: '2026-11-03',
    });
    expect(plan.map((entry) => text(entry.start))).toEqual([
      '2026-10-20T08:00:00Z',
      '2026-10-27T09:00:00Z',
      '2026-11-03T09:00:00Z',
    ]);
    // Die Dauer bleibt eine echte Stunde
    expect(plan.every((entry) => entry.end.getTime() - entry.start.getTime() === 3_600_000)).toBe(
      true,
    );
  });

  it('zählt Tage in Wien, nicht in UTC (00:30 in Wien ist 23:30Z am Vortag)', () => {
    const start = viennaTime(2026, 11, 10, 0, 30);
    expect(text(start)).toBe('2026-11-09T23:30:00Z');
    const plan = seriesPlan({
      start,
      end: viennaTime(2026, 11, 10, 1, 30),
      rhythm: 'WEEKLY',
      until: '2026-11-17',
    });
    expect(plan).toHaveLength(2);
    expect(seriesPlan({ start, end: start, rhythm: 'WEEKLY', until: 'kein Datum' })).toEqual([]);
  });

  it('spätestes Enddatum ist der erste Tag + 111 Tage; Vorschlag der letzte mögliche Termin', () => {
    expect(latestUntil(START)).toBe('2027-03-01');
    expect(defaultUntil(START, 'WEEKLY')).toBe('2027-02-23');
    expect(defaultUntil(START, 'BIWEEKLY')).toBe('2027-02-16');
    expect(earliestUntil(START, 'WEEKLY')).toBe('2026-11-17');
    expect(earliestUntil(START, 'BIWEEKLY')).toBe('2026-11-24');
    // Der Vorschlag ergibt 16 bzw. 8 Termine
    const weekly = { start: START, end: END, rhythm: 'WEEKLY' as const };
    expect(seriesPlan({ ...weekly, until: defaultUntil(START, 'WEEKLY') })).toHaveLength(16);
    expect(
      seriesPlan({ ...weekly, rhythm: 'BIWEEKLY', until: defaultUntil(START, 'BIWEEKLY') }),
    ).toHaveLength(8);
  });
});

describe('Prüfung von „Bis“ und dem ersten Termin', () => {
  const series = { start: START, end: END, rhythm: 'WEEKLY' as const };

  it('sagt mit den Sätzen des Servers, was am Enddatum nicht passt', () => {
    expect(untilProblem({ ...series, until: '' })).toBe('Enddatum fehlt.');
    expect(untilProblem({ ...series, until: '2026-11-09' })).toBe(
      'Das Enddatum liegt vor dem ersten Termin.',
    );
    expect(untilProblem({ ...series, until: '2027-03-02' })).toBe(
      'Eine Serie läuft höchstens 16 Wochen ab dem ersten Termin, also bis spätestens Montag, 1. März 2027.',
    );
    expect(untilProblem({ ...series, until: '2026-11-16' })).toBe(
      'Bis zu diesem Enddatum gibt es nur einen Termin. Eine Serie hat mindestens zwei.',
    );
    expect(untilProblem({ ...series, until: '2026-11-17' })).toBeNull();
    expect(untilProblem({ ...series, until: '2027-03-01' })).toBeNull();
  });

  it('nennt den Jänner wie Java mit de-AT', () => {
    const start = viennaTime(2026, 10, 6, 10);
    expect(
      untilProblem({
        start,
        end: viennaTime(2026, 10, 6, 11),
        rhythm: 'WEEKLY',
        until: '2027-12-01',
      }),
    ).toBe(
      'Eine Serie läuft höchstens 16 Wochen ab dem ersten Termin, also bis spätestens Montag, 25. Jänner 2027.',
    );
  });

  it('erster Termin: Formfehler, vergangen und 30 Tage, aber nicht Vorlauf oder Öffnungszeit', () => {
    const at = (date: string, from: string, to: string) =>
      firstOccurrenceProblem({ date, from, to, now: NOW });
    expect(at('2026-11-10', '10:00', '11:00')).toBeNull();
    // 09:55 ist in fünf Minuten: Vorlauf sagt die Liste, kein Fehler am Feld
    expect(at('2026-11-09', '10:00', '11:00')).toBeNull();
    // 23:00 liegt nach Schluss: sagt ebenfalls die Liste
    expect(at('2026-11-10', '23:00', '23:30')).toBeNull();
    expect(at('', '10:00', '11:00')).toEqual({ field: 'date', message: 'Wähle einen Tag.' });
    expect(at('2026-11-08', '10:00', '11:00')?.field).toBe('date');
    expect(at('2026-11-10', '11:00', '10:00')).toEqual({
      field: 'end',
      message: 'Das Ende muss nach dem Beginn liegen.',
    });
    expect(at('2026-11-10', '10:10', '11:00')?.field).toBe('start');
    expect(at('2026-11-10', '08:00', '12:15')?.message).toMatch(/höchstens 240 Minuten/);
    expect(at('2026-11-09', '09:45', '10:45')).toEqual({
      field: 'start',
      message: 'Der erste Termin liegt in der Vergangenheit.',
    });
    expect(at('2026-12-15', '10:00', '11:00')?.message).toMatch(/höchstens 30 Tage im Voraus/);
  });
});

describe('Wörter und Sätze', () => {
  it('nennt den Rhythmus am Wochentag des ersten Termins', () => {
    expect(rhythmWord('WEEKLY')).toBe('jede Woche');
    expect(rhythmWord('BIWEEKLY')).toBe('alle 2 Wochen');
    expect(rhythmPhrase('WEEKLY', START)).toBe('dienstags');
    expect(rhythmPhrase('BIWEEKLY', START)).toBe('jeden zweiten Dienstag');
    expect(rhythmPhrase('WEEKLY', viennaTime(2026, 11, 9, 23, 30))).toBe('montags');
    // Kurz nach Mitternacht in Wien ist es in UTC noch Sonntag: es gilt der Wiener Tag
    expect(rhythmPhrase('WEEKLY', viennaTime(2026, 11, 9, 0, 30))).toBe('montags');
    expect(rhythmPhrase('WEEKLY', viennaTime(2026, 11, 15, 10))).toBe('sonntags');
  });

  it('kurzer Tag mit Jahr nur außerhalb des laufenden Jahres', () => {
    expect(seriesDay(START, NOW)).toBe('Di., 10. Nov.');
    expect(seriesDay(viennaTime(2027, 2, 23, 10), NOW)).toBe('Di., 23. Feb. 2027');
  });

  it('Hinweis an „Bis“ mit Zahl, Rhythmus und Zeit', () => {
    const series = { start: START, end: END };
    expect(untilHint({ ...series, rhythm: 'WEEKLY', until: '2027-02-23' })).toBe(
      '16 Termine, dienstags 10:00 bis 11:00. Höchstens 16 Wochen ab dem ersten Termin.',
    );
    expect(untilHint({ ...series, rhythm: 'BIWEEKLY', until: '2027-02-16' })).toBe(
      '8 Termine, jeden zweiten Dienstag 10:00 bis 11:00. Höchstens 16 Wochen ab dem ersten Termin.',
    );
    expect(untilHint({ ...series, rhythm: 'WEEKLY', until: '2027-03-02' })).toBe(
      'Höchstens 16 Wochen ab dem ersten Termin.',
    );
  });

  it('Zahlen der Vorschau als Satz und als Ansage', () => {
    const mixed = [
      ...Array.from({ length: 14 }, (_, index) => occurrence(index + 1, 'FREE')),
      occurrence(15, 'TAKEN'),
      occurrence(16, 'NOT_POSSIBLE'),
    ];
    expect(previewSummary(mixed)).toBe('16 Termine: 14 frei, 1 belegt, 1 nicht möglich.');
    expect(previewAnnouncement(mixed)).toBe(
      'Vorschau der Serie: 16 Termine, 14 frei, 1 belegt, 1 nicht möglich.',
    );
    const free = [occurrence(1, 'FREE'), occurrence(2, 'FREE')];
    expect(previewSummary(free)).toBe('2 Termine, alle frei.');
    expect(previewAnnouncement(free)).toBe('Vorschau der Serie: 2 Termine, alle frei.');
    const none = [occurrence(1, 'TAKEN'), occurrence(2, 'NOT_POSSIBLE'), occurrence(3, 'TAKEN')];
    expect(previewSummary(none)).toBe('3 Termine: 2 belegt, 1 nicht möglich.');
  });

  it('Hauptaktion und Zahlwörter', () => {
    expect(bookButtonLabel(3)).toBe('3 Termine buchen');
    expect(bookButtonLabel(1)).toBe('1 Termin buchen');
    expect(bookButtonLabel(null)).toBe('Termine buchen');
    // Kein freier Termin: nicht „0 Termine buchen“, ein Klick sagt, dass keiner frei ist
    expect(bookButtonLabel(0)).toBe('Termine buchen');
    expect(occurrencesText(0)).toBe('0 Termine');
    expect(seriesPosition({ rhythm: 'WEEKLY', number: 3, count: 16 })).toBe(
      'jede Woche, Termin 3 von 16',
    );
    expect(seriesPosition({ rhythm: 'BIWEEKLY', number: 3, count: 8 })).toBe(
      'alle 2 Wochen, Termin 3 von 8',
    );
  });

  it('Ansage nach dem Anlegen: gebuchte und übersprungene, ohne doppelten Punkt', () => {
    const base = {
      roomName: 'I-0.12 Besprechung',
      rhythm: 'WEEKLY' as const,
      start: START,
      end: END,
      now: NOW,
    };
    expect(bookedAnnouncement({ ...base, booked: 14, skipped: [] })).toBe(
      'Serie gebucht: 14 Termine in I-0.12 Besprechung, dienstags 10:00 bis 11:00.',
    );
    expect(
      bookedAnnouncement({
        ...base,
        booked: 14,
        skipped: [
          { start: text(viennaTime(2026, 11, 17, 10)) },
          { start: text(viennaTime(2026, 12, 1, 10)) },
        ],
      }),
    ).toBe(
      'Serie gebucht: 14 Termine in I-0.12 Besprechung, dienstags 10:00 bis 11:00. Nicht gebucht: 2 Termine, Di., 17. Nov. und Di., 1. Dez.',
    );
    expect(sentence('am Di., 1. Dez.')).toBe('am Di., 1. Dez.');
    expect(sentence('frei')).toBe('frei.');
  });
});

describe('„Diesen und alle folgenden“', () => {
  const ref = { id: 7, rhythm: 'WEEKLY' as const, count: 4, status: 'ACTIVE' as const };
  function mine(id: number, day: number, patch: Partial<MyBooking> = {}): MyBooking {
    const start = viennaTime(2026, 11, day, 10);
    return {
      id,
      roomId: 1,
      roomName: 'I-0.12 Besprechung',
      floorName: 'Erdgeschoss',
      buildingName: 'MCI I',
      walkMinutes: 2,
      start: text(start),
      end: text(viennaTime(2026, 11, day, 11)),
      status: 'RESERVED',
      checkinDeadline: text(viennaTime(2026, 11, day, 10, 5)),
      access: { type: 'OPEN' },
      series: { ...ref, number: id },
      ...patch,
    };
  }

  it('zählt die aktiven Termine derselben Serie ab diesem, dieser eingeschlossen', () => {
    const list = [
      mine(1, 10),
      mine(2, 17),
      mine(3, 24, { status: 'CANCELLED' }),
      mine(4, 30),
      { ...mine(5, 24), series: { ...ref, id: 8, number: 1 } },
      { ...mine(6, 25), series: undefined },
    ];
    expect(followingOccurrences(list[1]!, list, NOW)).toEqual({
      seriesId: 7,
      count: 2,
      lastStart: list[3]!.start,
    });
    expect(followingOccurrences(list[0]!, list, NOW)?.count).toBe(3);
  });

  it('ohne folgenden aktiven Termin und ohne Serie gibt es keine Wahl', () => {
    const list = [mine(1, 10), mine(2, 17, { status: 'CANCELLED' })];
    expect(followingOccurrences(list[0]!, list, NOW)).toBeUndefined();
    expect(followingOccurrences({ ...list[0]!, series: undefined }, list, NOW)).toBeUndefined();
  });
});
