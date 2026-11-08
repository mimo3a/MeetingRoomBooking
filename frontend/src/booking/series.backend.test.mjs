// Serienbuchungen (INT-93, INT-94): Plan, Prüfung der Anfrage und Status je Termin rechnet das
// Backend (`SeriesPlan`, `SeriesRules`); beide Ersatz-Backends bilden das nach
// (`e2e/fake-api/series.cjs` für dev:fake und E2E, `src/test/fakeSeriesApi.ts` für Vitest), und
// der Buchungsdialog rechnet Plan und Enddatum selbst (`booking/series.ts`, Hinweis und Fehler an
// „Bis“). Dieser Test lässt alle drei auf die gemeinsamen Fälle los, die das Backend prüft
// (`backend/src/test/resources/booking/series-cases.json`), wie `alternatives.backend.test.mjs`.
// Weicht eine Regel ab, zeigte die Vorschau im Browser etwas anderes als gegen das echte Backend,
// während Vitest und E2E grün blieben. Als .mjs, weil er mit Node von der Platte liest.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { BOOKING_RULES } from '@/booking/rules';
import { latestUntil, seriesPlan, untilProblem } from '@/booking/series';
import { BOOKING_RULES as VITEST_RULES } from '@/test/fakeApi';
import { evaluateSeries as evaluateInVitestFake } from '@/test/fakeSeriesApi';

const here = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);
const fakeModule = require(path.resolve(here, '../../e2e/fake-api/series.cjs'));
const { RULES: SERVER_RULES } = require(path.resolve(here, '../../e2e/fake-api/server.cjs'));
const document = JSON.parse(
  readFileSync(
    path.resolve(here, '../../../backend/src/test/resources/booking/series-cases.json'),
    'utf8',
  ),
);

const date = (text) => new Date(text);
const span = ({ start, end }) => ({ start: date(start), end: date(end) });
/** Zeitpunkt wie Jackson `Instant` ohne Millisekunden: „2026-11-10T09:00:00Z“. */
const text = (value) => value.toISOString().replace('.000Z', 'Z');

/** Ein Fall der Datei als Eingabe beider Ersatz-Backends (`Date` statt Text). */
function input(test) {
  const building = /^building:(\d+)$/.exec(test.location);
  return {
    now: date(test.now),
    location: building ? Number(building[1]) : null,
    request: { ...test.request, ...span(test.request) },
    room: test.room,
    busy: test.busy.map(span),
    own: test.own.map(span),
  };
}

/** Vergleichbare Form: der Fehler oder jeder Termin mit Zeiten als Text. */
function shape(result) {
  if (result.error) return { error: { field: result.error.field, message: result.error.message } };
  return {
    occurrences: result.occurrences.map((occurrence) => ({
      number: occurrence.number,
      start: text(occurrence.start),
      end: text(occurrence.end),
      status: occurrence.status,
      ...(occurrence.reason ? { reason: occurrence.reason, message: occurrence.message } : {}),
    })),
  };
}

describe('Serienbuchungen wie im Backend (INT-93, INT-94)', () => {
  it('hat Fälle für jede Regel', () => {
    expect(document.cases.length).toBeGreaterThanOrEqual(18);
    const reasons = new Set(
      document.cases.flatMap((test) =>
        (test.expected.occurrences ?? []).map((occurrence) => occurrence.reason),
      ),
    );
    for (const reason of ['ROOM_TAKEN', 'LIMIT_REACHED', 'LEAD_TIME', 'CLOSED', 'OPENING_HOURS']) {
      expect(reasons, reason).toContain(reason);
    }
  });

  describe.each(document.cases.map((test) => [test.name, test]))('%s', (_name, test) => {
    it('Ersatz-Backend für dev:fake und E2E (series.cjs)', () => {
      expect(shape(fakeModule.evaluateSeries(input(test), SERVER_RULES))).toEqual(test.expected);
    });

    it('Vitest-Ersatz (fakeSeriesApi.ts)', () => {
      expect(shape(evaluateInVitestFake(input(test)))).toEqual(test.expected);
    });

    // Der Dialog rechnet Plan und Enddatum selbst (Hinweis „16 Termine, dienstags …“, Fehler an
    // „Bis“); die übrigen Fehler sagt er in eigenen Worten an Datum, Beginn und Ende
    if (test.expected.occurrences) {
      it('Plan im Buchungsdialog (booking/series.ts)', () => {
        const { start, end } = span(test.request);
        const plan = seriesPlan({
          start,
          end,
          rhythm: test.request.rhythm,
          until: test.request.until,
        });
        expect(
          plan.map((entry) => ({
            number: entry.number,
            start: text(entry.start),
            end: text(entry.end),
          })),
        ).toEqual(
          test.expected.occurrences.map(({ number, start: from, end: to }) => ({
            number,
            start: from,
            end: to,
          })),
        );
      });
    }
    if (test.expected.error?.field === 'until') {
      it('Fehler an „Bis“ im Buchungsdialog (booking/series.ts)', () => {
        const { start, end } = span(test.request);
        expect(
          untilProblem({ start, end, rhythm: test.request.rhythm, until: test.request.until }),
        ).toBe(test.expected.error.message);
      });
    }
  });

  it('spätestes Enddatum: erster Tag + 111 Tage (Montag, 1. März 2027 ab Dienstag, 10. November)', () => {
    expect(latestUntil(date('2026-11-10T09:00:00Z'))).toBe('2027-03-01');
    // 00:30 in Wien ist 23:30Z am Vortag: es zählt der Wiener Tag
    expect(latestUntil(date('2026-11-09T23:30:00Z'))).toBe('2027-03-01');
  });

  it('rechnet mit denselben Regeln wie die Fälle, das Backend und der Dialog', () => {
    const { rules } = document;
    for (const fake of [SERVER_RULES, VITEST_RULES, BOOKING_RULES]) {
      expect(fake.seriesMaxWeeks).toBe(rules.seriesMaxWeeks);
      expect(fake.maxParallelPerUser).toBe(rules.maxParallelPerUser);
      expect(fake.maxDurationMinutes).toBe(rules.maxDurationMinutes);
      expect(fake.maxAdvanceDays).toBe(rules.maxAdvanceDays);
      expect(fake.minLeadMinutesRemote).toBe(rules.minLeadMinutesRemote);
    }
    expect(BOOKING_RULES.gridMinutes).toBe(rules.gridMinutes);
    // Die Datei rechnet mit dem Standardwert aus application.yml
    const yml = readFileSync(
      path.resolve(here, '../../../backend/src/main/resources/application.yml'),
      'utf8',
    );
    expect(yml).toContain(`series-max-weeks: \${BOOKING_SERIES_MAX_WEEKS:${rules.seriesMaxWeeks}}`);
  });
});
