// Die Buchungsregeln des Frontends (`booking/rules.ts`) sind ein Spiegel von `booking.*` in
// application.yml und `BookingService.GRID`, weil die API sie nicht liefert (INT-27, Frage an Josef
// bei INT-24). Dieser Test liest beide Dateien des Backends und fällt um, sobald dort ein Wert
// anders ist als hier. Als .mjs, weil er mit Node von der Platte liest: die App-Typen kennen Node
// bewusst nicht (wie `index.css.test.mjs`).
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { BOOKING_RULES } from '@/booking/rules';

const here = path.dirname(fileURLToPath(import.meta.url));
const backend = path.resolve(here, '../../../backend/src/main');

describe('Buchungsregeln wie im Backend', () => {
  it('nennt dieselben Zahlen wie application.yml (Standardwerte)', () => {
    const yml = readFileSync(path.resolve(backend, 'resources/application.yml'), 'utf8');
    const value = (key) => {
      // „  checkin-window-minutes: ${BOOKING_CHECKIN_WINDOW_MINUTES:5}“: der Wert nach dem Doppelpunkt
      const line = yml.split(/\r?\n/).find((text) => text.trim().startsWith(`${key}:`));
      const match = line && /:(\d+)\}\s*$/.exec(line);
      expect(match, key).not.toBeNull();
      return Number(match[1]);
    };
    expect(value('checkin-window-minutes')).toBe(BOOKING_RULES.checkinWindowMinutes);
    expect(value('max-parallel-per-user')).toBe(BOOKING_RULES.maxParallelPerUser);
    expect(value('max-duration-minutes')).toBe(BOOKING_RULES.maxDurationMinutes);
    expect(value('max-advance-days')).toBe(BOOKING_RULES.maxAdvanceDays);
    expect(value('min-lead-minutes-remote')).toBe(BOOKING_RULES.minLeadMinutesRemote);
  });

  it('rechnet mit demselben Raster wie BookingService', () => {
    const service = readFileSync(
      path.resolve(backend, 'java/at/mci/meetingroombooking/booking/BookingService.java'),
      'utf8',
    );
    expect(service).toContain(`GRID = Duration.ofMinutes(${BOOKING_RULES.gridMinutes})`);
  });
});
