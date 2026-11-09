// Das Ersatz-Backend für den Browser (`e2e/fake-api/server.cjs`) bindet Teile der API als eigene
// Module ein (Kalenderexport `calendar.cjs` seit INT-41; Türsystem, Push und weitere in ihren
// Branches). Jedes Modul liefert `routes` und `withBody`, die Handler, die einen JSON-Body lesen.
// server.cjs liest den Body nur für Handler in seiner Menge `withBody`: Fehlt dort ein
// `...modul.withBody`, bekommt ein neuer Handler still `body: null` statt der Daten, und das fällt
// erst im Browser auf. Dieser Test liest server.cjs als Text und prüft, dass jedes Modul, dessen
// Routen eingehängt sind, auch seine Handler mit Body weitergibt; nach jedem Merge für alle Module.
// Als .mjs, weil er mit Node von der Platte liest (wie `index.css.test.mjs`).
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const server = readFileSync(path.resolve(here, '../../e2e/fake-api/server.cjs'), 'utf8');

/** Die Module, deren Routen server.cjs einhängt (`...calendar.routes`). */
function modulesWithRoutes() {
  return [...server.matchAll(/\.\.\.(\w+)\.routes\b/g)].map((match) => match[1]);
}

/** Der Inhalt der Menge `const withBody = new Set([ … ]);`. */
function withBodySet() {
  const match = /const withBody = new Set\(\[([\s\S]*?)\]\);/.exec(server);
  expect(match, 'const withBody = new Set([ … ]) fehlt in server.cjs').not.toBeNull();
  return match[1];
}

describe('Ersatz-Backend: Module in server.cjs', () => {
  it('gibt für jedes Modul mit Routen auch dessen Handler mit Body weiter', () => {
    const modules = modulesWithRoutes();
    // Sonst prüfte der Test nichts: der Kalender (INT-41) hängt seine Routen so ein
    expect(modules).toContain('calendar');
    const set = withBodySet();
    for (const name of modules) {
      expect(set, `In withBody fehlt ...${name}.withBody`).toMatch(
        new RegExp(`\\.\\.\\.${name}\\.withBody\\b`),
      );
    }
  });
});
