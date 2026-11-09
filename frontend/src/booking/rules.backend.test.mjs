// Die Buchungsregeln des Frontends (`booking/rules.ts`) sind ein Spiegel von `booking.*` in
// application.yml und `BookingService.GRID`, weil die API sie nicht liefert (INT-27, Frage an Josef
// bei INT-24). Dieser Test liest beide Dateien des Backends und fällt um, sobald dort ein Wert
// anders ist als hier. Ebenso Name und Werte des Headers `X-Simulated-Location` und die Meldungen
// zum Vorlauf (INT-29): Sie stehen in `SimulatedLocation`/`LeadTime`, in `booking/network.ts` und in
// beiden Ersatz-Backends; ändert sich der Name nur an einer Stelle, überhörte das echte Backend den
// Header (fehlt er, gilt „remote“), während Vitest und E2E grün blieben. Als .mjs, weil er mit Node
// von der Platte liest: die App-Typen kennen Node bewusst nicht (wie `index.css.test.mjs`).
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SIMULATED_LOCATION_HEADER, simulatedLocationValue } from '@/booking/network';
import { BOOKING_RULES } from '@/booking/rules';
import { INVALID_LOCATION_MESSAGE, leadTimeMessage } from '@/test/fakeApi';

const here = path.dirname(fileURLToPath(import.meta.url));
const backend = path.resolve(here, '../../../backend/src/main');
const bookingJava = path.resolve(backend, 'java/at/mci/meetingroombooking/booking');
const bookingTests = path.resolve(
  here,
  '../../../backend/src/test/java/at/mci/meetingroombooking/booking',
);
const fakeServer = readFileSync(path.resolve(here, '../../e2e/fake-api/server.cjs'), 'utf8');
// Die Meldung zum Vorlauf baut im Ersatz-Backend `booking-rules.cjs` (für `POST /bookings` und die
// Termine einer Serie, INT-94)
const fakeRules = createRequire(import.meta.url)(
  path.resolve(here, '../../e2e/fake-api/booking-rules.cjs'),
);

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
    // Serienbuchungen (INT-94): höchstens so viele Wochen ab dem ersten Termin
    expect(value('series-max-weeks')).toBe(BOOKING_RULES.seriesMaxWeeks);
  });

  it('rechnet mit demselben Raster wie BookingService', () => {
    const service = readFileSync(
      path.resolve(backend, 'java/at/mci/meetingroombooking/booking/BookingService.java'),
      'utf8',
    );
    expect(service).toContain(`GRID = Duration.ofMinutes(${BOOKING_RULES.gridMinutes})`);
  });
});

describe('Standort-Header und Meldungen zum Vorlauf wie im Backend (INT-29)', () => {
  const location = readFileSync(path.resolve(bookingJava, 'SimulatedLocation.java'), 'utf8');
  /** Wert einer String-Konstante aus `SimulatedLocation.java` (auch über zwei Zeilen). */
  const constant = (name) => {
    const match = new RegExp(`${name}\\s*=\\s*"([^"]*)"`).exec(location);
    expect(match, name).not.toBeNull();
    return match[1];
  };

  it('schickt den Header unter dem Namen und mit den Werten, die SimulatedLocation liest', () => {
    const header = constant('HEADER');
    const remote = constant('REMOTE_VALUE');
    expect(SIMULATED_LOCATION_HEADER).toBe(header);
    expect(simulatedLocationValue(null)).toBe(remote);
    expect(simulatedLocationValue('none')).toBe(remote);
    // `building:<id>` passt auf das Muster `SimulatedLocation.BUILDING`
    const pattern = /Pattern\.compile\("([^"]+)"\)/.exec(location);
    expect(pattern).not.toBeNull();
    expect(simulatedLocationValue(4)).toMatch(new RegExp(`^${pattern[1]}$`));
    // Das Ersatz-Backend liest denselben Header (Node liefert Namen klein) und denselben Wert
    expect(fakeServer).toContain(`const LOCATION_HEADER = '${header.toLowerCase()}';`);
    expect(fakeServer).toContain(`value === '${remote}'`);
  });

  it('meldet einen ungültigen Header mit demselben Satz', () => {
    const message = constant('INVALID_MESSAGE');
    expect(INVALID_LOCATION_MESSAGE).toBe(message);
    expect(fakeServer).toContain(`'${message}'`);
  });

  it('meldet einen zu frühen Beginn mit denselben Sätzen wie LeadTime', () => {
    const leadTime = readFileSync(path.resolve(bookingJava, 'LeadTime.java'), 'utf8');
    const leadTimeTest = readFileSync(path.resolve(bookingTests, 'LeadTimeTest.java'), 'utf8');
    // Die Bausteine der Sätze stehen im Backend; das Ersatz-Backend baut sie an einer Stelle
    expect(fakeServer).toContain('bookingRules.leadMessage(');
    for (const part of [
      'Im Netz von ',
      ' frühestens ',
      ' buchbar (',
      ' Gehzeit).',
      'Aus dem Netz eines anderen Gebäudes frühestens ',
      'Nicht im MCI-Netz frühestens ',
      ' Vorlauf).',
      '1 Minute',
      ' Minuten',
    ]) {
      expect(leadTime, part).toContain(part);
    }
    // Beide Ersatz-Backends rechnen die Fälle aus `LeadTimeTest` und kommen auf genau die Sätze,
    // die dort gegen `LeadTime.message` geprüft sind (Montag, 2. November 2026, Wien = UTC+1)
    const monday = (hour, minute, second = 0) =>
      new Date(Date.UTC(2026, 10, 2, hour - 1, minute, second));
    const cases = [
      ['remote', 60, monday(9, 50), monday(10, 30)],
      ['otherBuilding', 60, monday(9, 50), monday(10, 30)],
      ['walk', 4, monday(9, 50), monday(9, 45)],
      ['walk', 0, monday(9, 50), monday(9, 45)],
      ['walk', 1, monday(9, 59, 30), monday(10, 0)],
      ['remote', 1, monday(9, 59, 30), monday(10, 0)],
      ['remote', 60, monday(23, 30), monday(23, 45)],
    ];
    for (const [basis, minutes, now, start] of cases) {
      const vitest = leadTimeMessage(basis, minutes, 'MCI I', now, start);
      expect(leadTimeTest, vitest).toContain(`"${vitest}"`);
      expect(fakeRules.leadMessage(now, start, minutes, basis, 'MCI I')).toBe(vitest);
    }
  });
});
