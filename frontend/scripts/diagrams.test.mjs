// Die Diagramme in docs/diagrams (INT-91) sind Bilder, die aus Mermaid-Quellen erzeugt werden
// (`render-diagrams.mjs`). Ändert jemand eine Quelle und vergisst das Neuerzeugen, zeigen Folien,
// Bericht und Manual etwas anderes als die Quelle; dieser Test fällt dann um. Er prüft außerdem
// Format, Lesbarkeit am Beamer (kleinste Schrift), Barrierefreiheit (Titel und Beschreibung),
// Farben aus der hellen Palette und die Links der Dokumente auf die Bilder. Als .mjs, weil er mit Node von der Platte liest (wie
// `src/index.css.test.mjs`).
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import {
  diagramDir,
  frame16x9,
  FRAME,
  hexColors,
  MAX_SCALE,
  MIN_FONT_PX,
  normalizeSource,
  pngSize,
  repo,
  sourceHash,
  svgSmallestFont,
  svgSourceHash,
} from './diagrams.mjs';

const sources = readdirSync(diagramDir)
  .filter((name) => name.endsWith('.mmd'))
  .map((name) => name.replace(/\.mmd$/, ''))
  .sort();

const read = (file) => readFileSync(path.join(diagramDir, file), 'utf8');

/** Farben der hellen Palette (`:root` in index.css). */
function lightPalette() {
  const css = readFileSync(path.join(repo, 'frontend/src/index.css'), 'utf8');
  const start = css.indexOf(':root {');
  const body = css.slice(start, css.indexOf('}', start));
  return new Set(
    [...body.matchAll(/--[a-z0-9-]+:\s*(#[0-9a-f]{6})\s*;/gi)].map((m) => m[1].toLowerCase()),
  );
}

/** Ziele von Bildern und Links in einem Markdown-Text, ohne Adressen im Netz und Sprungmarken. */
function localTargets(markdown) {
  return [...markdown.matchAll(/\]\(([^)\s]+)\)/g)]
    .map((match) => match[1].split('#')[0])
    .filter((target) => target && !/^[a-z]+:/i.test(target));
}

describe('Diagramme in docs/diagrams', () => {
  it('gibt es überhaupt, je Rolle ein Anwendungsfall-Diagramm und je Zugangsart ein Ablauf', () => {
    expect(sources).toEqual(
      expect.arrayContaining([
        'use-cases-admin',
        'use-cases-mitarbeitende',
        'use-cases-studierende',
        'ablauf-digital',
        'ablauf-schluesselbox',
        'ablauf-offen',
        'datenfluss',
      ]),
    );
  });

  it.each(sources)('%s: SVG und PNG passen zur Quelle (sonst neu erzeugen)', (name) => {
    const svgFile = path.join(diagramDir, `${name}.svg`);
    const pngFile = path.join(diagramDir, `${name}.png`);
    expect(existsSync(svgFile), `${name}.svg fehlt`).toBe(true);
    expect(existsSync(pngFile), `${name}.png fehlt`).toBe(true);
    expect(svgSourceHash(read(`${name}.svg`))).toBe(sourceHash(read(`${name}.mmd`)));
  });

  it.each(sources)('%s: Bilder im Format 16:9 (1920 × 1080)', (name) => {
    expect(pngSize(readFileSync(path.join(diagramDir, `${name}.png`)))).toEqual(FRAME);
    const svg = read(`${name}.svg`);
    expect(svg).toMatch(new RegExp(`<svg[^>]* width="${FRAME.width}"`));
    expect(svg).toMatch(new RegExp(`<svg[^>]* height="${FRAME.height}"`));
  });

  it.each(sources)(
    `%s: kleinste Schrift mindestens ${MIN_FONT_PX} px (am Beamer lesbar)`,
    (name) => {
      expect(svgSmallestFont(read(`${name}.svg`))).toBeGreaterThanOrEqual(MIN_FONT_PX);
    },
  );

  it.each(sources)('%s: Titel und Beschreibung für Screenreader', (name) => {
    const source = read(`${name}.mmd`);
    expect(source).toMatch(/^\s*accTitle: \S.+$/m);
    expect(source).toMatch(/^\s*accDescr: \S.{40,}$/m);
    const svg = read(`${name}.svg`);
    expect(svg).toMatch(/<title[^>]*>[^<]+<\/title>/);
    expect(svg).toMatch(/<desc[^>]*>[^<]+<\/desc>/);
  });

  it.each(sources)('%s: nur Farben aus der hellen Palette der App', (name) => {
    const palette = lightPalette();
    const foreign = [...hexColors(read(`${name}.mmd`))].filter((color) => !palette.has(color));
    expect(foreign).toEqual([]);
  });

  it('nimmt auch im Skript nur Farben aus der hellen Palette', () => {
    const palette = lightPalette();
    const script = readFileSync(path.join(repo, 'frontend/scripts/render-diagrams.mjs'), 'utf8');
    expect([...hexColors(script)].filter((color) => !palette.has(color))).toEqual([]);
  });

  it('hat kein Bild ohne Quelle', () => {
    const images = readdirSync(diagramDir).filter((name) => /\.(svg|png)$/.test(name));
    const orphans = images.filter((name) => !sources.includes(name.replace(/\.(svg|png)$/, '')));
    expect(orphans).toEqual([]);
  });

  it('erklärt jedes Diagramm in der README', () => {
    const readme = read('README.md');
    const missing = sources.filter((name) => !readme.includes(`(${name}.svg)`));
    expect(missing).toEqual([]);
  });

  it.each([
    'docs/diagrams/README.md',
    'docs/diagrams/entscheidungen.md',
    'docs/manual/nutzer.md',
    'docs/manual/admin.md',
    'docs/manual/studierende.md',
    'docs/adr/README.md',
  ])('%s: jeder Link zeigt auf eine vorhandene Datei', (file) => {
    const absolute = path.join(repo, file);
    const broken = localTargets(readFileSync(absolute, 'utf8')).filter(
      (target) => !existsSync(path.resolve(path.dirname(absolute), decodeURIComponent(target))),
    );
    expect(broken).toEqual([]);
  });
});

describe('Rahmen 16:9 (frame16x9)', () => {
  it('ist 16:9, enthält das Diagramm mit Rand und steht mittig', () => {
    const box = { x: 8, y: 8, width: 1700, height: 400 };
    const frame = frame16x9(box);
    expect(frame.width / frame.height).toBeCloseTo(16 / 9, 6);
    expect(frame.x).toBeLessThan(box.x);
    expect(frame.y).toBeLessThan(box.y);
    expect(frame.x + frame.width).toBeGreaterThan(box.x + box.width);
    expect(frame.y + frame.height).toBeGreaterThan(box.y + box.height);
    expect(box.x - frame.x).toBeCloseTo(frame.x + frame.width - (box.x + box.width), 6);
    expect(box.y - frame.y).toBeCloseTo(frame.y + frame.height - (box.y + box.height), 6);
    expect(frame.scale).toBeCloseTo(FRAME.width / frame.width, 6);
  });

  it('richtet ein hohes Diagramm nach der Höhe aus, waagrecht mittig', () => {
    const box = { x: 0, y: 0, width: 600, height: 1600 };
    const frame = frame16x9(box);
    expect(frame.height).toBeGreaterThan(1600);
    expect(frame.width / frame.height).toBeCloseTo(16 / 9, 6);
    expect(box.x - frame.x).toBeCloseTo(frame.x + frame.width - (box.x + box.width), 6);
  });

  it(`vergrößert ein kleines Diagramm höchstens um das ${MAX_SCALE}-Fache`, () => {
    expect(frame16x9({ x: 0, y: 0, width: 200, height: 100 }).scale).toBeCloseTo(MAX_SCALE, 6);
  });
});

describe('Fingerabdruck der Quelle (sourceHash)', () => {
  it('ist mit CRLF und LF gleich, mit einem anderen Zeichen nicht', () => {
    const lf = 'flowchart LR\n  a --> b\n';
    expect(sourceHash(lf.replace(/\n/g, '\r\n'))).toBe(sourceHash(lf));
    expect(sourceHash(`﻿${lf}`)).toBe(sourceHash(lf));
    expect(sourceHash(lf.replace('b', 'c'))).not.toBe(sourceHash(lf));
    expect(normalizeSource('a\r\nb\rc')).toBe('a\nb\nc');
  });

  it('wird aus dem SVG gelesen, ebenso die kleinste Schrift', () => {
    const hash = 'a'.repeat(64);
    expect(svgSourceHash(`<svg data-quelle="sha256:${hash}" width="1">`)).toBe(hash);
    expect(svgSourceHash('<svg width="1">')).toBeNull();
    expect(svgSmallestFont('<svg data-kleinste-schrift="29.1" width="1">')).toBe(29.1);
    expect(svgSmallestFont('<svg data-kleinste-schrift="30" width="1">')).toBe(30);
    expect(svgSmallestFont('<svg width="1">')).toBeNull();
  });
});
