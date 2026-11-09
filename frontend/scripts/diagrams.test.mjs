// Die Diagramme in docs/diagrams (INT-91) sind Bilder, die aus Mermaid-Quellen erzeugt werden
// (`render-diagrams.mjs`). Ändert jemand eine Quelle und vergisst das Neuerzeugen, zeigen Folien,
// Bericht und Manual etwas anderes als die Quelle; dieser Test fällt dann um. Er prüft außerdem
// Format, Lesbarkeit am Beamer (kleinste Schrift, gleiche Schrift je Familie, keine Linie durch
// eine Beschriftung), Barrierefreiheit (ein Bild mit Titel und Beschreibung), gestrichelte Pfeile
// wie in der Legende, Farben aus der hellen Palette, die Darstellung in PowerPoint und Word
// (Hintergründe und Muster als Attribut) und die Links der Dokumente auf die Bilder. Als .mjs, weil
// er mit Node von der Platte liest (wie `src/index.css.test.mjs`).
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import {
  AREA,
  diagramDir,
  familyOf,
  fitScale,
  frameFor,
  FRAME,
  hexColors,
  lineUnderLabel,
  MANUAL_MIN_FONT_PX,
  MAX_SCALE,
  MIN_FONT_PX,
  normalizeSource,
  PNG_HASH_KEYWORD,
  pngSize,
  pngTexts,
  repo,
  sourceHash,
  sourceTitle,
  svgProblems,
  svgSmallestFont,
  svgSourceHash,
  withPngText,
} from './diagrams.mjs';

/**
 * Alle Diagramme, die es geben muss. Fehlt eines (gelöscht, umbenannt) oder kommt eines dazu, fällt
 * der Test um: dann hier, in der README und in „Für Folien und Bericht“ nachziehen.
 */
const EXPECTED = [
  'ablauf-buchen',
  'ablauf-digital',
  'ablauf-offen',
  'ablauf-schluesselbox',
  'datenfluss',
  'legende',
  'pin-weg',
  'sonderfall-admin-storniert',
  'sonderfall-kein-checkin',
  'sonderfall-raum-besetzt',
  'sonderfall-student-flag',
  'sonderfall-zugangsart',
  'status-buchung',
  'use-cases-admin',
  'use-cases-mitarbeitende',
  'use-cases-studierende',
  'zugangsarten',
];

const sources = readdirSync(diagramDir)
  .filter((name) => name.endsWith('.mmd'))
  .map((name) => name.replace(/\.mmd$/, ''))
  .sort();

const read = (file) => readFileSync(path.join(diagramDir, file), 'utf8');
const readBytes = (file) => readFileSync(path.join(diagramDir, file));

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

/** Text eines Abschnitts der README (bis zur nächsten Überschrift derselben Ebene). */
function section(markdown, heading) {
  const text = normalizeSource(markdown);
  const start = text.indexOf(`\n## ${heading}\n`);
  if (start < 0) return '';
  const end = text.indexOf('\n## ', start + 4);
  return text.slice(start, end < 0 ? undefined : end);
}

/**
 * Beschriftete Pfeile einer Mermaid-Quelle und ob sie gestrichelt sind: im Sequenzdiagramm
 * `a-->>b: Text` (gestrichelt) bzw. `a->>b: Text`, im Flussdiagramm `a -. "Text" .-> b`
 * (gestrichelt) bzw. `a -- "Text" --> b`, ebenso `-.->|Text|` und `-->|Text|`.
 */
function labelledArrows(source) {
  const text = normalizeSource(source);
  if (/^\s*sequenceDiagram\b/m.test(text)) {
    return [
      ...text.matchAll(/^\s*[\w-]+?\s*(-{1,2})(?:>>|>|x|\))\s*[+-]?[\w-]+\s*:\s*(.+)$/gm),
    ].map((match) => ({ text: match[2].trim(), dashed: match[1] === '--' }));
  }
  return [
    ...[...text.matchAll(/(--|-\.|==)\s*"([^"]*)"\s*(?:-->|\.->|==>|---|\.-|===)/g)].map(
      (match) => ({ text: match[2], dashed: match[1] === '-.' }),
    ),
    ...[...text.matchAll(/(-->|-\.+->|==>|---|-\.+-|===)\s*\|([^|]*)\|/g)].map((match) => ({
      text: match[2],
      dashed: match[1].includes('.'),
    })),
  ];
}

describe('Diagramme in docs/diagrams', () => {
  it('sind genau die erwarteten: je Rolle Anwendungsfälle, je Zugangsart ein Ablauf, Sonderfälle', () => {
    expect(sources).toEqual(EXPECTED);
  });

  it.each(sources)('%s: SVG und PNG passen zur Quelle (sonst neu erzeugen)', (name) => {
    expect(existsSync(path.join(diagramDir, `${name}.svg`)), `${name}.svg fehlt`).toBe(true);
    expect(existsSync(path.join(diagramDir, `${name}.png`)), `${name}.png fehlt`).toBe(true);
    const hash = sourceHash(read(`${name}.mmd`));
    expect(svgSourceHash(read(`${name}.svg`)), `${name}.svg`).toBe(hash);
    expect(pngTexts(readBytes(`${name}.png`))[PNG_HASH_KEYWORD], `${name}.png`).toBe(
      `sha256:${hash}`,
    );
  });

  it.each(sources)('%s: Bilder im Format 16:9 (1920 × 1080)', (name) => {
    expect(pngSize(readBytes(`${name}.png`))).toEqual(FRAME);
    const svg = read(`${name}.svg`);
    expect(svg).toMatch(new RegExp(`<svg[^>]* width="${FRAME.width}"`));
    expect(svg).toMatch(new RegExp(`<svg[^>]* height="${FRAME.height}"`));
  });

  it.each(sources)(
    `%s: kleinste Schrift mindestens ${MIN_FONT_PX} px (18 pt auf der Folie)`,
    (name) => {
      expect(svgSmallestFont(read(`${name}.svg`))).toBeGreaterThanOrEqual(MIN_FONT_PX);
    },
  );

  it.each(sources)('%s: keine Linie durch eine Beschriftung, nichts übereinander', (name) => {
    expect(svgProblems(read(`${name}.svg`))).toBe(0);
  });

  it.each(sources)('%s: Titel und Beschreibung für Screenreader, Titel auch sichtbar', (name) => {
    const source = read(`${name}.mmd`);
    expect(source).toMatch(/^\s*accTitle: \S.+$/m);
    expect(source).toMatch(/^\s*accDescr: \S.{40,}$/m);
    const svg = read(`${name}.svg`);
    expect(svg).toMatch(/<title[^>]*>[^<]+<\/title>/);
    expect(svg).toMatch(/<desc[^>]*>[^<]+<\/desc>/);
    const visible = /<text class="folientitel"[^>]*>([^<]+)<\/text>/.exec(svg)?.[1];
    expect(visible).toBe(sourceTitle(source));
    // Eingebettet liest ein Screenreader „Bild“, den Titel und die Beschreibung, nicht den Namen
    // des Diagrammtyps von Mermaid („flowchart-v2“, „sequence“)
    const root = /<svg\b[^>]*>/.exec(svg)?.[0] ?? '';
    expect(root).toMatch(/ role="img"/);
    expect(svg).not.toMatch(/aria-roledescription/);
    const title = / aria-labelledby="([\w-]+)"/.exec(root)?.[1];
    const desc = / aria-describedby="([\w-]+)"/.exec(root)?.[1];
    expect(svg).toMatch(new RegExp(`<title id="${title}">[^<]+</title>`));
    expect(svg).toMatch(new RegExp(`<desc id="${desc}">[^<]+</desc>`));
  });

  it.each(sources)('%s: nur Farben aus der hellen Palette der App', (name) => {
    const palette = lightPalette();
    const foreign = [...hexColors(read(`${name}.mmd`))].filter((color) => !palette.has(color));
    expect(foreign).toEqual([]);
  });

  it.each(sources)('%s: Hintergründe der Beschriftungen deckend weiß auch ohne CSS', (name) => {
    // PowerPoint und Word lesen kein CSS mit !important; ohne Attribut liegt die Linie im Text
    const backgrounds = [...read(`${name}.svg`).matchAll(/<rect class="background"[^>]*>/g)].map(
      (match) => match[0],
    );
    const notOpaque = backgrounds.filter(
      (rect) => !/ fill="#ffffff"/.test(rect) || !/ opacity="1"/.test(rect),
    );
    expect(notOpaque).toEqual([]);
  });

  it('zeichnet gestrichelte Pfeile auch ohne CSS im selben Muster (PowerPoint und Word)', () => {
    // Pfeile -.-> im Flussdiagramm und Nachrichten -->> im Sequenzdiagramm; Mermaid schreibt bei
    // Nachrichten ein feineres Muster in `style`, das in Office vor dem Attribut ginge
    const dashed = sources.flatMap((name) =>
      [
        ...read(`${name}.svg`).matchAll(
          /<(?:path|line)\b[^>]*class="[^"]*(?:edge-pattern-dotted|messageLine1)[^"]*"[^>]*>/g,
        ),
      ].map((match) => ({ name, tag: match[0] })),
    );
    expect(dashed.length).toBeGreaterThan(0);
    const wrong = dashed.filter(
      ({ tag }) => !/ stroke-dasharray="10, 8"/.test(tag) || /style="[^"]*dasharray/.test(tag),
    );
    expect(wrong.map(({ name }) => name)).toEqual([]);
  });

  it.each(sources)(
    '%s: SVG mit Zeilenende LF (git status bleibt nach dem Erzeugen leer)',
    (name) => {
      expect(read(`${name}.svg`).includes('\r')).toBe(false);
    },
  );

  it('zeichnet Pfeile mit „(in Arbeit)“ oder „(geplant)“ gestrichelt, wie es die Legende sagt', () => {
    // Die Legende sagt es im Bild und in der Beschreibung für Screenreader
    const legend = normalizeSource(read('legende.mmd'));
    expect(legend).toMatch(/label: "[^"]*gestrichelter Pfeil[^"]*"/);
    expect(legend).toMatch(/^\s*accDescr: .*gestrichelter Pfeil/m);
    const arrows = sources.flatMap((name) =>
      labelledArrows(read(`${name}.mmd`)).map((arrow) => ({ name, ...arrow })),
    );
    expect(arrows.length).toBeGreaterThan(0);
    const solid = arrows.filter(
      (arrow) => /\((in Arbeit|geplant)\)/.test(arrow.text) && !arrow.dashed,
    );
    expect(solid.map((arrow) => `${arrow.name}: ${arrow.text}`)).toEqual([]);
  });

  it('gibt Diagrammen einer Familie dieselbe Schriftgröße (Folien nebeneinander)', () => {
    const byFamily = new Map();
    for (const name of sources) {
      const font = svgSmallestFont(read(`${name}.svg`));
      byFamily.set(familyOf(name), [...(byFamily.get(familyOf(name)) ?? []), font]);
    }
    for (const [family, fonts] of byFamily) {
      expect(new Set(fonts).size, family).toBe(1);
    }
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

  it('erklärt jedes Diagramm in der README und ordnet es Folie und Bericht zu', () => {
    const readme = read('README.md');
    expect(sources.filter((name) => !readme.includes(`(${name}.svg)`))).toEqual([]);
    const slides = section(readme, 'Für Folien und Bericht');
    expect(slides).not.toBe('');
    expect(sources.filter((name) => !slides.includes(`${name}.png`))).toEqual([]);
  });

  it(`setzt ins Manual nur Diagramme mit mindestens ${MANUAL_MIN_FONT_PX} px Schrift (8 pt im PDF)`, () => {
    const manualDir = path.join(repo, 'docs/manual');
    const used = readdirSync(manualDir)
      .filter((file) => file.endsWith('.md'))
      .flatMap((file) =>
        [
          ...readFileSync(path.join(manualDir, file), 'utf8').matchAll(
            /\.\.\/diagrams\/([\w-]+)\.png/g,
          ),
        ].map((match) => match[1]),
      );
    expect(used.length).toBeGreaterThan(0);
    const tooSmall = used.filter(
      (name) => svgSmallestFont(read(`${name}.svg`)) < MANUAL_MIN_FONT_PX,
    );
    expect(tooSmall).toEqual([]);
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

describe('Rahmen 16:9 (fitScale, frameFor)', () => {
  it('passt ein breites Diagramm in die Breite der Fläche unter dem Titel', () => {
    const box = { x: 8, y: 8, width: 2 * AREA.width, height: 100 };
    expect(fitScale(box)).toBeCloseTo(0.5, 6);
  });

  it('passt ein hohes Diagramm in die Höhe der Fläche', () => {
    const box = { x: 0, y: 0, width: 100, height: 2 * AREA.height };
    expect(fitScale(box)).toBeCloseTo(0.5, 6);
  });

  it(`vergrößert ein kleines Diagramm höchstens um das ${MAX_SCALE}-Fache`, () => {
    expect(fitScale({ x: 0, y: 0, width: 200, height: 100 })).toBeCloseTo(MAX_SCALE, 6);
  });

  it('ist 16:9 und stellt das Diagramm mittig in die Fläche unter dem Titel', () => {
    const box = { x: 30, y: -20, width: 1000, height: 400 };
    const scale = 1.2;
    const frame = frameFor(box, scale);
    expect(frame.width / frame.height).toBeCloseTo(16 / 9, 6);
    expect(frame.width * scale).toBeCloseTo(FRAME.width, 6);
    // Abstand links und rechts (in Pixeln des Bilds) gleich, innerhalb der Fläche
    const left = (box.x - frame.x) * scale;
    const right = (frame.x + frame.width - box.x - box.width) * scale;
    expect(left - AREA.x).toBeCloseTo(right - (FRAME.width - AREA.x - AREA.width), 6);
    const top = (box.y - frame.y) * scale;
    const bottom = (frame.y + frame.height - box.y - box.height) * scale;
    expect(top - AREA.y).toBeCloseTo(bottom - (FRAME.height - AREA.y - AREA.height), 6);
    expect(top).toBeGreaterThanOrEqual(AREA.y);
  });

  it('fasst Diagramme nach dem Anfang des Namens zu Familien zusammen', () => {
    expect(familyOf('ablauf-digital')).toBe('ablauf');
    expect(familyOf('sonderfall-kein-checkin')).toBe('sonderfall');
    expect(familyOf('use-cases-admin')).toBe('use-cases');
    expect(familyOf('datenfluss')).toBe('datenfluss');
  });
});

describe('Fingerabdruck der Quelle (sourceHash, PNG-Textblock)', () => {
  it('ist mit CRLF und LF gleich, mit einem anderen Zeichen nicht', () => {
    const lf = 'flowchart LR\n  a --> b\n';
    expect(sourceHash(lf.replace(/\n/g, '\r\n'))).toBe(sourceHash(lf));
    expect(sourceHash(`﻿${lf}`)).toBe(sourceHash(lf));
    expect(sourceHash(lf.replace('b', 'c'))).not.toBe(sourceHash(lf));
    expect(normalizeSource('a\r\nb\rc')).toBe('a\nb\nc');
  });

  it('wird aus dem SVG gelesen, ebenso kleinste Schrift, Fehler und Titel der Quelle', () => {
    const hash = 'a'.repeat(64);
    expect(svgSourceHash(`<svg data-quelle="sha256:${hash}" width="1">`)).toBe(hash);
    expect(svgSourceHash('<svg width="1">')).toBeNull();
    expect(svgSmallestFont('<svg data-kleinste-schrift="29.1" width="1">')).toBe(29.1);
    expect(svgSmallestFont('<svg data-kleinste-schrift="30" width="1">')).toBe(30);
    expect(svgSmallestFont('<svg width="1">')).toBeNull();
    expect(svgProblems('<svg data-probleme="2" width="1">')).toBe(2);
    expect(sourceTitle('flowchart LR\r\n  accTitle: Status einer Buchung \r\n')).toBe(
      'Status einer Buchung',
    );
  });

  it('steht als Textblock im PNG und übersteht keine kaputte Prüfsumme', () => {
    const png = readBytes('legende.png');
    const marked = withPngText(png, 'probe', 'sha256:1234');
    expect(pngTexts(marked).probe).toBe('sha256:1234');
    expect(pngSize(marked)).toEqual(pngSize(png));
    const broken = Buffer.from(marked);
    const at = broken.indexOf('sha256:1234', 0, 'latin1');
    broken[at] = 'X'.charCodeAt(0);
    expect(pngTexts(broken).probe).toBeUndefined();
  });
});

describe('Pfeile in der Quelle (labelledArrows)', () => {
  it('erkennt im Sequenzdiagramm gestrichelte Nachrichten an -->>', () => {
    const source = [
      'sequenceDiagram',
      '  app->>server: Buchung',
      '  tastatur-->>tuer: PIN (in Arbeit)',
    ];
    expect(labelledArrows(source.join('\n'))).toEqual([
      { text: 'Buchung', dashed: false },
      { text: 'PIN (in Arbeit)', dashed: true },
    ]);
  });

  it('erkennt im Flussdiagramm gestrichelte Pfeile an -. und -.->', () => {
    const source = [
      'flowchart LR',
      '  a -- "fest" --> b',
      '  a -. "PIN (in Arbeit)" .-> c',
      '  a -->|Status| d',
      '  a -.->|Push| e',
    ];
    expect(labelledArrows(source.join('\r\n'))).toEqual([
      { text: 'fest', dashed: false },
      { text: 'PIN (in Arbeit)', dashed: true },
      { text: 'Status', dashed: false },
      { text: 'Push', dashed: true },
    ]);
  });
});

describe('Linie unter einer Beschriftung (lineUnderLabel)', () => {
  // Text 200 × 40 px; der weiße Kasten dahinter ragt 4 px darüber hinaus, unten 9 px
  const text = { left: 100, right: 300, top: 100, bottom: 140 };
  const background = { left: 96, right: 304, top: 96, bottom: 149 };
  const line = (x1, y1, x2, y2) =>
    Array.from({ length: 201 }, (_, i) => ({
      x: x1 + ((x2 - x1) * i) / 200,
      y: y1 + ((y2 - y1) * i) / 200,
    }));

  it('meldet eine Linie durch den Text', () => {
    expect(lineUnderLabel(line(200, 0, 200, 300), { text, background }, 1.5)).toBe('durch');
  });

  it('meldet eine Linie, die nur die Ecke des weißen Kastens streift (sähe unterbrochen aus)', () => {
    expect(lineUnderLabel(line(290, 86, 320, 116), { text, background }, 1.5)).toBe('unter');
  });

  it('rechnet die Breite des Strichs mit: 1 px neben dem Kasten berührt ihn ein 3 px breiter', () => {
    expect(lineUnderLabel(line(305, 0, 305, 300), { text, background }, 1.5)).toBe('unter');
    expect(lineUnderLabel(line(306, 0, 306, 300), { text, background }, 1.5)).toBeNull();
  });

  it('lässt ohne weißen Kasten eine Linie knapp neben dem Text zu', () => {
    expect(lineUnderLabel(line(301, 0, 301, 300), { text, background: null }, 1.5)).toBeNull();
  });
});
