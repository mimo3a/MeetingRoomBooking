// @vitest-environment node
import { ESLint } from 'eslint';

/*
 * Die ESLint-Sperre gegen Ortszeit (eslint.config.js) ist der wichtigste Schutz gegen Fehler wie
 * INT-58. Ihre Selektoren sind verwickelt; ein Tippfehler oder eine spätere Änderung schaltete sie
 * still ab. Dieser Test prüft sie an Beispielen: was gesperrt sein muss und was erlaubt bleibt.
 */

// Vitest läuft im Ordner frontend (npm test): dort liegt eslint.config.js
const eslint = new ESLint();

/** Regeln, die für `code` in einer Datei unter src/ anschlagen. */
async function rulesFor(code: string): Promise<string[]> {
  const [result] = await eslint.lintText(code, { filePath: 'src/probe.ts' });
  return (result?.messages ?? []).map((message) => message.ruleId ?? 'parse');
}

describe('ESLint-Sperre gegen Ortszeit', () => {
  // Der erste Lauf lädt Konfiguration und TypeScript-Parser; unter voller Last dauert das länger
  // als das Zeitlimit eines einzelnen Tests
  beforeAll(async () => {
    await eslint.lintText('export {};', { filePath: 'src/probe.ts' });
  }, 120_000);

  it.each([
    ['ein Getter in Ortszeit', 'export const h = new Date().getHours();'],
    ['ein Setter in Ortszeit', 'const d = new Date(); d.setHours(7); export { d };'],
    ['ein Konstruktor mit Jahr, Monat, Tag', 'export const d = new Date(2026, 9, 14);'],
    ['ein Datum ohne Zone als Text', "export const d = new Date('2026-10-14');"],
    ['Datum und Uhrzeit ohne Zone', "export const d = new Date('2026-10-14T09:00');"],
    [
      'zusammengesetzter Text (Bug INT-58)',
      'export const f = (day: string, time: string) => new Date(`${day}T${time}`);',
    ],
    ['Date.parse mit Text ohne Zone', "export const t = Date.parse('2026-10-14');"],
    ['Intl.DateTimeFormat mit new', 'export const f = new Intl.DateTimeFormat("de-AT");'],
    ['Intl.DateTimeFormat ohne new', 'export const f = Intl.DateTimeFormat("de-AT");'],
    ['toLocaleString', 'export const s = new Date().toLocaleString();'],
  ])('sperrt %s', async (_, code) => {
    const rules = await rulesFor(code);
    expect(rules.length, code).toBeGreaterThan(0);
    expect(rules.every((rule) => rule.startsWith('no-restricted'))).toBe(true);
  });

  it.each([
    ['ein Zeitpunkt der API (mit Z)', 'export const d = (value: string) => new Date(value);'],
    ['jetzt', 'export const now = new Date();'],
    ['ein Zeitpunkt aus Millisekunden', 'export const d = new Date(1_760_000_000_000);'],
    ['getTime', 'export const t = new Date().getTime();'],
  ])('erlaubt %s', async (_, code) => {
    expect(await rulesFor(code)).toEqual([]);
  });

  it('sperrt `window` als Variablenname (verdeckt das Fenster)', async () => {
    expect(
      await rulesFor('export const f = () => { const window = 1; return window; };'),
    ).toContain('id-denylist');
  });
});
