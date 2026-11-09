import {
  ceilToGrid,
  checkRules,
  earliestStart,
  isOnGrid,
  latestStart,
  leadNote,
  leadTime,
  overlapping,
  parallelCount,
  proposedStart,
  remoteLeadText,
  type LeadTime,
} from '@/booking/rules';
import { viennaTime } from '@/lib/zone';

/** Mittwoch, 14. Oktober 2026 in Wien. */
const at = (hours: number, minutes = 0, day = 14) => viennaTime(2026, 10, day, hours, minutes);
const NOW = at(10, 42);
const walk4: LeadTime = { minutes: 4, basis: 'walk' };
const remote: LeadTime = { minutes: 60, basis: 'remote' };
const opening = { open: at(7), close: at(22) };

describe('Buchungsregeln (booking/rules)', () => {
  it('rundet auf die volle Viertelstunde auf, ein Zeitpunkt darauf bleibt', () => {
    expect(ceilToGrid(at(10, 42))).toEqual(at(10, 45));
    expect(ceilToGrid(at(10, 45))).toEqual(at(10, 45));
    expect(ceilToGrid(new Date(at(10, 45).getTime() + 1))).toEqual(at(11, 0));
    expect(isOnGrid(at(10, 15))).toBe(true);
    expect(isOnGrid(new Date(at(10, 15).getTime() + 1000))).toBe(false);
  });

  it('nimmt die Gehzeit nur im Gebäude des Raums, sonst 60 Minuten', () => {
    const room = { buildingId: 1, walkMinutes: 4 };
    expect(leadTime(room, 1)).toEqual({ minutes: 4, basis: 'walk' });
    expect(leadTime(room, 2)).toEqual({ minutes: 60, basis: 'otherBuilding' });
    expect(leadTime(room, null)).toEqual({ minutes: 60, basis: 'remote' });
    expect(earliestStart(NOW, walk4)).toEqual(at(11, 0));
    expect(earliestStart(at(10, 41), walk4)).toEqual(at(10, 45));
    expect(earliestStart(NOW, remote)).toEqual(at(11, 45));
  });

  it('nennt den längeren Vorlauf außerhalb des Gebäudenetzes in einem Satz, bei der Gehzeit keinen', () => {
    expect(remoteLeadText(remote)).toBe(
      'Außerhalb des MCI-Netzes gilt ein Vorlauf von 60 Minuten.',
    );
    expect(remoteLeadText({ minutes: 60, basis: 'otherBuilding' })).toBe(
      'Aus dem Netz eines anderen Gebäudes gilt ein Vorlauf von 60 Minuten.',
    );
    expect(remoteLeadText(walk4)).toBeNull();
  });

  it('prüft in der Reihenfolge des Backends und nennt das Feld', () => {
    const check = (start: Date, end: Date, lead = walk4) =>
      checkRules({ start, end, now: NOW, lead, opening });

    expect(check(at(12), at(12))).toEqual({
      field: 'end',
      message: 'Das Ende muss nach dem Beginn liegen.',
    });
    expect(check(at(12, 10), at(13))).toEqual({
      field: 'start',
      message: 'Wähle als Beginn eine volle Viertelstunde.',
    });
    expect(check(at(12), at(16, 15))).toEqual({
      field: 'end',
      message: 'Eine Buchung dauert höchstens 240 Minuten (4 Stunden).',
    });
    expect(check(at(12), at(16))).toBeNull();
  });

  it('erklärt den Vorlauf mit der frühesten möglichen Zeit', () => {
    const check = (start: Date, lead: LeadTime) =>
      checkRules({ start, end: at(13), now: NOW, lead, opening })?.message;

    expect(check(at(10, 45), walk4)).toBe(
      'Buchungen sind frühestens ab 11:00 möglich (Gehzeit 4 Min).',
    );
    expect(check(at(11), walk4)).toBeUndefined();
    expect(check(at(11), remote)).toBe(
      'Außerhalb des MCI-Netzes sind Buchungen frühestens ab 11:45 möglich (60 Minuten Vorlauf).',
    );
    expect(check(at(11), { minutes: 60, basis: 'otherBuilding' })).toBe(
      'Aus einem anderen Gebäude sind Buchungen frühestens ab 11:45 möglich (60 Minuten Vorlauf).',
    );
    expect(check(at(10, 30), { minutes: 0, basis: 'walk' })).toBe(
      'Buchungen sind frühestens ab 10:45 möglich.',
    );
    // Genau jetzt plus Vorlauf geht (wie `start.isBefore(now.plus(lead))`)
    expect(
      checkRules({ start: at(10, 45), end: at(11), now: at(10, 41), lead: walk4, opening }),
    ).toBeNull();
  });

  it('nennt in der Minute vor einer Viertelstunde denselben frühesten Beginn wie der Zeitplan', () => {
    // 10:59:30, nicht im MCI-Netz: jetzt plus 60 Minuten wäre 11:59:30, also 12:00. Zeitplan, Liste
    // und „Jetzt buchen“ rechnen mit einer Minute Luft und bieten erst 12:15 an; die Meldung auch
    const now = new Date(at(10, 59).getTime() + 30_000);
    expect(earliestStart(now, remote)).toEqual(at(12));
    expect(proposedStart(now, remote)).toEqual(at(12, 15));
    expect(checkRules({ start: at(11, 45), end: at(13), now, lead: remote, opening })).toEqual({
      field: 'start',
      message:
        'Außerhalb des MCI-Netzes sind Buchungen frühestens ab 12:15 möglich (60 Minuten Vorlauf).',
    });
    // Geprüft wird weiter genau wie im Backend: 12:00 lehnt die Vorschau nicht ab
    expect(checkRules({ start: at(12), end: at(13), now, lead: remote, opening })).toBeNull();
  });

  it('nennt beim Vorlauf das Datum, wenn die früheste Zeit an einem anderen Tag liegt', () => {
    const lateNow = at(23, 50);
    expect(
      checkRules({ start: at(23, 45), end: at(23, 59), now: lateNow, lead: remote, opening: null })
        ?.message,
    ).toMatch(
      /^Außerhalb des MCI-Netzes sind Buchungen frühestens ab Do\., 15\.10\., 01:00 möglich/,
    );
  });

  it('erlaubt höchstens 30 Tage im Voraus und sagt bis wann', () => {
    const latest = latestStart(NOW);
    expect(latest.getTime() - NOW.getTime()).toBe(30 * 86_400_000);
    // 30 volle Tage wie `Duration.ofDays(30)`: über die Zeitumstellung am 25. Oktober wird aus
    // 10:42 Sommerzeit 09:42 Winterzeit. Am 13. November geht 09:30, 09:45 nicht mehr, der 14. gar nicht
    const november = (day: number, hours: number, minutes: number) => {
      const start = viennaTime(2026, 11, day, hours, minutes);
      return checkRules({
        start,
        end: new Date(start.getTime() + 3_600_000),
        now: NOW,
        lead: walk4,
        opening: {
          open: viennaTime(2026, 11, day, 7),
          close: viennaTime(2026, 11, day, 22),
        },
      });
    };
    expect(november(13, 9, 30)).toBeNull();
    expect(november(13, 9, 45)).toEqual({
      field: 'start',
      message: 'Buchen geht höchstens 30 Tage im Voraus, also bis Freitag, 13. November, 09:42.',
    });
    expect(november(14, 10, 0)?.field).toBe('date');
  });

  it('prüft die Öffnungszeit am Feld, das sie verletzt', () => {
    const check = (start: Date, end: Date, hours: typeof opening | null | undefined) =>
      checkRules({ start, end, now: NOW, lead: walk4, opening: hours });
    expect(check(at(12), at(13), null)).toEqual({
      field: 'date',
      message: 'Der Raum ist an diesem Tag geschlossen.',
    });
    const short = { open: at(8), close: at(12) };
    expect(check(at(12), at(13), short)).toEqual({
      field: 'start',
      message: 'Der Raum ist an diesem Tag von 08:00 bis 12:00 Uhr geöffnet.',
    });
    expect(check(at(11, 30), at(12, 30), short)?.field).toBe('end');
    expect(check(at(11), at(12), short)).toBeNull();
    // Ohne geladene Öffnungszeit prüft nur der Server
    expect(check(at(23), at(23, 30), undefined)).toBeNull();
  });

  it('zählt als belegt nur Buchungen, die den Raum halten und sich überschneiden', () => {
    const busy = [
      { start: at(9), end: at(10), status: 'CHECKED_IN' as const, mine: false },
      { start: at(11), end: at(12), status: 'COMPLETED' as const, mine: false },
      { start: at(12), end: at(13), status: 'RESERVED' as const, mine: true },
    ];
    expect(overlapping(busy, at(10), at(12))).toEqual([]);
    expect(overlapping(busy, at(9, 30), at(12, 15)).map((block) => block.start)).toEqual([
      at(9),
      at(12),
    ]);
  });

  it('zählt gleichzeitige eigene Buchungen wie TimeSlot.maxConcurrent', () => {
    const own = (start: Date, end: Date, status: 'RESERVED' | 'CHECKED_IN' | 'CANCELLED') => ({
      start,
      end,
      status,
      checkinDeadline: new Date(start.getTime() + 5 * 60_000),
    });
    const list = [
      own(at(11), at(12), 'RESERVED'),
      own(at(11, 30), at(12, 30), 'RESERVED'),
      own(at(12), at(13), 'RESERVED'),
      own(at(11), at(13), 'CANCELLED'),
    ];
    expect(parallelCount(list, at(11), at(13), NOW)).toBe(2);
    // Angrenzend läuft nicht gleichzeitig
    expect(parallelCount(list, at(12, 30), at(13), NOW)).toBe(1);
    // Reservierung mit abgelaufener Frist zählt nicht
    expect(parallelCount([own(at(10, 30), at(11, 30), 'RESERVED')], at(11), at(12), NOW)).toBe(0);
    expect(parallelCount([own(at(10, 30), at(11, 30), 'CHECKED_IN')], at(11), at(12), NOW)).toBe(1);
  });

  it('sagt am Zeitplan, ab wann heute gebucht werden kann und warum (INT-29)', () => {
    const note = (lead: LeadTime, from: Date, extra = {}) =>
      leadNote({ lead, from, now: NOW, close: at(22), buildingName: 'MCI I', ...extra });

    expect(note(remote, at(11, 45))).toBe(
      'Nicht im MCI-Netz: buchbar ab 11:45, 60 Minuten Vorlauf.',
    );
    expect(note({ minutes: 60, basis: 'otherBuilding' }, at(11, 45))).toBe(
      'Im Netz eines anderen Gebäudes: buchbar ab 11:45, 60 Minuten Vorlauf.',
    );
    // Im Netz des Gebäudes: als Simulation gekennzeichnet, mit der Gehzeit
    expect(note(walk4, at(11))).toBe(
      'Im Netz von MCI I (Simulation): buchbar ab 11:00, Gehzeit 4 Min.',
    );
    expect(note({ minutes: 0, basis: 'walk' }, at(10, 45))).toBe(
      'Im Netz von MCI I (Simulation): buchbar ab 10:45.',
    );
    // Gebäudeansicht: jeder Raum hat seine Gehzeit
    expect(note(walk4, at(11), { building: true, walkRange: { min: 3, max: 9 } })).toBe(
      'Im Netz von MCI I (Simulation): buchbar ab 11:00, Gehzeit 3 bis 9 Min je nach Raum.',
    );
    expect(note(walk4, at(11), { building: true, walkRange: { min: 4, max: 4 } })).toBe(
      'Im Netz von MCI I (Simulation): buchbar ab 11:00, Gehzeit 4 Min.',
    );
  });

  it('sagt am Zeitplan, wenn der früheste Beginn heute am Schluss oder danach liegt', () => {
    const evening = at(21);
    expect(
      leadNote({
        lead: remote,
        from: at(22, 15),
        now: evening,
        close: at(22),
        buildingName: 'MCI I',
      }),
    ).toBe(
      'Nicht im MCI-Netz: buchbar ab 22:15, 60 Minuten Vorlauf. Heute ist der Raum aber nur bis 22:00 offen.',
    );
    expect(
      leadNote({
        lead: remote,
        from: at(22),
        now: evening,
        close: at(22),
        buildingName: 'MCI I',
        building: true,
      }),
    ).toBe(
      'Nicht im MCI-Netz: buchbar ab 22:00, 60 Minuten Vorlauf. Heute ist MCI I aber nur bis 22:00 offen.',
    );
    // Am nächsten Tag mit dem Tag davor
    expect(
      leadNote({
        lead: remote,
        from: viennaTime(2026, 10, 15, 0, 30),
        now: viennaTime(2026, 10, 14, 23, 29),
        buildingName: 'MCI I',
      }),
    ).toBe('Nicht im MCI-Netz: buchbar ab Do., 15.10., 00:30, 60 Minuten Vorlauf.');
  });

  it('sagt vor der Öffnung nichts zum Vorlauf, wenn er nichts sperrt', () => {
    const note = (now: Date, lead: LeadTime, from: Date) =>
      leadNote({ lead, from, now, open: at(7), close: at(22), buildingName: 'MCI I' });
    // 05:30 nicht im MCI-Netz: „buchbar ab 06:45“ hieße eine Zeit vor der Öffnung um 07:00
    expect(note(at(5, 30), remote, at(6, 45))).toBeNull();
    // 06:30 im Netz von MCI I: ab 06:45 mit der Gehzeit, der Raum öffnet aber erst um 07:00
    expect(note(at(6, 30), walk4, at(6, 45))).toBeNull();
    // Genau zur Öffnung begrenzt ebenso die Öffnung
    expect(note(at(5, 59), remote, at(7))).toBeNull();
    // Danach sperrt der Vorlauf wieder etwas: der Satz steht
    expect(note(at(6, 30), remote, at(7, 45))).toBe(
      'Nicht im MCI-Netz: buchbar ab 07:45, 60 Minuten Vorlauf.',
    );
    // Gebäudeansicht: mit der frühesten Öffnung der Räume
    expect(
      leadNote({
        lead: walk4,
        from: at(6, 45),
        now: at(6, 30),
        open: at(7),
        close: at(22),
        buildingName: 'MCI I',
        building: true,
        walkRange: { min: 2, max: 6 },
      }),
    ).toBeNull();
  });
});
