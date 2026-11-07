// Die Alternativvorschläge (INT-25) wählt das Backend aus (`AlternativeSelection`); beide
// Ersatz-Backends bilden die Auswahl nach (`e2e/fake-api/alternatives.cjs` für dev:fake und E2E,
// `src/test/fakeApi.ts` für Vitest). Dieser Test lässt beide auf genau die Fälle los, die
// `AlternativeSelectionTest` gegen das Backend prüft (`alternatives-cases.json`), und vergleicht
// Zahlen und Namen der Antwort mit dem Java-Code. Weicht eine Regel ab, wäre die Vorschau im Browser
// anders als gegen das echte Backend, während Vitest und E2E grün blieben. Als .mjs, weil er mit
// Node von der Platte liest (wie `rules.backend.test.mjs`).
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  BOOKING_RULES as FAKE_RULES,
  MAX_ALTERNATIVES_PER_GROUP,
  SIMILAR_SEATS,
  createFakeBookingApi,
  selectAlternatives as selectInVitestFake,
  users,
} from '@/test/fakeApi';

const here = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);
const fakeModule = require(path.resolve(here, '../../e2e/fake-api/alternatives.cjs'));
const { RULES: SERVER_RULES } = require(path.resolve(here, '../../e2e/fake-api/server.cjs'));
const bookingJava = path.resolve(
  here,
  '../../../backend/src/main/java/at/mci/meetingroombooking/booking',
);
const document = JSON.parse(
  readFileSync(
    path.resolve(here, '../../../backend/src/test/resources/booking/alternatives-cases.json'),
    'utf8',
  ),
);

const date = (text) => new Date(text);
const span = ({ start, end }) => ({ start: date(start), end: date(end) });

/** Ein Fall der Datei als Eingabe beider Ersatz-Backends (gleiche Form, `Date` statt Text). */
function input(test) {
  const building = /^building:(\d+)$/.exec(test.location);
  return {
    now: date(test.now),
    role: test.role,
    location: building ? Number(building[1]) : null,
    wish: { roomId: test.wish.roomId, ...span(test.wish) },
    rooms: test.rooms.map((room) => ({ ...room, busy: room.busy.map(span) })),
    own: test.own.map(span),
    tagNames: document.tagNames,
  };
}

/**
 * Vergleichbare Form: Zeiten als Text, Räume als ID mit Zeit; nennt der Fall `missingTags`, dazu
 * die fehlenden Tags je Raum.
 */
function shape(result, test) {
  const times = (option) => `${option.start.toISOString()}/${option.end.toISOString()}`;
  const rooms = [...result.otherRooms, ...result.largerRooms];
  return {
    sameRoom: result.sameRoom.map(times),
    otherRooms: result.otherRooms.map((option) => `${option.roomId} ${times(option)}`),
    largerRooms: result.largerRooms.map((option) => `${option.roomId} ${times(option)}`),
    ...(test.expected.missingTags
      ? {
          missingTags: Object.fromEntries(
            rooms.map((option) => [String(option.roomId), option.missingTags]),
          ),
        }
      : {}),
  };
}

function expected(test) {
  const wish = `${date(test.wish.start).toISOString()}/${date(test.wish.end).toISOString()}`;
  return {
    sameRoom: test.expected.sameRoom.map(
      (option) => `${date(option.start).toISOString()}/${date(option.end).toISOString()}`,
    ),
    otherRooms: test.expected.otherRooms.map((id) => `${id} ${wish}`),
    largerRooms: test.expected.largerRooms.map((id) => `${id} ${wish}`),
    ...(test.expected.missingTags ? { missingTags: test.expected.missingTags } : {}),
  };
}

describe('Alternativvorschläge wie im Backend (INT-25)', () => {
  it('hat Fälle für jede Kategorie', () => {
    expect(document.cases.length).toBeGreaterThanOrEqual(10);
  });

  describe.each(document.cases.map((test) => [test.name, test]))('%s', (_name, test) => {
    it('Ersatz-Backend für dev:fake und E2E (alternatives.cjs)', () => {
      expect(shape(fakeModule.selectAlternatives(input(test), SERVER_RULES), test)).toEqual(
        expected(test),
      );
    });

    it('Vitest-Ersatz (fakeApi.ts)', () => {
      expect(shape(selectInVitestFake(input(test)), test)).toEqual(expected(test));
    });
  });

  it('rechnet mit denselben Regeln wie die Fälle und das Backend', () => {
    const { rules } = document;
    for (const fake of [SERVER_RULES, FAKE_RULES]) {
      expect(fake.maxParallelPerUser).toBe(rules.maxParallelPerUser);
      expect(fake.maxDurationMinutes).toBe(rules.maxDurationMinutes);
      expect(fake.maxAdvanceDays).toBe(rules.maxAdvanceDays);
      expect(fake.minLeadMinutesRemote).toBe(rules.minLeadMinutesRemote);
    }
    // Die Datei rechnet mit den Standardwerten aus application.yml
    const yml = readFileSync(
      path.resolve(here, '../../../backend/src/main/resources/application.yml'),
      'utf8',
    );
    expect(yml).toContain(
      `max-parallel-per-user: \${BOOKING_MAX_PARALLEL_PER_USER:${rules.maxParallelPerUser}}`,
    );
    expect(yml).toContain(
      `min-lead-minutes-remote: \${BOOKING_MIN_LEAD_MINUTES_REMOTE:${rules.minLeadMinutesRemote}}`,
    );
  });

  it('nennt dieselbe Höchstzahl je Gruppe und denselben Spielraum bei den Plätzen', () => {
    const selection = readFileSync(path.resolve(bookingJava, 'AlternativeSelection.java'), 'utf8');
    const constant = (name) => {
      const match = new RegExp(`static final int ${name} = (\\d+);`).exec(selection);
      expect(match, name).not.toBeNull();
      return Number(match[1]);
    };
    expect(fakeModule.MAX_PER_GROUP).toBe(constant('MAX_PER_GROUP'));
    expect(MAX_ALTERNATIVES_PER_GROUP).toBe(constant('MAX_PER_GROUP'));
    expect(fakeModule.SIMILAR_SEATS).toBe(constant('SIMILAR_SEATS'));
    expect(SIMILAR_SEATS).toBe(constant('SIMILAR_SEATS'));
  });

  it('antwortet mit denselben Feldern wie BookingAlternatives', () => {
    // Ohne Text in Anführungszeichen: die Beschreibungen in @Schema enthalten selbst Klammern
    const dto = readFileSync(path.resolve(bookingJava, 'BookingAlternatives.java'), 'utf8').replace(
      /"(?:[^"\\]|\\.)*"/g,
      '""',
    );
    /** Namen der Komponenten eines Records `name(...)` in der Java-Datei. */
    const components = (record) => {
      const start = dto.indexOf(`record ${record}(`);
      expect(start, record).toBeGreaterThanOrEqual(0);
      const body = dto.slice(start + `record ${record}(`.length, dto.indexOf(') {', start));
      return [
        ...body.replace(/@Schema\([^)]*\)/g, '').matchAll(/\b[\w<>]+\s+(\w+)\s*(?:,|$)/g),
      ].map((match) => match[1]);
    };
    expect(components('BookingAlternatives')).toEqual(['sameRoom', 'otherRooms', 'largerRooms']);
    expect(components('TimeOption')).toEqual(['start', 'end']);
    const room = components('RoomOption');
    expect(room).toEqual([
      'roomId',
      'roomName',
      'buildingName',
      'seats',
      'walkMinutes',
      'missingTags',
      'start',
      'end',
    ]);
    // Beide Ersatz-Backends liefern genau diese Felder je Raum
    const test = document.cases.find((candidate) => candidate.expected.largerRooms.length > 0);
    expect(
      Object.keys(fakeModule.selectAlternatives(input(test), SERVER_RULES).largerRooms[0]),
    ).toEqual(room);
    expect(Object.keys(selectInVitestFake(input(test)).largerRooms[0])).toEqual(room);
  });

  describe('Raum-ID über Long.MAX_VALUE: 400 wie Long.parseLong, nicht 404 (Prüfung L5)', () => {
    const query = (roomId) =>
      new URLSearchParams({
        roomId,
        start: '2026-11-09T09:00:00Z',
        end: '2026-11-09T10:00:00Z',
      });
    const tooLarge = '9223372036854775808';
    const largest = '9223372036854775807';

    it('Ersatz-Backend für dev:fake und E2E (alternatives.cjs)', () => {
      class Problem {
        constructor(status, detail) {
          this.status = status;
          this.detail = detail;
        }
      }
      const { routes } = fakeModule.createAlternatives({
        Problem,
        invalidField: (field, message) => new Problem(400, { [field]: message }),
        simulatedLocation: () => null,
        locationHeader: 'x-simulated-location',
        RULES: SERVER_RULES,
        roomById: () => undefined,
      });
      const [, , , route] = routes[0];
      const answer = (roomId) => {
        try {
          route({ params: query(roomId), user: { role: 'USER' }, headers: {} });
        } catch (problem) {
          return problem;
        }
        throw new Error('keine Ablehnung');
      };
      expect(answer(tooLarge)).toEqual(
        new Problem(400, { roomId: 'Raum muss eine ganze Zahl größer als 0 sein.' }),
      );
      expect(answer(largest).status).toBe(404);
    });

    it('Vitest-Ersatz (fakeApi.ts)', async () => {
      const { handle } = createFakeBookingApi();
      const answer = (roomId) =>
        handle({
          url: new URL(`http://localhost/api/v1/bookings/alternatives?${query(roomId)}`),
          init: {},
          headers: new Headers({ Authorization: `Bearer token-${users.USER.id}` }),
        });
      const rejected = await answer(tooLarge);
      expect(rejected.status).toBe(400);
      expect((await rejected.json()).errors).toEqual({
        roomId: 'Raum muss eine ganze Zahl größer als 0 sein.',
      });
      expect((await answer(largest)).status).toBe(404);
    });
  });
});
