// Die Grundlage der Gestaltung „Leitsystem“, als Text geprüft. Die Komponententests laden kein CSS
// (vite.config.ts: `css: false`), und `npm run check:contrast` prüft nur Verhältnisse: Ohne diese
// Datei fiele es keinem Test auf, wenn die App wieder dem Dunkelmodus des Systems folgte, das
// MCI-Blau ein anderes würde oder ein weiterer Zeichensatz in den Build käme.
// Als .mjs, weil die Datei mit Node von der Platte liest: die App-Typen kennen Node bewusst nicht,
// und ein CSS-Import käme in den Tests leer an.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const cssPath = path.resolve(path.dirname(fileURLToPath(import.meta.url)), 'index.css');
const css = readFileSync(cssPath, 'utf8');

/** Rumpf der ersten Regel mit genau diesem Selektor (die Token-Blöcke sind nicht geschachtelt). */
function block(selector) {
  const start = css.indexOf(`${selector} {`);
  expect(start, `Selektor fehlt: ${selector}`).toBeGreaterThanOrEqual(0);
  return css.slice(start, css.indexOf('}', start));
}

function tokens(selector) {
  return Object.fromEntries(
    [...block(selector).matchAll(/--([a-z0-9-]+):\s*(#[0-9a-f]{6})\s*;/gi)].map((match) => [
      match[1],
      match[2].toLowerCase(),
    ]),
  );
}

describe('index.css', () => {
  it('ist für alle hell und folgt dem Dunkelmodus des Betriebssystems nicht', () => {
    expect(css).not.toMatch(/prefers-color-scheme/);
    expect(block(':root')).toMatch(/color-scheme:\s*light/);
    // `dark:` hängt am Attribut, nicht an einer Media Query
    expect(css).toMatch(/@custom-variant dark \(&:where\(\[data-theme='dark'\]/);
  });

  it('trägt in der hellen Palette die Werte des Entwurfs', () => {
    expect(tokens(':root')).toEqual({
      canvas: '#ffffff',
      surface: '#ffffff',
      'surface-2': '#f6f7f8',
      line: '#dfe4ea',
      'line-strong': '#8693a3',
      ink: '#10202f',
      'ink-2': '#4a5868',
      'ink-3': '#5f6d7e',
      accent: '#004983',
      'accent-hover': '#003a69',
      'accent-soft': '#e4f0fb',
      'on-accent': '#ffffff',
      brand: '#f49b00',
      danger: '#c22f3a',
      'danger-hover': '#a3252f',
      'danger-soft': '#fbe3e5',
      'on-danger': '#ffffff',
      free: '#1b7f4b',
      'free-soft': '#e3f3ea',
      'free-solid': '#1b7f4b',
      reserved: '#9a5b00',
      'reserved-soft': '#fcf1cf',
      'reserved-solid': '#f2b705',
      occupied: '#c22f3a',
      'occupied-soft': '#fbe3e5',
      'occupied-solid': '#c22f3a',
      past: '#b9c2cc',
      focus: '#004983',
    });
  });

  it('hält für jeden Farbnamen der hellen Palette einen dunklen Wert bereit, außer für die Marke', () => {
    const light = Object.keys(tokens(':root'));
    const dark = Object.keys(tokens(":root[data-theme='dark']"));

    // Das MCI-Orange bleibt in beiden Paletten dasselbe
    expect(light.filter((name) => !dark.includes(name))).toEqual(['brand']);
    expect(dark.filter((name) => !light.includes(name))).toEqual([]);
  });

  it('lädt Noto Sans in latin und kyrillisch, mit Breiten-Achse für die Schildstimme', () => {
    const faces = css.match(/@font-face\s*\{[^}]*\}/g) ?? [];

    expect(faces).toHaveLength(4);
    expect(faces.map((face) => face.match(/noto-sans-([a-z-]+)-wdth-normal\.woff2/)?.[1])).toEqual([
      'latin-ext',
      'latin',
      'cyrillic-ext',
      'cyrillic',
    ]);
    for (const face of faces) {
      expect(face).toMatch(/font-family:\s*'Noto Sans Variable'/);
      expect(face).toMatch(/font-stretch:\s*62\.5%\s+100%/);
    }
  });

  it('setzt die Schildstimme schmal, fett und mit tabellarischen Ziffern', () => {
    const schild = block('@utility schild');

    expect(schild).toMatch(/font-stretch:\s*75%/);
    expect(schild).toMatch(/font-weight:\s*700/);
    expect(schild).toMatch(/line-height:\s*1;/);
    expect(schild).toMatch(/letter-spacing:\s*0/);
    expect(schild).toMatch(/font-variant-numeric:\s*tabular-nums/);
  });

  // Eine CSS-Regel schlägt das SVG-Attribut: mit `.lucide` allein gälte kein eigenes strokeWidth mehr
  it('ersetzt bei Icons nur die Strichstärke der Bibliothek, nicht eine eigens gesetzte', () => {
    expect(css).toMatch(/\.lucide\[stroke-width='2'\]\s*\{\s*stroke-width:\s*1\.75;/);
    expect(css).not.toMatch(/\.lucide\s*\{/);
  });
});
