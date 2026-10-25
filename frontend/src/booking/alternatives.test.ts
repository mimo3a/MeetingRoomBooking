import { otherTimes } from '@/booking/alternatives';
import { viennaTime } from '@/lib/zone';
import { timeRange } from '@/timeline/labels';

const at = (hours: number, minutes = 0) => viennaTime(2026, 10, 14, hours, minutes);
const opening = { open: at(7), close: at(22) };
const texts = (options: { start: Date; end: Date }[]) =>
  options.map((option) => timeRange(option.start, option.end));

describe('Andere Zeit (booking/alternatives)', () => {
  it('schlägt freie Fenster gleicher Dauer am selben Tag vor, nah an der Wunschzeit, ohne Überschneidung', () => {
    const options = otherTimes({
      wish: { start: at(10), end: at(11) },
      opening,
      busy: [{ start: at(10), end: at(11, 30) }],
      earliest: at(7),
      latest: at(23),
    });
    // Am nächsten: 09:00 (60 Min davor), 11:30 (90 danach), dann 08:00; 08:45 oder 11:45 lägen
    // über schon gewählten Fenstern
    expect(texts(options)).toEqual(['08:00 bis 09:00', '09:00 bis 10:00', '11:30 bis 12:30']);
  });

  it('beginnt nicht vor dem frühesten erlaubten Beginn (Vorlauf)', () => {
    const options = otherTimes({
      wish: { start: at(11), end: at(11, 30) },
      opening,
      busy: [{ start: at(11), end: at(12) }],
      earliest: at(10, 45),
      latest: at(23),
    });
    expect(texts(options)).toEqual(['12:00 bis 12:30', '12:30 bis 13:00', '13:00 bis 13:30']);
  });

  it('bleibt in der Öffnungszeit und nennt die Wunschzeit selbst nie', () => {
    const options = otherTimes({
      wish: { start: at(20), end: at(22) },
      opening,
      busy: [{ start: at(19), end: at(21) }],
      earliest: at(19),
      latest: at(23),
    });
    expect(texts(options)).toEqual([]);
    expect(
      texts(
        otherTimes({
          wish: { start: at(20), end: at(21) },
          opening,
          busy: [],
          earliest: at(19),
          latest: at(23),
        }),
      ),
    ).toEqual(['19:45 bis 20:45', '20:45 bis 21:45']);
  });

  it('lässt Zeiten weg, die eine weitere Bedingung nicht erfüllen (Limit gleichzeitiger Buchungen)', () => {
    const options = otherTimes({
      wish: { start: at(10), end: at(11) },
      opening,
      busy: [{ start: at(10), end: at(11) }],
      earliest: at(7),
      latest: at(23),
      // Zwischen 08:00 und 10:00 hat die Person schon zwei Buchungen
      allowed: (option) => option.end <= at(8) || option.start >= at(10),
    });
    expect(texts(options)).toEqual(['07:00 bis 08:00', '11:00 bis 12:00', '12:00 bis 13:00']);
  });

  it('gibt ohne Öffnungszeit oder Dauer nichts', () => {
    const base = { busy: [], earliest: at(7), latest: at(23) };
    expect(otherTimes({ ...base, wish: { start: at(10), end: at(11) }, opening: null })).toEqual(
      [],
    );
    expect(otherTimes({ ...base, wish: { start: at(10), end: at(10) }, opening })).toEqual([]);
  });
});
