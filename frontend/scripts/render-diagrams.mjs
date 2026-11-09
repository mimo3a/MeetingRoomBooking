/**
 * Macht aus den Mermaid-Quellen in docs/diagrams (INT-91) Bilder für Folien, Bericht und Manual:
 * je Quelle `name.mmd` ein `name.svg` und ein `name.png` daneben. Jedes Bild ist eine ganze Folie
 * (16:9, 1920 × 1080, heller Grund): oben der Titel aus `accTitle`, darunter das Diagramm, Schrift
 * Noto Sans wie in der App (im SVG eingebettet, damit es überall gleich aussieht).
 *
 *   cd frontend && npm ci          (einmal: Playwright und die Schrift kommen aus node_modules)
 *   node scripts/render-diagrams.mjs --mermaid <pfad/zu/mermaid.min.js> [name.mmd …]
 *
 * Mermaid ist bewusst keine Abhängigkeit des Projekts: Wer Bilder erzeugt, installiert es einmal
 * außerhalb des Repos, etwa `npm install --prefix <ordner> mermaid@11.17.2`, und gibt den Pfad
 * zu `<ordner>/node_modules/mermaid/dist/mermaid.min.js` an. Ohne Dateinamen werden alle Quellen
 * gerechnet, mit Dateinamen deren ganze Familie (`familyOf`), weil Diagramme einer Familie dieselbe
 * Schriftgröße bekommen. Gerendert wird mit Playwright wie beim Manual (E2E_BROWSER_CHANNEL,
 * Standard `chrome`, `chromium` = Chromium von Playwright).
 *
 * Das SVG trägt den Fingerabdruck seiner Quelle (`data-quelle`), die kleinste Schrift im Bild
 * (`data-kleinste-schrift`) und die Zahl der gemessenen Fehler (`data-probleme`), das PNG den
 * Fingerabdruck in einem Textblock; `diagrams.test.mjs` (läuft mit `npm test`) meldet ein Bild, das
 * nicht mehr zur Quelle passt, zu kleine Schrift oder Fehler hat. Das Skript endet mit Fehler, wenn
 * eine Beschriftung kleiner als MIN_FONT_PX wäre (am Beamer nicht mehr lesbar), eine Linie durch
 * eine Beschriftung oder unter ihrem weißen Kasten läuft (`lineUnderLabel`), zwei Beschriftungen
 * übereinander liegen oder Text aus einer Form mit runden Enden ragt. Die Bilder schreibt es
 * trotzdem, damit man sie ansehen kann. Dann das Diagramm kürzen, umstellen oder teilen.
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, join, relative, resolve } from 'node:path';
import {
  BASE_FONT_PX,
  diagramDir,
  familyOf,
  fitScale,
  FONT_ATTRIBUTE,
  FRAME,
  frameFor,
  HASH_ATTRIBUTE,
  lineUnderLabel,
  MIN_FONT_PX,
  normalizeSource,
  PNG_HASH_KEYWORD,
  PROBLEMS_ATTRIBUTE,
  repo,
  sourceHash,
  TITLE,
  withPngText,
} from './diagrams.mjs';

const usage =
  'Aufruf (im Ordner frontend): node scripts/render-diagrams.mjs --mermaid <pfad/zu/mermaid.min.js> [name.mmd …]';
const args = process.argv.slice(2);
const at = args.indexOf('--mermaid');
const mermaidPath = at >= 0 ? args[at + 1] : undefined;
if (!mermaidPath) {
  console.error(usage);
  process.exit(2);
}
if (!existsSync(resolve(mermaidPath))) {
  console.error(`Mermaid nicht gefunden: ${mermaidPath}\n${usage}`);
  process.exit(2);
}

// Schrift der App (latin, Gewicht 100–900), eingebettet in jedes SVG
const fontFile = resolve(
  repo,
  'frontend/node_modules/@fontsource-variable/noto-sans/files/noto-sans-latin-wght-normal.woff2',
);
let chromium;
try {
  ({ chromium } = await import('@playwright/test'));
} catch {
  chromium = undefined;
}
if (!chromium || !existsSync(fontFile)) {
  console.error(
    'Playwright oder die Schrift Noto Sans fehlen in frontend/node_modules. Zuerst im Ordner frontend einmal `npm ci` ausführen.',
  );
  process.exit(2);
}

const all = readdirSync(diagramDir)
  .filter((file) => file.endsWith('.mmd'))
  .map((file) => basename(file, '.mmd'))
  .sort();
const named = args
  .filter((arg, index) => index !== at && index !== at + 1)
  .map((arg) => basename(arg, '.mmd'));
const unknown = named.filter((name) => !all.includes(name));
if (unknown.length) {
  console.error(`Keine Quelle in docs/diagrams: ${unknown.join(', ')}`);
  process.exit(2);
}
const families = new Set((named.length ? named : all).map(familyOf));
const sources = all.filter((name) => families.has(familyOf(name)));

const fontFace = `@font-face{font-family:'Noto Sans';font-style:normal;font-weight:100 900;src:url(data:font/woff2;base64,${readFileSync(fontFile).toString('base64')}) format('woff2');}`;
const fontFamily = "'Noto Sans', Arial, sans-serif";
/** So viel größer als bei Mermaid werden die Pfeilspitzen. */
const ARROW_SCALE = 2.2;

/** Farben aus frontend/src/index.css (helle Palette), Namen wie in docs/design/README.md. */
const ink = '#10202f';
const ink2 = '#4a5868';
const lineStrong = '#8693a3';
const accent = '#004983';
const accentSoft = '#e4f0fb';
const surface2 = '#f6f7f8';
const white = '#ffffff';

const font = BASE_FONT_PX;
const config = {
  startOnLoad: false,
  securityLevel: 'strict',
  theme: 'base',
  htmlLabels: false,
  // Zeilen bricht die Quelle selbst um (<br/>), nicht Mermaid nach 200 px
  markdownAutoWrap: false,
  // Formen wie das Stadion zeichnet Mermaid mit rough.js; ein fester Startwert macht jedes Bild bei
  // gleicher Quelle byteweise gleich (sonst ändert jeder Lauf alle Dateien in Git)
  handDrawnSeed: 1,
  fontFamily,
  fontSize: font,
  themeVariables: {
    fontFamily,
    fontSize: `${font}px`,
    background: white,
    primaryColor: accentSoft,
    primaryBorderColor: accent,
    primaryTextColor: ink,
    secondaryColor: surface2,
    secondaryBorderColor: lineStrong,
    secondaryTextColor: ink,
    tertiaryColor: white,
    tertiaryBorderColor: lineStrong,
    tertiaryTextColor: ink,
    mainBkg: accentSoft,
    nodeBorder: accent,
    nodeTextColor: ink,
    textColor: ink,
    titleColor: ink,
    lineColor: ink2,
    edgeLabelBackground: white,
    clusterBkg: white,
    clusterBorder: lineStrong,
    noteBkgColor: surface2,
    noteBorderColor: lineStrong,
    noteTextColor: ink,
    actorBkg: white,
    actorBorder: ink,
    actorTextColor: ink,
    actorLineColor: lineStrong,
    signalColor: ink,
    signalTextColor: ink,
    labelBoxBkgColor: surface2,
    labelBoxBorderColor: lineStrong,
    labelTextColor: ink,
    loopTextColor: ink,
    activationBkgColor: surface2,
    activationBorderColor: lineStrong,
    sequenceNumberColor: white,
    stateLabelColor: ink,
    transitionColor: ink2,
    transitionLabelColor: ink,
    stateBkg: accentSoft,
    compositeBackground: white,
    compositeTitleBackground: white,
    altBackground: surface2,
  },
  // Linien 3 px (unsichtbare Verbindungen ~~~ bleiben unsichtbar), Beschriftungen an Pfeilen deckend,
  // Überschriften von Gruppen fett; im Sequenzdiagramm Nachrichten 3 px, Lebenslinien 2 px
  themeCSS: [
    `.edge-thickness-normal{stroke-width:3px!important}`,
    `.edge-thickness-thick{stroke-width:5px!important}`,
    // Gestrichelte Pfeile (-.->) wie die Kästchen „(in Arbeit)“, nicht fein gepunktet
    `.edge-pattern-dotted{stroke-dasharray:10 8!important}`,
    `.edgeLabel rect{opacity:1!important;fill:${white}!important}`,
    `.cluster-label tspan{font-weight:700}`,
    `.messageLine0,.messageLine1{stroke-width:3px!important}`,
    // Gestrichelte Nachrichten (-->>) im selben Muster wie gestrichelte Pfeile: „(in Arbeit)“
    `.messageLine1{stroke-dasharray:10 8!important}`,
    `.actor-line{stroke:${lineStrong}!important;stroke-width:2px!important}`,
  ].join(''),
  flowchart: {
    htmlLabels: false,
    useMaxWidth: false,
    curve: 'basis',
    padding: 18,
    nodeSpacing: 36,
    rankSpacing: 48,
    wrappingWidth: 1200,
    // Abstand zwischen Überschrift einer Gruppe und ihrem ersten Kästchen
    subGraphTitleMargin: { top: 4, bottom: 22 },
  },
  sequence: {
    useMaxWidth: false,
    // fontSize überschreibt die drei Größen darunter, deshalb ausdrücklich
    fontSize: font,
    actorFontSize: font,
    actorFontFamily: fontFamily,
    messageFontSize: font,
    messageFontFamily: fontFamily,
    noteFontSize: font,
    noteFontFamily: fontFamily,
    actorMargin: 60,
    boxMargin: 10,
    noteMargin: 14,
    messageMargin: 30,
    mirrorActors: false,
    wrap: false,
  },
  state: { useMaxWidth: false, padding: 14 },
};

/** Knoten mit runden Enden (`id([…])`): bei ihnen ragt Text mit mehreren Zeilen leicht in die Rundung. */
function stadiumIds(source) {
  return [...source.matchAll(/([A-Za-z][\w-]*)\(\[/g)].map((match) => match[1]);
}

const requested = process.env.E2E_BROWSER_CHANNEL ?? 'chrome';
const channel = requested === '' || requested === 'chromium' ? undefined : requested;
const browser = await chromium.launch({ channel });
let failed = false;
try {
  const page = await browser.newPage({ viewport: FRAME, deviceScaleFactor: 1 });
  await page.setContent(
    `<!doctype html><html lang="de"><head><meta charset="utf-8"><style>${fontFace} body{margin:0;background:${white}}</style></head><body><div id="out"></div></body></html>`,
  );
  // Zeilen bricht nur die Quelle (<br/>). Mermaid bricht Beschriftungen an Pfeilen sonst nach 200 px
  // um, bei 36 px Schrift also nach rund zehn Zeichen, und trennt lange Wörter mitten drin. Es misst
  // dafür jede Zeile mit getComputedTextLength (nur dafür, Größen misst es mit getBBox).
  await page.evaluate(() => {
    SVGTextContentElement.prototype.getComputedTextLength = () => 0;
  });
  await page.addScriptTag({ path: resolve(mermaidPath) });
  // Dieselbe Messung wie im Test (diagrams.mjs), als Quelltext in die Seite
  await page.addScriptTag({ content: `window.lineUnderLabel = ${lineUnderLabel};` });
  // Mermaid misst die Beschriftungen beim Zeichnen: die Schrift muss vorher da sein
  await page.evaluate(
    (size) =>
      Promise.all(
        [400, 600, 700].map((weight) => document.fonts.load(`${weight} ${size}px 'Noto Sans'`)),
      ),
    font,
  );

  // 1. Zeichnen und messen (alle Diagramme der betroffenen Familien)
  const measured = new Map();
  for (const name of sources) {
    const source = normalizeSource(readFileSync(join(diagramDir, `${name}.mmd`), 'utf8'));
    const result = await page.evaluate(
      async ({ source, config, name, stadiums }) => {
        /* global mermaid, lineUnderLabel */
        mermaid.initialize(config);
        const { svg } = await mermaid.render(name, source);
        const out = document.getElementById('out');
        out.innerHTML = svg;
        const root = out.querySelector('svg');
        const box = root.viewBox.baseVal;
        const visibleTexts = [...root.querySelectorAll('text')].filter((t) => t.textContent.trim());
        const fontSizes = visibleTexts.map((t) => parseFloat(getComputedStyle(t).fontSize));
        const problems = [];
        const short = (text) => (text.length > 40 ? `${text.slice(0, 39)}…` : text);

        // a) Linie durch eine Beschriftung oder unter ihrem weißen Kasten (lineUnderLabel in
        //    diagrams.mjs): Pfeile, Übergänge, Nachrichten und Lebenslinien, außer der eigenen
        //    Beschriftung eines Pfeils (die liegt deckend auf ihm) und Notizen im Sequenzdiagramm
        //    (die decken die Lebenslinien ab)
        const labels = visibleTexts.map((t) => {
          const background = t.parentElement.querySelector(':scope > rect.background');
          const box = background?.getBoundingClientRect();
          return {
            text: t.textContent.replace(/\s+/g, ' ').trim(),
            rect: t.getBoundingClientRect(),
            background: box && box.width > 0 && box.height > 0 ? box : null,
            owner: t.closest('g.label[data-id]')?.getAttribute('data-id') ?? null,
            note: t.classList.contains('noteText'),
          };
        });
        const lines = [];
        for (const element of root.querySelectorAll(
          'path.flowchart-link, path.transition, path[class*="messageLine"], line[class*="messageLine"], line.actor-line',
        )) {
          const style = getComputedStyle(element);
          if (style.stroke === 'none' || parseFloat(style.strokeWidth) === 0) continue;
          if (style.visibility === 'hidden' || Number(style.opacity) === 0) continue;
          const matrix = element.getScreenCTM();
          const points = [];
          if (element.localName === 'line') {
            const [x1, y1, x2, y2] = ['x1', 'y1', 'x2', 'y2'].map((a) =>
              Number(element.getAttribute(a)),
            );
            const steps = Math.max(1, Math.ceil(Math.hypot(x2 - x1, y2 - y1) / 2));
            for (let i = 0; i <= steps; i++) {
              points.push({ x: x1 + ((x2 - x1) * i) / steps, y: y1 + ((y2 - y1) * i) / steps });
            }
          } else {
            // alle 2 px ein Punkt: Auch eine Linie, die nur die Ecke eines Kastens streift, fällt auf
            const length = element.getTotalLength();
            for (let l = 0; l <= length; l += 2) points.push(element.getPointAtLength(l));
          }
          lines.push({
            id: element.getAttribute('data-id'),
            halfStroke: (parseFloat(style.strokeWidth) * matrix.a) / 2,
            lifeline: element.classList.contains('actor-line'),
            points: points.map((p) => ({
              x: matrix.a * p.x + matrix.c * p.y + matrix.e,
              y: matrix.b * p.x + matrix.d * p.y + matrix.f,
            })),
          });
        }
        for (const line of lines) {
          for (const label of labels) {
            if (label.owner && label.owner === line.id) continue;
            if (line.lifeline && label.note) continue;
            const where = lineUnderLabel(
              line.points,
              { text: label.rect, background: label.background },
              line.halfStroke,
            );
            if (where) {
              problems.push(`Linie ${line.id ?? '(Lebenslinie)'} ${where} „${short(label.text)}“`);
            }
          }
        }

        // b) Beschriftungen übereinander
        for (let i = 0; i < labels.length; i++) {
          for (let j = i + 1; j < labels.length; j++) {
            const a = labels[i].rect;
            const b = labels[j].rect;
            const overlap =
              Math.min(a.right, b.right) - Math.max(a.left, b.left) > 2 &&
              Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 2;
            if (overlap) {
              problems.push(
                `„${short(labels[i].text)}“ und „${short(labels[j].text)}“ liegen übereinander`,
              );
            }
          }
        }

        // c) Pfeil im Sequenzdiagramm stößt an eine Notiz: Die Spitze wird unten noch 2,2-mal so groß
        //    (ARROW_SCALE), braucht also rund 16 px Luft zur Kante der Notiz
        for (const message of root.querySelectorAll('[class*="messageLine"]')) {
          const m = message.getBoundingClientRect();
          for (const note of root.querySelectorAll('rect.note')) {
            const n = note.getBoundingClientRect();
            const across = Math.min(m.right, n.right) - Math.max(m.left, n.left) > 0;
            const gap = Math.min(Math.abs(n.top - m.bottom), Math.abs(m.top - n.bottom));
            const inside = m.top < n.bottom && m.bottom > n.top;
            if (across && (inside || gap < 16)) {
              const text = message.previousElementSibling?.textContent?.trim() ?? '';
              problems.push(`Pfeil „${short(text)}“ stößt an eine Notiz`);
            }
          }
        }

        // d) Text ragt aus einer Form mit runden Enden (Halbkreis mit Radius = halbe Höhe)
        for (const id of stadiums) {
          const node = [...root.querySelectorAll('g.node')].find((g) =>
            new RegExp(`-flowchart-${id}-\\d+$`).test(g.id),
          );
          const shape = node?.querySelector('.label-container');
          if (!node || !shape) continue;
          const s = shape.getBoundingClientRect();
          const radius = s.height / 2;
          const middle = s.top + radius;
          const from = s.left + radius;
          const to = s.right - radius;
          let worst = 0;
          for (const row of node.querySelectorAll('tspan.row')) {
            const r = row.getBoundingClientRect();
            if (!r.width) continue;
            for (const [x, y] of [
              [r.left, r.top],
              [r.left, r.bottom],
              [r.right, r.top],
              [r.right, r.bottom],
            ]) {
              const nearest = Math.min(Math.max(x, from), to);
              worst = Math.max(worst, Math.hypot(x - nearest, y - middle) - radius);
            }
          }
          if (worst > 0) {
            const text = node.querySelector('text')?.textContent.replace(/\s+/g, ' ').trim() ?? id;
            problems.push(`„${short(text)}“ ragt ${worst.toFixed(1)} px aus der Form`);
          }
        }

        return {
          svg,
          box: { x: box.x, y: box.y, width: box.width, height: box.height },
          minFont: Math.min(...fontSizes),
          foreignObjects: root.querySelectorAll('foreignObject').length,
          title: root.querySelector('title')?.textContent.trim() ?? '',
          problems: [...new Set(problems)],
        };
      },
      { source, config, name, stadiums: stadiumIds(source) },
    );
    measured.set(name, { ...result, hash: sourceHash(source) });
  }

  // 2. Eine Schriftgröße je Familie: die größte, bei der alle Diagramme der Familie passen
  const scaleOf = (name) =>
    Math.min(
      ...sources
        .filter((other) => familyOf(other) === familyOf(name))
        .map((other) => fitScale(measured.get(other).box)),
    );

  // 3. Bilder schreiben
  for (const name of sources) {
    const { svg, box, minFont, foreignObjects, title, problems, hash } = measured.get(name);
    const scale = scaleOf(name);
    const frame = frameFor(box, scale);
    const smallest = minFont * scale;
    if (smallest < MIN_FONT_PX) {
      problems.push(
        `kleinste Schrift ${smallest.toFixed(1)} px statt mindestens ${MIN_FONT_PX} px (Diagramm kürzen oder teilen)`,
      );
    }
    if (foreignObjects > 0) {
      problems.push(`${foreignObjects} HTML-Beschriftungen (foreignObject) statt SVG-Text`);
    }
    if (!title) problems.push('kein Titel (accTitle fehlt)');

    const finalSvg = await page.evaluate(
      ({
        svg,
        box,
        frame,
        hash,
        fontFace,
        fontFamily,
        attributes,
        values,
        titleStyle,
        colors,
        sourceName,
        arrowScale,
      }) => {
        const out = document.getElementById('out');
        out.innerHTML = svg;
        const root = out.querySelector('svg');
        const ns = 'http://www.w3.org/2000/svg';
        const { scale } = frame;
        root.setAttribute('viewBox', `${frame.x} ${frame.y} ${frame.width} ${frame.height}`);
        root.setAttribute('width', String(values.width));
        root.setAttribute('height', String(values.height));
        root.removeAttribute('style');
        // Für Screenreader ein Bild mit Titel (aria-labelledby) und Beschreibung (aria-describedby).
        // Mermaid setzt role="graphics-document document" und aria-roledescription mit dem Namen
        // seines Diagrammtyps („flowchart-v2“, „sequence“); den läse ein Screenreader im
        // eingebetteten SVG statt „Bild“ vor
        root.setAttribute('role', 'img');
        root.removeAttribute('aria-roledescription');
        root.setAttribute(attributes.hash, `sha256:${hash}`);
        root.setAttribute(attributes.font, values.smallest.toFixed(1));
        root.setAttribute(attributes.problems, String(values.problems));
        // Pfeilspitzen größer (Mermaid zeichnet sie 8 px groß, am Beamer kaum zu sehen); die Spitze
        // bleibt, wo sie war: refX rückt um den Faktor zur Spitze hin
        for (const marker of root.querySelectorAll('marker')) {
          const width = Number(marker.getAttribute('markerWidth') ?? 3);
          const height = Number(marker.getAttribute('markerHeight') ?? 3);
          // Ohne viewBox wüchse nur der Ausschnitt, nicht die Spitze (Zustandsdiagramm)
          if (!marker.hasAttribute('viewBox')) {
            marker.setAttribute('viewBox', `0 0 ${width} ${height}`);
          }
          const view = marker.viewBox.baseVal;
          const tip = /start/i.test(marker.id) ? view.x : view.x + view.width;
          const refX = Number(marker.getAttribute('refX') ?? 0);
          marker.setAttribute('markerWidth', String(width * arrowScale));
          marker.setAttribute('markerHeight', String(height * arrowScale));
          marker.setAttribute('refX', String(tip + (refX - tip) / arrowScale));
        }
        // Lebenslinien im Sequenzdiagramm enden mit dem Inhalt (letzte Nachricht oder Notiz), nicht
        // erst am Rand des Rahmens
        const ends = [
          ...[...root.querySelectorAll('rect.note')].map(
            (note) => Number(note.getAttribute('y')) + Number(note.getAttribute('height')),
          ),
          ...[...root.querySelectorAll('line[class*="messageLine"]')].map(
            (message) => Number(message.getAttribute('y2')) + 24,
          ),
        ];
        const bottom = Math.min(box.y + box.height, ...(ends.length ? [Math.max(...ends)] : []));
        for (const line of root.querySelectorAll('line.actor-line')) {
          if (Number(line.getAttribute('y2')) > bottom) line.setAttribute('y2', String(bottom));
        }
        // PowerPoint und Word lesen nur Attribute, kein CSS mit !important: Hintergründe der
        // Beschriftungen deckend weiß, Linien so dick und so gefärbt wie im Browser
        for (const rect of root.querySelectorAll('.edgeLabel rect, rect.background')) {
          rect.setAttribute('fill', colors.white);
          rect.setAttribute('fill-opacity', '1');
          rect.setAttribute('opacity', '1');
          rect.setAttribute('style', `fill:${colors.white};fill-opacity:1;opacity:1;stroke:none`);
        }
        for (const line of root.querySelectorAll(
          'path.flowchart-link, path.transition, line.actor-line, [class*="messageLine"]',
        )) {
          const style = getComputedStyle(line);
          line.setAttribute('stroke-width', style.strokeWidth);
          if (style.stroke !== 'none') line.setAttribute('stroke', style.stroke);
          if (style.strokeDasharray !== 'none') {
            line.setAttribute('stroke-dasharray', style.strokeDasharray.replace(/px/g, ''));
            // Mermaid schreibt bei gestrichelten Nachrichten 3, 3 in `style`; das ginge in Office vor
            line.style.removeProperty('stroke-dasharray');
          }
        }
        // PowerPoint kennt dominant-baseline nicht und setzt solche Texte zu hoch (Namen oben im
        // Sequenzdiagramm). Deshalb die Grundlinie als feste Position: gleiche Lage im Browser
        for (const text of root.querySelectorAll('text[dominant-baseline]')) {
          const before = text.getBBox().y;
          text.removeAttribute('dominant-baseline');
          text.removeAttribute('alignment-baseline');
          const after = text.getBBox().y;
          text.setAttribute('y', String(Number(text.getAttribute('y') ?? 0) + before - after));
        }
        // Kleinere Dateien: Koordinaten auf 0,1 genau (rough.js schreibt 15 Stellen), ohne die
        // Rohdaten der Pfeile (data-points), die nur Mermaid selbst liest
        const round = (text) =>
          text.replace(/-?\d+\.\d{2,}/g, (n) => String(Math.round(Number(n) * 10) / 10));
        for (const shape of root.querySelectorAll('path[d], polygon[points], polyline[points]')) {
          const attribute = shape.hasAttribute('d') ? 'd' : 'points';
          shape.setAttribute(attribute, round(shape.getAttribute(attribute)));
        }
        for (const edge of root.querySelectorAll('[data-points]')) {
          edge.removeAttribute('data-points');
        }
        const background = document.createElementNS(ns, 'rect');
        background.setAttribute('x', String(frame.x));
        background.setAttribute('y', String(frame.y));
        background.setAttribute('width', String(frame.width));
        background.setAttribute('height', String(frame.height));
        background.setAttribute('fill', colors.white);
        // Sichtbarer Titel wie auf einer Folie; für Screenreader steht er schon in <title>
        const heading = document.createElementNS(ns, 'text');
        heading.setAttribute('class', 'folientitel');
        heading.setAttribute('aria-hidden', 'true');
        heading.setAttribute('x', String(frame.x + titleStyle.x / scale));
        heading.setAttribute('y', String(frame.y + titleStyle.baseline / scale));
        heading.setAttribute('font-family', fontFamily);
        heading.setAttribute('font-size', String(titleStyle.size / scale));
        heading.setAttribute('font-weight', '700');
        heading.setAttribute('fill', colors.ink);
        heading.textContent = values.title;
        const style = document.createElementNS(ns, 'style');
        style.textContent = fontFace;
        // Titel und Beschreibung (accTitle, accDescr) bleiben die ersten Kinder
        const after = [...root.children].find(
          (child) => child.localName !== 'title' && child.localName !== 'desc',
        );
        root.insertBefore(style, after);
        root.insertBefore(background, after);
        root.insertBefore(heading, after);
        const note = document.createComment(
          ` Erzeugt aus ${sourceName} mit frontend/scripts/render-diagrams.mjs. Nicht von Hand ändern, sondern die Quelle. `,
        );
        return `${new XMLSerializer().serializeToString(note)}\n${new XMLSerializer().serializeToString(root)}\n`;
      },
      {
        svg,
        box,
        frame,
        hash,
        fontFace,
        fontFamily,
        attributes: { hash: HASH_ATTRIBUTE, font: FONT_ATTRIBUTE, problems: PROBLEMS_ATTRIBUTE },
        values: { ...FRAME, smallest, problems: problems.length, title },
        titleStyle: TITLE,
        colors: { white, ink },
        sourceName: `${name}.mmd`,
        arrowScale: ARROW_SCALE,
      },
    );

    const svgPath = join(diagramDir, `${name}.svg`);
    const pngPath = join(diagramDir, `${name}.png`);
    writeFileSync(svgPath, finalSvg);

    const shot = await browser.newPage({ viewport: FRAME, deviceScaleFactor: 1 });
    await shot.setContent(
      `<!doctype html><html><head><meta charset="utf-8"><style>body{margin:0;background:${white}} svg{display:block}</style></head><body>${finalSvg}</body></html>`,
    );
    await shot.evaluate(() => document.fonts.ready.then(() => undefined));
    const png = await shot.screenshot({ clip: { x: 0, y: 0, ...FRAME }, animations: 'disabled' });
    writeFileSync(pngPath, withPngText(png, PNG_HASH_KEYWORD, `sha256:${hash}`));
    await shot.close();

    console.log(
      `${relative(repo, svgPath)} + .png: Inhalt ${Math.round(box.width)} × ${Math.round(box.height)}, Maßstab ${scale.toFixed(2)}, kleinste Schrift ${smallest.toFixed(1)} px${problems.length ? `\n  FEHLER: ${problems.join('\n  FEHLER: ')}` : ''}`,
    );
    if (problems.length) failed = true;
  }
} finally {
  await browser.close();
}
if (failed) process.exit(1);
