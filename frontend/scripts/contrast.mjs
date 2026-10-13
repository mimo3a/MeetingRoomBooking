// Prüft die Kontraste der Design-Tokens aus src/index.css (hell und dunkel) nach WCAG 2.2.
// Aufruf: npm run check:contrast  (schreibt die Tabelle nach stdout; Exit-Code 1 bei Verstößen)
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const cssPath = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../src/index.css');
const css = readFileSync(cssPath, 'utf8');
const darkStart = css.indexOf('@media (prefers-color-scheme: dark)');
const parseVars = (block) =>
  Object.fromEntries(
    [...block.matchAll(/--([a-z0-9-]+):\s*(#[0-9a-f]{6})\s*;/gi)].map((m) => [
      m[1],
      m[2].toLowerCase(),
    ]),
  );
const light = parseVars(css.slice(0, darkStart));
const dark = parseVars(css.slice(darkStart, css.indexOf('@theme inline {')));

const lum = (hex) => {
  const [r, g, b] = hex
    .slice(1)
    .match(/../g)
    .map((h) => parseInt(h, 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a, b) => {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

// [Vordergrund, Hintergrund, Mindestwert, Verwendung]
const pairs = [
  ['ink', 'canvas', 4.5, 'Text auf Seitenhintergrund'],
  ['ink', 'surface', 4.5, 'Text auf Fläche'],
  ['ink-2', 'surface', 4.5, 'Sekundärtext auf Fläche'],
  ['ink-2', 'canvas', 4.5, 'Sekundärtext auf Seitenhintergrund'],
  ['ink-3', 'surface', 4.5, 'Gedämpfter Text auf Fläche'],
  ['ink-3', 'canvas', 4.5, 'Gedämpfter Text auf Seitenhintergrund'],
  ['ink-3', 'surface-2', 4.5, 'Gedämpfter Text auf vertiefter Fläche'],
  ['ink', 'surface-2', 4.5, 'Text auf gedrückter oder vertiefter Fläche'],
  ['ink-2', 'surface-2', 4.5, 'Sekundärtext auf gedrückter oder vertiefter Fläche'],
  ['accent', 'surface', 4.5, 'Links und Akzenttext auf Fläche'],
  ['accent', 'canvas', 4.5, 'Akzenttext auf Seitenhintergrund'],
  ['on-accent', 'accent', 4.5, 'Text auf Primär-Schaltfläche'],
  ['on-accent', 'accent-hover', 4.5, 'Text auf Primär-Schaltfläche (Hover, gedrückt)'],
  ['accent', 'accent-soft', 4.5, 'Akzenttext auf Akzentfläche (Auswahl)'],
  ['danger', 'surface', 4.5, 'Fehlertext auf Fläche'],
  ['danger', 'danger-soft', 4.5, 'Fehlertext auf Fehlerfläche'],
  ['on-danger', 'danger', 4.5, 'Text auf Gefahr-Schaltfläche'],
  ['on-danger', 'danger-hover', 4.5, 'Text auf Gefahr-Schaltfläche (Hover, gedrückt)'],
  ['free', 'free-soft', 4.5, 'Status frei: Text auf Statusfläche'],
  ['reserved', 'reserved-soft', 4.5, 'Status reserviert: Text auf Statusfläche'],
  ['occupied', 'occupied-soft', 4.5, 'Status belegt: Text auf Statusfläche'],
  ['free', 'surface', 4.5, 'Status frei: Text auf Fläche'],
  ['reserved', 'surface', 4.5, 'Status reserviert: Text auf Fläche'],
  ['occupied', 'surface', 4.5, 'Status belegt: Text auf Fläche'],
  ['line-strong', 'surface', 3, 'Rahmen von Eingabefeldern (UI-Komponente)'],
  ['line-strong', 'surface-2', 3, 'Rahmen auf gedrückter oder vertiefter Fläche (UI-Komponente)'],
  ['free-solid', 'surface', 3, 'Statusbalken frei (grafisches Objekt)'],
  ['reserved-solid', 'surface', 3, 'Statusbalken reserviert (grafisches Objekt)'],
  ['occupied-solid', 'surface', 3, 'Statusbalken belegt (grafisches Objekt)'],
  ['focus', 'canvas', 3, 'Fokusring auf Seitenhintergrund'],
  ['focus', 'surface', 3, 'Fokusring auf Fläche'],
];

let failed = 0;
const rows = [];
for (const [fg, bg, min, use] of pairs) {
  const l = ratio(light[fg], light[bg]);
  const d = ratio(dark[fg], dark[bg]);
  if (l < min || d < min) failed++;
  const mark = (v) => `${v.toFixed(2)}:1${v < min ? ' ✗' : ''}`;
  rows.push(`| ${use} | \`${fg}\` auf \`${bg}\` | ${min}:1 | ${mark(l)} | ${mark(d)} |`);
}

console.log('| Verwendung | Token-Paar | Mindestwert | Hell | Dunkel |');
console.log('|---|---|---|---|---|');
console.log(rows.join('\n'));
console.log('');
console.log(
  failed ? `${failed} Paar(e) unter dem Mindestwert.` : 'Alle Paare erfüllen den Mindestwert.',
);
process.exit(failed ? 1 : 0);
