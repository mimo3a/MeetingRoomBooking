// Prüft die Kontraste der Design-Tokens aus src/index.css (helle und dunkle Palette) nach WCAG 2.2.
// Aufruf: npm run check:contrast  (schreibt die Tabellen nach stdout; Exit-Code 1 bei Verstößen)
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const cssPath = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../src/index.css');
const css = readFileSync(cssPath, 'utf8');

// Rumpf der ersten Regel mit genau diesem Selektor. Die Token-Blöcke enthalten keine
// geschachtelten Klammern, deshalb reicht die nächste schließende Klammer.
const block = (selector) => {
  const start = css.indexOf(`${selector} {`);
  if (start === -1) throw new Error(`Selektor in index.css nicht gefunden: ${selector}`);
  return css.slice(start, css.indexOf('}', start));
};
const parseVars = (text) =>
  Object.fromEntries(
    [...text.matchAll(/--([a-z0-9-]+):\s*(#[0-9a-f]{6})\s*;/gi)].map((m) => [
      m[1],
      m[2].toLowerCase(),
    ]),
  );
const light = parseVars(block(':root'));
// Wie in der Kaskade: was die dunkle Palette nicht überschreibt, behält den Wert von :root.
const dark = { ...light, ...parseVars(block(":root[data-theme='dark']")) };

// Die Schraffur für „reserviert“ legt Streifen in ink mit diesem Anteil über reserved-solid.
// Der Anteil steht nur in index.css (@utility hatch); hier wird die Mischfarbe daraus berechnet.
const hatchShare =
  Number(css.match(/@utility hatch \{[^}]*color-mix\(in srgb, var\(--ink\) (\d+)%/)?.[1]) / 100;
if (!hatchShare) throw new Error('Anteil der Schraffur in @utility hatch nicht gefunden');
const channels = (hex) =>
  hex
    .slice(1)
    .match(/../g)
    .map((h) => parseInt(h, 16));
const over = (fg, bg, share) => {
  const [f, b] = [channels(fg), channels(bg)];
  const mixed = f.map((v, i) => Math.round(v * share + b[i] * (1 - share)));
  return `#${mixed.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
};
const HATCH = 'Schraffur';
for (const palette of [light, dark]) {
  palette[HATCH] = over(palette.ink, palette['reserved-solid'], hatchShare);
}

// Stufen der Heatmap „Stoßzeiten“ (Statistik): ink mit dem Anteil aus `@utility heat-N` über
// surface. Die Mischfarbe heißt hier wie die Klasse.
const heatShares = Object.fromEntries(
  [
    ...css.matchAll(
      /@utility (heat-\d) \{[^}]*color-mix\(in srgb, var\(--ink\) (\d+)%, var\(--surface\)\)/g,
    ),
  ].map((m) => [m[1], Number(m[2]) / 100]),
);
if (Object.keys(heatShares).length !== 4) {
  throw new Error('Stufen heat-1 bis heat-4 in index.css nicht gefunden');
}
for (const palette of [light, dark]) {
  for (const [name, share] of Object.entries(heatShares)) {
    palette[name] = over(palette.ink, palette.surface, share);
  }
}

const lum = (hex) => {
  const [r, g, b] = channels(hex)
    .map((v) => v / 255)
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
  ['ink-3', 'surface-2', 4.5, 'Gedämpfter Text auf ruhiger Fläche'],
  ['ink', 'surface-2', 4.5, 'Text auf ruhiger oder gedrückter Fläche'],
  ['ink-2', 'surface-2', 4.5, 'Sekundärtext auf ruhiger oder gedrückter Fläche'],
  ['accent', 'surface', 4.5, 'Links und Akzenttext auf Fläche'],
  ['accent', 'canvas', 4.5, 'Akzenttext auf Seitenhintergrund'],
  ['on-accent', 'accent', 4.5, 'Text auf Primär-Schaltfläche'],
  ['on-accent', 'accent-hover', 4.5, 'Text auf Primär-Schaltfläche (Hover, gedrückt)'],
  ['accent', 'accent-soft', 4.5, 'Akzenttext auf Akzentfläche (Auswahl)'],
  ['ink', 'accent-soft', 4.5, 'Text auf Akzentfläche (Auswahl)'],
  ['surface', 'ink', 4.5, 'Text auf gewähltem Umschalter'],
  ['danger', 'surface', 4.5, 'Fehlertext und Gefahr-Schaltfläche auf Fläche'],
  ['danger', 'danger-soft', 4.5, 'Gefahr-Schaltfläche (Hover, gedrückt)'],
  ['ink', 'danger-soft', 4.5, 'Text im Fehlerhinweis'],
  ['on-danger', 'danger', 4.5, 'Heller Text auf Rot'],
  ['on-danger', 'danger-hover', 4.5, 'Heller Text auf dunklerem Rot'],
  ['free', 'surface', 4.5, 'Status frei: Wort auf Fläche'],
  ['reserved', 'surface', 4.5, 'Status reserviert: Wort auf Fläche'],
  ['occupied', 'surface', 4.5, 'Status belegt: Wort auf Fläche'],
  ['free', 'canvas', 4.5, 'Status frei: Wort auf Seitenhintergrund'],
  ['reserved', 'canvas', 4.5, 'Status reserviert: Wort auf Seitenhintergrund'],
  ['occupied', 'canvas', 4.5, 'Status belegt: Wort auf Seitenhintergrund'],
  ['free', 'surface-2', 4.5, 'Status frei: Wort auf ruhiger Fläche'],
  ['reserved', 'surface-2', 4.5, 'Status reserviert: Wort auf ruhiger Fläche'],
  ['occupied', 'surface-2', 4.5, 'Status belegt: Wort auf ruhiger Fläche'],
  ['reserved', 'reserved-soft', 4.5, 'Status reserviert: Wort auf getönter Statusfläche'],
  ['occupied', 'occupied-soft', 4.5, 'Status belegt: Wort auf getönter Statusfläche'],
  ['ink', 'free-soft', 4.5, 'Text auf getönter Statusfläche frei'],
  ['ink', 'reserved-soft', 4.5, 'Text auf getönter Statusfläche reserviert'],
  ['ink', 'occupied-soft', 4.5, 'Text auf getönter Statusfläche belegt'],
  ['on-accent', 'free', 4.5, 'Heller Text auf Grün'],
  ['on-accent', 'free-solid', 4.5, 'Heller Text auf Block frei'],
  ['on-accent', 'occupied', 4.5, 'Heller Text auf Rot (Status belegt)'],
  ['on-accent', 'occupied-solid', 4.5, 'Heller Text auf Block belegt'],
  ['ink', 'reserved-solid', 4.5, 'Text auf Block reserviert'],
  ['ink', 'past', 4.5, 'Text auf vergangenem Block'],
  ['line-strong', 'surface', 3, 'Rahmen von Feldern und Schaltflächen (UI-Komponente)'],
  ['line-strong', 'canvas', 3, 'Rahmen von Feldern und Schaltflächen auf Seitenhintergrund'],
  ['ink-3', 'surface-2', 3, 'Rahmen um eine ruhige Fläche (gedrückt, nur lesbar)'],
  ['free-solid', 'surface', 3, 'Statuszeichen frei (grafisches Objekt)'],
  ['occupied-solid', 'surface', 3, 'Statuszeichen belegt (grafisches Objekt)'],
  ['occupied-solid', 'surface-2', 3, 'Tagesleiste: Block belegt'],
  ['accent', 'surface-2', 3, 'Tagesleiste: eigene Buchung und Jetzt-Linie'],
  [HATCH, 'surface-2', 3, 'Tagesleiste: Block reserviert, Streifen der Schraffur'],
  [HATCH, 'surface', 3, 'Legende: reserviert, Streifen der Schraffur'],
  ['ink-3', 'surface-2', 3, 'Zeitplan: Punkte „noch nicht buchbar“ (`lead-dots`, Vorlauf)'],
  // Türanzeige (/display): Ampel als Fläche über die ganze Breite, Wort, Zeit, Hinweis und
  // Statuszeichen in derselben Farbe darauf. Gleiche Paare wie die Blöcke, hier ausdrücklich
  // für Text in jeder Größe.
  ['on-accent', 'free-solid', 4.5, 'Türanzeige frei: Text und Zeichen auf grüner Fläche'],
  ['ink', 'reserved-solid', 4.5, 'Türanzeige reserviert: Text und Zeichen auf gelber Fläche'],
  ['on-accent', 'occupied-solid', 4.5, 'Türanzeige belegt: Text und Zeichen auf roter Fläche'],
  ['surface', 'ink', 4.5, 'Türanzeige geschlossen: Text und Zeichen auf dunkler Fläche'],
  // Statistik (INT-40): Balken und Linie als grafische Objekte, Zahlen in den Stufen der Heatmap
  ['ink-2', 'surface', 3, 'Statistik: Balken der Auslastung'],
  ['ink', 'surface', 3, 'Statistik: Linie und Punkte der Buchungen'],
  ['ink', 'heat-1', 4.5, 'Stoßzeiten: Zahl auf Stufe 1'],
  ['ink', 'heat-2', 4.5, 'Stoßzeiten: Zahl auf Stufe 2'],
  ['surface', 'heat-3', 4.5, 'Stoßzeiten: Zahl auf Stufe 3'],
  ['surface', 'heat-4', 4.5, 'Stoßzeiten: Zahl auf Stufe 4'],
  ['focus', 'canvas', 3, 'Fokusring auf Seitenhintergrund'],
  ['focus', 'surface', 3, 'Fokusring auf Fläche'],
  ['focus', 'surface-2', 3, 'Fokusring auf ruhiger Fläche'],
];

// Kombinationen, die mit den Werten des Entwurfs den Mindestwert nicht erreichen. Sie zählen nicht
// als Verstoß, weil die Gestaltung sie nicht verwendet oder sie keine Information tragen. Die
// Tabelle hält fest, warum, damit niemand sie versehentlich einsetzt.
// [Vordergrund, Hintergrund, Mindestwert, Regel]
const excluded = [
  [
    'free',
    'free-soft',
    4.5,
    'Nicht verwenden. Das Statuswort steht auf Weiß oder der ruhigen Fläche; auf getönten Statusflächen steht Text in `ink`.',
  ],
  [
    'line-strong',
    'surface-2',
    3,
    'Nicht verwenden. Felder und umrandete Schaltflächen stehen auf Weiß. Ist ihre eigene Fläche ruhig (gedrückt, nur lesbar), wird der Rahmen `ink-3`.',
  ],
  [
    'reserved-solid',
    'surface-2',
    3,
    'Nie ohne Schraffur. Reserviert trägt immer die Streifen (oben geprüft) und seinen Namen.',
  ],
  [
    'past',
    'surface-2',
    3,
    'Bewusst leise: Eine vergangene Buchung braucht niemand zum Handeln; ihre Zeit steht im Namen des Blocks.',
  ],
  ['brand', 'surface', 3, 'Schmuck: Markenlinie und Punkt der Marke tragen keine Information.'],
  ['line', 'surface', 3, 'Schmuck: Haarlinien trennen nur. Bedienelemente bekommen `line-strong`.'],
  [
    'heat-1',
    'surface',
    3,
    'Bewusst leise: Die Stufe hilft nur beim Überblick, den Wert trägt die Zahl in der Zelle (Stoßzeiten).',
  ],
];

const token = (name) => {
  if (name === HATCH) return `${hatchShare * 100} % \`ink\` über \`reserved-solid\``;
  if (name in heatShares)
    return `${Math.round(heatShares[name] * 100)} % \`ink\` über \`surface\` (\`${name}\`)`;
  return `\`${name}\``;
};
const cell = (value, min) => `${value.toFixed(2)}:1${value < min ? ' ✗' : ''}`;

let failed = 0;
const rows = [];
for (const [fg, bg, min, use] of pairs) {
  const l = ratio(light[fg], light[bg]);
  const d = ratio(dark[fg], dark[bg]);
  if (l < min || d < min) failed++;
  rows.push(
    `| ${use} | ${token(fg)} auf ${token(bg)} | ${min}:1 | ${cell(l, min)} | ${cell(d, min)} |`,
  );
}

console.log('| Verwendung | Token-Paar | Mindestwert | Hell | Dunkel |');
console.log('|---|---|---|---|---|');
console.log(rows.join('\n'));
console.log('');
console.log(
  failed ? `${failed} Paar(e) unter dem Mindestwert.` : 'Alle Paare erfüllen den Mindestwert.',
);
console.log('');
console.log('| Token-Paar | Wäre nötig | Hell | Dunkel | Regel |');
console.log('|---|---|---|---|---|');
for (const [fg, bg, min, rule] of excluded) {
  const l = ratio(light[fg], light[bg]);
  const d = ratio(dark[fg], dark[bg]);
  console.log(
    `| ${token(fg)} auf ${token(bg)} | ${min}:1 | ${l.toFixed(2)}:1 | ${d.toFixed(2)}:1 | ${rule} |`,
  );
}
process.exit(failed ? 1 : 0);
