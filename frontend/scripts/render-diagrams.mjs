/**
 * Macht aus den Mermaid-Quellen in docs/diagrams (INT-91) Bilder für Folien, Bericht und Manual:
 * je Quelle `name.mmd` ein `name.svg` und ein `name.png` daneben, beide 16:9 (1920 × 1080), heller
 * Grund, Schrift Noto Sans wie in der App (im SVG eingebettet, damit es überall gleich aussieht).
 *
 *   node scripts/render-diagrams.mjs --mermaid <pfad/zu/mermaid.min.js> [name.mmd …]
 *
 * Mermaid ist bewusst keine Abhängigkeit des Projekts: Wer Bilder erzeugt, installiert es einmal
 * außerhalb des Repos, etwa `npm install --prefix <ordner> mermaid@11.17.2`, und gibt den Pfad
 * zu `<ordner>/node_modules/mermaid/dist/mermaid.min.js` an. Ohne Dateinamen werden alle Quellen
 * gerechnet. Gerendert wird mit Playwright wie beim Manual (E2E_BROWSER_CHANNEL, Standard `chrome`,
 * `chromium` = Chromium von Playwright).
 *
 * Das SVG trägt den Fingerabdruck seiner Quelle (`data-quelle`) und die kleinste Schrift im Bild
 * (`data-kleinste-schrift`); `diagrams.test.mjs` (läuft mit `npm test`) meldet ein Bild, das nicht
 * mehr zur Quelle passt oder zu kleine Schrift hat. Das Skript endet mit Fehler, wenn eine
 * Beschriftung kleiner als MIN_FONT_PX wäre (am Beamer nicht mehr lesbar); die Bilder schreibt es
 * trotzdem, damit man sie ansehen kann. Dann das Diagramm teilen oder kürzen.
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, join, relative, resolve } from 'node:path';
import { chromium } from '@playwright/test';
import {
  diagramDir,
  FONT_ATTRIBUTE,
  frame16x9,
  FRAME,
  HASH_ATTRIBUTE,
  MIN_FONT_PX,
  normalizeSource,
  repo,
  sourceHash,
} from './diagrams.mjs';

const args = process.argv.slice(2);
const at = args.indexOf('--mermaid');
const mermaidPath = at >= 0 ? args[at + 1] : undefined;
if (!mermaidPath) {
  console.error(
    'Aufruf: node scripts/render-diagrams.mjs --mermaid <pfad/zu/mermaid.min.js> [name.mmd …]',
  );
  process.exit(2);
}
const named = args.filter((arg, index) => index !== at && index !== at + 1);
const sources = (
  named.length > 0
    ? named.map((name) => resolve(diagramDir, name))
    : readdirSync(diagramDir)
        .filter((name) => name.endsWith('.mmd'))
        .map((name) => join(diagramDir, name))
).sort();

// Schrift der App (latin, Gewicht 100–900), eingebettet in jedes SVG
const fontFile = resolve(
  repo,
  'frontend/node_modules/@fontsource-variable/noto-sans/files/noto-sans-latin-wght-normal.woff2',
);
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
  fontSize: 28,
  themeVariables: {
    fontFamily,
    fontSize: '28px',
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
    actorBkg: accentSoft,
    actorBorder: accent,
    actorTextColor: ink,
    actorLineColor: ink2,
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
    `.edgeLabel rect{opacity:1!important;fill:${white}!important}`,
    `.cluster-label tspan{font-weight:700}`,
    `.messageLine0,.messageLine1{stroke-width:3px!important}`,
    `.actor-line{stroke:${lineStrong}!important;stroke-width:2px!important}`,
  ].join(''),
  flowchart: {
    htmlLabels: false,
    useMaxWidth: false,
    curve: 'basis',
    padding: 16,
    nodeSpacing: 36,
    rankSpacing: 44,
    wrappingWidth: 900,
    // Abstand zwischen Überschrift einer Gruppe und ihrem ersten Kästchen
    subGraphTitleMargin: { top: 4, bottom: 14 },
  },
  sequence: {
    useMaxWidth: false,
    // fontSize überschreibt die drei Größen darunter, deshalb ausdrücklich
    fontSize: 28,
    actorFontSize: 28,
    actorFontFamily: fontFamily,
    messageFontSize: 28,
    messageFontFamily: fontFamily,
    noteFontSize: 28,
    noteFontFamily: fontFamily,
    actorMargin: 40,
    boxMargin: 8,
    messageMargin: 34,
    mirrorActors: false,
    wrap: false,
  },
  state: { useMaxWidth: false },
};

const requested = process.env.E2E_BROWSER_CHANNEL ?? 'chrome';
const channel = requested === '' || requested === 'chromium' ? undefined : requested;
const browser = await chromium.launch({ channel });
let failed = false;
try {
  const page = await browser.newPage({ viewport: FRAME, deviceScaleFactor: 1 });
  await page.setContent(
    `<!doctype html><html lang="de"><head><meta charset="utf-8"><style>${fontFace} body{margin:0;background:${white}}</style></head><body><div id="out"></div></body></html>`,
  );
  await page.addScriptTag({ path: resolve(mermaidPath) });
  // Mermaid misst die Beschriftungen beim Zeichnen: die Schrift muss vorher da sein
  await page.evaluate(() =>
    Promise.all([
      document.fonts.load("400 28px 'Noto Sans'"),
      document.fonts.load("600 28px 'Noto Sans'"),
      document.fonts.load("700 28px 'Noto Sans'"),
    ]),
  );

  for (const file of sources) {
    const name = basename(file, '.mmd');
    const source = normalizeSource(readFileSync(file, 'utf8'));
    const rendered = await page.evaluate(
      async ({ source, config, name }) => {
        /* global mermaid */
        mermaid.initialize(config);
        const { svg } = await mermaid.render(name, source);
        const out = document.getElementById('out');
        out.innerHTML = svg;
        const root = out.querySelector('svg');
        const box = root.viewBox.baseVal;
        const texts = [...root.querySelectorAll('text')].filter((t) => t.textContent.trim());
        const fontSizes = texts.map((t) => parseFloat(getComputedStyle(t).fontSize));
        const foreignObjects = root.querySelectorAll('foreignObject').length;
        root.dataset.inhaltUnten = String(box.y + box.height);
        return {
          box: { x: box.x, y: box.y, width: box.width, height: box.height },
          minFont: Math.min(...fontSizes),
          foreignObjects,
        };
      },
      { source, config, name },
    );

    const frame = frame16x9(rendered.box);
    const smallest = rendered.minFont * frame.scale;
    // Rahmen in Node gerechnet (frame16x9), das fertige SVG baut der Browser
    const finalSvg = await page.evaluate(
      ({
        frame,
        hash,
        fontFace,
        attributes,
        smallest,
        frameSize,
        white,
        sourceName,
        arrowScale,
      }) => {
        const root = document.querySelector('#out svg');
        const ns = 'http://www.w3.org/2000/svg';
        root.setAttribute('viewBox', `${frame.x} ${frame.y} ${frame.width} ${frame.height}`);
        root.setAttribute('width', String(frameSize.width));
        root.setAttribute('height', String(frameSize.height));
        root.removeAttribute('style');
        root.setAttribute(attributes.hash, `sha256:${hash}`);
        root.setAttribute(attributes.font, smallest.toFixed(1));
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
        // Lebenslinien im Sequenzdiagramm enden mit dem Inhalt, nicht erst am Rand des Rahmens
        const bottom = Number(root.dataset.inhaltUnten);
        for (const line of root.querySelectorAll('line.actor-line')) {
          if (Number(line.getAttribute('y2')) > bottom) line.setAttribute('y2', String(bottom));
        }
        delete root.dataset.inhaltUnten;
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
        background.setAttribute('fill', white);
        const style = document.createElementNS(ns, 'style');
        style.textContent = fontFace;
        // Titel und Beschreibung (accTitle, accDescr) bleiben die ersten Kinder
        const after = [...root.children].find(
          (child) => child.localName !== 'title' && child.localName !== 'desc',
        );
        root.insertBefore(style, after);
        root.insertBefore(background, after);
        const note = document.createComment(
          ` Erzeugt aus ${sourceName} mit frontend/scripts/render-diagrams.mjs. Nicht von Hand ändern, sondern die Quelle. `,
        );
        return `${new XMLSerializer().serializeToString(note)}\n${new XMLSerializer().serializeToString(root)}\n`;
      },
      {
        frame,
        hash: sourceHash(source),
        fontFace,
        attributes: { hash: HASH_ATTRIBUTE, font: FONT_ATTRIBUTE },
        smallest,
        frameSize: FRAME,
        white,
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
    writeFileSync(
      pngPath,
      await shot.screenshot({ clip: { x: 0, y: 0, ...FRAME }, animations: 'disabled' }),
    );
    await shot.close();

    const problems = [];
    if (smallest < MIN_FONT_PX) {
      problems.push(
        `kleinste Schrift ${smallest.toFixed(1)} px statt mindestens ${MIN_FONT_PX} px (Diagramm teilen oder kürzen)`,
      );
    }
    if (rendered.foreignObjects > 0) {
      problems.push(
        `${rendered.foreignObjects} HTML-Beschriftungen (foreignObject) statt SVG-Text`,
      );
    }
    console.log(
      `${relative(repo, svgPath)} + .png: Inhalt ${Math.round(rendered.box.width)} × ${Math.round(rendered.box.height)}, Maßstab ${frame.scale.toFixed(2)}, kleinste Schrift ${smallest.toFixed(1)} px${problems.length ? ` – FEHLER: ${problems.join('; ')}` : ''}`,
    );
    if (problems.length) failed = true;
  }
} finally {
  await browser.close();
}
if (failed) process.exit(1);
