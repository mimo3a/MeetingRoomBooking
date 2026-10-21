import type { RoomTimeline } from '@/api/timeline';
import { dayContext, fieldTimes, freeWindow, preview, type PreviewInput } from '@/booking/preview';
import type { LeadTime } from '@/booking/rules';
import { viennaTime } from '@/lib/zone';

const at = (hours: number, minutes = 0) => viennaTime(2026, 10, 14, hours, minutes);
const NOW = at(10, 42);
const walk4: LeadTime = { minutes: 4, basis: 'walk' };

/** Timeline des 14. Oktober: 07 bis 22 Uhr, eingecheckt 11–12, eigene Reservierung 13–14. */
const timeline: RoomTimeline = {
  roomId: 11,
  roomName: 'I-1.04 Meeting',
  from: at(0).toISOString(),
  to: viennaTime(2026, 10, 15).toISOString(),
  openingHours: [{ date: '2026-10-14', open: at(7).toISOString(), close: at(22).toISOString() }],
  bookings: [
    {
      id: null,
      start: at(8).toISOString(),
      end: at(9).toISOString(),
      status: 'COMPLETED',
      mine: false,
    },
    {
      id: null,
      start: at(11).toISOString(),
      end: at(12).toISOString(),
      status: 'CHECKED_IN',
      mine: false,
    },
    {
      id: 501,
      start: at(13).toISOString(),
      end: at(14).toISOString(),
      status: 'RESERVED',
      mine: true,
    },
  ],
};
const day = dayContext(timeline, '2026-10-14');

function input(patch: Partial<PreviewInput> = {}): PreviewInput {
  return {
    date: '2026-10-14',
    from: '15:00',
    to: '16:00',
    now: NOW,
    lead: walk4,
    day,
    serverTaken: null,
    own: [],
    ...patch,
  };
}

describe('Vorschau des Buchungsdialogs (booking/preview)', () => {
  it('liest die Felder in Wiener Zeit', () => {
    const times = fieldTimes('2026-10-14', '15:00', '16:30');
    expect(times.start).toEqual(at(15));
    expect(times.end).toEqual(at(16, 30));
    expect(fieldTimes('', '15:00', '16:00').day).toBeNull();
    expect(fieldTimes('2026-10-14', '', '16:00').start).toBeNull();
  });

  it('nennt eine freie Zeit frei', () => {
    expect(preview(input())).toEqual({ kind: 'free', start: at(15), end: at(16) });
  });

  it('meldet leere Felder und vergangene Tage am Feld', () => {
    expect(preview(input({ date: '' }))).toMatchObject({
      field: 'date',
      message: 'Wähle einen Tag.',
    });
    expect(preview(input({ date: '2026-10-13' }))).toMatchObject({ field: 'date' });
    expect(preview(input({ from: '' }))).toMatchObject({
      field: 'start',
      message: 'Wähle eine Uhrzeit für den Beginn.',
    });
    expect(preview(input({ to: '' }))).toMatchObject({ field: 'end' });
  });

  it('wartet auf Raum und Belegung, prüft aber schon die Regeln, sobald der Vorlauf bekannt ist', () => {
    expect(preview(input({ lead: null }))).toMatchObject({ kind: 'loading' });
    const unknownDay = dayContext(undefined, '2026-10-14');
    expect(preview(input({ day: unknownDay }))).toMatchObject({ kind: 'loading' });
    expect(preview(input({ day: unknownDay, from: '10:45', to: '11:45' }))).toMatchObject({
      kind: 'problem',
      field: 'start',
      message: 'Buchungen sind frühestens ab 11:00 möglich (Gehzeit 4 Min).',
    });
  });

  it('nennt belegte Zeit mit den Buchungen, die sie halten; abgeschlossene halten nichts', () => {
    const taken = preview(input({ from: '11:30', to: '13:30' }));
    expect(taken).toMatchObject({ kind: 'taken', onlyServer: false });
    expect(taken.kind === 'taken' && taken.blocks.map((block) => block.start)).toEqual([
      at(11),
      at(13),
    ]);
    expect(preview(input({ date: '2026-10-14', from: '12:00', to: '13:00' }))).toMatchObject({
      kind: 'free',
    });
  });

  it('zählt die vom Server abgelehnte Zeit als belegt, auch wenn die Timeline nichts zeigt', () => {
    const serverTaken = { start: at(15), end: at(16) };
    expect(preview(input({ serverTaken }))).toMatchObject({ kind: 'taken', onlyServer: true });
    expect(preview(input({ serverTaken, from: '16:00', to: '17:00' }))).toMatchObject({
      kind: 'free',
    });
  });

  it('meldet das Limit aus den eigenen Buchungen', () => {
    const own = [15, 15].map(() => ({
      start: at(15),
      end: at(16),
      status: 'RESERVED' as const,
      checkinDeadline: at(15, 5),
    }));
    expect(preview(input({ own }))).toMatchObject({ kind: 'limit' });
    // Unbekannt (lädt) blockiert nicht
    expect(preview(input({ own: undefined }))).toMatchObject({ kind: 'free' });
  });

  it('sagt, bis wann ab dem Beginn frei ist und was danach kommt', () => {
    expect(freeWindow(day, at(12), null)).toEqual({
      until: at(13),
      next: expect.objectContaining({ mine: true }),
    });
    expect(freeWindow(day, at(15), null)).toEqual({ until: at(22), next: null });
    expect(freeWindow(day, at(11, 30), null)).toBeNull();
    expect(freeWindow(day, at(15), { start: at(16), end: at(17) })?.until).toEqual(at(16));
    expect(freeWindow(dayContext(undefined, '2026-10-14'), at(15), null)).toBeNull();
  });

  it('kennt einen geschlossenen Tag', () => {
    const closed = dayContext({ ...timeline, openingHours: [] }, '2026-10-14');
    expect(closed.opening).toBeNull();
    expect(preview(input({ day: closed }))).toMatchObject({
      kind: 'problem',
      field: 'date',
      message: 'Der Raum ist an diesem Tag geschlossen.',
    });
  });
});
