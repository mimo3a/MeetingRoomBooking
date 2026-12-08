/**
 * Baut die Folien der Abschlusspräsentation (INT-51) als .pptx. Aufruf und Abhängigkeiten stehen
 * in ../README.md. Gestaltung: Die Folien sprechen die Sprache der App. Titel, Demo und Fazit
 * sehen aus wie die Türanzeige (Belegt, Reserviert, Frei), unten läuft auf jeder Inhaltsfolie eine
 * Zeitleiste wie die Tagesleiste der Raumliste mit. Farbe steht nur für einen Status: grün frei
 * oder günstig, gelb schraffiert reserviert, rot belegt oder teuer.
 *
 *   NODE_PATH=<ordner>/node_modules node folien.cjs <ziel.pptx> <pfad/zu/apply_theme.js>
 */
const fs = require('node:fs');
const path = require('node:path');
const pptxgen = require('pptxgenjs');
const sharp = require('sharp');
const QRCode = require('qrcode');
const { TEILE, DEMO, REGELN, GRENZEN, LASTTEST, zeitplan, mmss } = require('./inhalt.cjs');

const ZIEL = process.argv[2];
const APPLY_THEME = process.argv[3];
if (!ZIEL) throw new Error('Ziel fehlt: node folien.cjs <ziel.pptx> [apply_theme.js]');

const BILDER = path.resolve(__dirname, '..', '..', 'manual', 'bilder');
/** Diagramm des Lasttests (INT-48); fehlt die Datei, entfällt die Reservefolie 14. */
const LASTTEST_BILD = process.env.LASTTEST_BILD || path.resolve(__dirname, '..', '..', 'lasttest', 'antwortzeit.png');
const ICONS = path.dirname(require.resolve('lucide-static/package.json')) + '/icons';

const THEME = {
  name: 'MCI Raumbuchung Türanzeige',
  headFontFace: 'Arial',
  bodyFontFace: 'Arial',
  colors: {
    dk1: '15181C', // Schrift
    lt1: 'FFFFFF',
    dk2: '4A5868', // Nebentext
    lt2: 'F1F3F5', // ruhige Fläche, Spur der Zeitleiste
    accent1: '1B7F4B', // frei
    accent2: 'F2B705', // reserviert
    accent3: 'C22F3A', // belegt
    accent4: 'E3F3EA', // frei, hell
    accent5: 'FCF1CF', // reserviert, hell
    accent6: 'FBE3E5', // belegt, hell
    hlink: '15181C',
    folHlink: '4A5868',
  },
};
const HEX = THEME.colors;
const LINIE = 'D5DBE2';

const W = 13.333;
const H = 7.5;
const MX = 0.7;
const INNEN = W - 2 * MX;

const pres = new pptxgen();
pres.layout = 'LAYOUT_WIDE';
pres.theme = { headFontFace: THEME.headFontFace, bodyFontFace: THEME.bodyFontFace };
pres.title = 'MCI Raumbuchung – Abschlusspräsentation';
pres.subject = 'Integratives Gesamtprojekt, Gruppe 3, 4. Dezember 2026';
pres.author = 'Gruppe 3';
pres.company = 'MCI';
const C = pres.SchemeColor;

// ---------------------------------------------------------------- Bilder

const iconCache = new Map();
/** Lucide-Symbol (wie in der App) als PNG in der gewünschten Farbe. */
async function icon(name, hex) {
  const key = `${name}-${hex}`;
  if (!iconCache.has(key)) {
    const file = path.join(ICONS, `${name}.svg`);
    if (!fs.existsSync(file)) throw new Error(`Symbol fehlt: ${name}`);
    const svg = fs
      .readFileSync(file, 'utf8')
      .replace(/currentColor/g, `#${hex}`)
      .replace(/stroke-width="2"/, 'stroke-width="1.9"');
    const png = await sharp(Buffer.from(svg), { density: 800 }).resize(256, 256).png().toBuffer();
    iconCache.set(key, 'image/png;base64,' + png.toString('base64'));
  }
  return iconCache.get(key);
}

/** Gelbe Schraffur wie „Reserviert“ in der Tagesleiste der App. */
async function schraffur(wIn, hIn, { deckkraft = 0.3, abstand = 26, breite = 9 } = {}) {
  const pw = Math.round(wIn * 150);
  const ph = Math.round(hIn * 150);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${pw}" height="${ph}">
    <defs><pattern id="s" width="${abstand}" height="${abstand}" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)">
      <rect width="${abstand}" height="${abstand}" fill="#${HEX.accent2}"/>
      <rect width="${breite}" height="${abstand}" fill="#${HEX.dk1}" fill-opacity="${deckkraft}"/>
    </pattern></defs>
    <rect width="100%" height="100%" fill="url(#s)"/></svg>`;
  const png = await sharp(Buffer.from(svg)).png().toBuffer();
  return 'image/png;base64,' + png.toString('base64');
}

/** QR-Code als PNG, dunkel auf Weiß, ohne Rand (den Rand gibt die weiße Tafel auf der Folie). */
async function qrCode(text) {
  const url = await QRCode.toDataURL(text, { errorCorrectionLevel: 'M', margin: 0, width: 720, color: { dark: `#${HEX.dk1}`, light: '#FFFFFF' } });
  return url.replace(/^data:/, '');
}

/** Handybild aus dem Manual mit runden Ecken. */
async function handy(datei) {
  const src = sharp(path.join(BILDER, datei));
  const { width, height } = await src.metadata();
  const r = 44;
  const maske = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect width="${width}" height="${height}" rx="${r}" ry="${r}"/></svg>`,
  );
  const png = await src.composite([{ input: maske, blend: 'dest-in' }]).png().toBuffer();
  return 'image/png;base64,' + png.toString('base64');
}

// ---------------------------------------------------------------- Layouts

const TITEL = { x: MX, y: 0.5, w: INNEN, h: 1.05 };

pres.defineSlideMaster({
  title: 'Inhalt',
  background: { color: HEX.lt1 },
  objects: [
    {
      placeholder: {
        options: {
          name: 'title', type: 'title', ...TITEL, fontSize: 34, bold: true, color: C.text1,
          align: 'left', valign: 'top', margin: 0, charSpacing: -0.5,
        },
        text: 'Titel',
      },
    },
  ],
  slideNumber: { x: W - MX - 0.6, y: 6.62, w: 0.6, h: 0.3, fontSize: 11, color: C.text2, align: 'right', margin: 0 },
});

for (const [name, grund] of [['Tür belegt', HEX.accent3], ['Tür reserviert', HEX.accent2], ['Tür frei', HEX.lt1]]) {
  pres.defineSlideMaster({
    title: name,
    background: { color: grund },
    objects: [
      {
        placeholder: {
          options: {
            name: 'title', type: 'title', x: MX, y: name === 'Tür frei' ? 0.5 : 0.92, w: 8.6,
            h: name === 'Tür frei' ? 0.4 : 1.0, fontSize: name === 'Tür frei' ? 16 : 54, bold: name !== 'Tür frei',
            color: name === 'Tür reserviert' ? C.text1 : C.background1, align: 'left', valign: 'top',
            margin: 0, charSpacing: name === 'Tür frei' ? 0 : -1,
          },
          text: 'Titel',
        },
      },
    ],
  });
}

// ---------------------------------------------------------------- Bausteine

const GESAMT_MIN = TEILE.reduce((s, t) => s + t.minuten, 0);

/** Zeitleiste unten: fünf Teile nach Minuten, Vergangenes dunkel, Strich bei „jetzt“. */
function zeitleiste(slide, sekunden, teil, { aufGruen = false } = {}) {
  const x0 = MX;
  const breite = INNEN - 0.85;
  const y = 6.98;
  const h = 0.08;
  const luecke = 0.05;
  // Der Strich steht mindestens am Anfang des eigenen Teils, auch wenn die Folien davor kürzer geplant sind
  const anfang = TEILE.slice(0, teil).reduce((sum, t) => sum + t.minuten, 0);
  const jetzt = Math.min(Math.max(sekunden / 60, anfang), GESAMT_MIN);
  let min = 0;
  TEILE.forEach((t, i) => {
    const x = x0 + (min / GESAMT_MIN) * breite;
    const w = (t.minuten / GESAMT_MIN) * breite - luecke;
    slide.addShape(pres.ShapeType.rect, { x, y, w, h, fill: { color: C.background2 }, line: { type: 'none' }, objectName: `Zeitleiste ${t.name}` });
    const vorbei = Math.max(0, Math.min(jetzt - min, t.minuten));
    if (vorbei > 0) {
      slide.addShape(pres.ShapeType.rect, {
        x, y, w: Math.max(0.02, (vorbei / t.minuten) * w), h, fill: { color: C.text1 }, line: { type: 'none' },
        objectName: `Zeitleiste vorbei ${t.name}`,
      });
    }
    slide.addText(t.name, {
      x, y: 6.62, w: Math.max(w, 1.3), h: 0.3, fontSize: 11, bold: i === teil, color: i === teil ? C.text1 : C.text2,
      margin: 0, valign: 'middle', isTextBox: true, objectName: `Zeitleiste Text ${t.name}`,
    });
    min += t.minuten;
  });
  const xj = x0 + (jetzt / GESAMT_MIN) * breite;
  slide.addShape(pres.ShapeType.rect, { x: xj - 0.015, y: y - 0.09, w: 0.03, h: h + 0.18, fill: { color: C.text1 }, line: { type: 'none' }, objectName: 'Zeitleiste Jetzt' });
  void aufGruen;
}

/** Symbol links, fette Zeile, darunter ein Satz. */
async function punkt(slide, { x, y, w, symbol, kopf, text, kopfPt = 17, textPt = 14, farbe = HEX.dk1, hoehe = 0.95 }) {
  slide.addImage({ data: await icon(symbol, farbe), x, y: y + 0.03, w: 0.42, h: 0.42, altText: '' });
  slide.addText(
    [
      { text: kopf, options: { bold: true, fontSize: kopfPt, color: C.text1, breakLine: true } },
      { text, options: { fontSize: textPt, color: C.text2 } },
    ],
    { x: x + 0.62, y, w: w - 0.62, h: hoehe, margin: 0, valign: 'top', paraSpaceAfter: 3, isTextBox: true },
  );
}

/** Status wie in der App: Zeichen und Wort, nie nur Farbe. */
function statusZeichen(slide, art, x, y, d, farbeAussen) {
  const linie = { color: farbeAussen, width: Math.max(2, d * 9) };
  if (art === 'frei') {
    slide.addShape(pres.ShapeType.ellipse, { x, y, w: d, h: d, fill: { type: 'none' }, line: linie, objectName: 'Zeichen frei' });
  } else if (art === 'belegt') {
    slide.addShape(pres.ShapeType.ellipse, { x, y, w: d, h: d, fill: { color: farbeAussen }, line: { color: farbeAussen, width: 1 }, objectName: 'Zeichen belegt' });
  } else {
    slide.addShape(pres.ShapeType.ellipse, { x, y, w: d, h: d, fill: { type: 'none' }, line: linie, objectName: 'Zeichen reserviert Rand' });
    slide.addShape(pres.ShapeType.pie, { x, y, w: d, h: d, fill: { color: farbeAussen }, line: { type: 'none' }, angleRange: [90, 270], objectName: 'Zeichen reserviert Hälfte' });
  }
}

function notizen(f) {
  const kopf = f.reserve ? `${f.titel} (nur bei Fragen)` : `${f.titel}, geplant ${mmss(f.sekunden)} (ab ${mmss(f.von)})`;
  if (!f.demo) return `${kopf}\n\n${f.text.join('\n\n')}`;
  let t = 0;
  const bloecke = DEMO.bloecke.map((b) => {
    const zeile = `${mmss(t)}  ${b.id}  ${b.titel} (${b.wo})`;
    t += b.dauer;
    return zeile;
  });
  bloecke.push(`${mmss(t)}  Schluss: ${DEMO.schluss.sagen}`, `${DEMO.schluss.klick}`);
  return `${kopf}\n\nKlick für Klick im Sprechtext-Dokument. Check-in (G) nur von ${DEMO.anker} bis 5 Minuten danach.\n\n${bloecke.join('\n')}`;
}

// ---------------------------------------------------------------- Folien

async function bauen() {
  const plan = zeitplan();
  const F = (nr) => plan.find((f) => f.nr === nr);
  const neu = (nr, masterName) => {
    const f = F(nr);
    const sectionTitle = f.reserve ? 'Reserve' : TEILE[f.teil].lang;
    const slide = pres.addSlide({ masterName, sectionTitle });
    slide.addNotes(notizen(f));
    return [slide, f];
  };

  TEILE.forEach((t) => pres.addSection({ title: t.lang }));
  pres.addSection({ title: 'Reserve' });

  // ------------------------------------------------ 1 Titel: Türanzeige „Belegt“
  {
    const [s, f] = neu(1, 'Tür belegt');
    s.addText('Abschlusspräsentation, Freitag, 4. Dezember 2026', { x: MX, y: 0.5, w: 8, h: 0.35, fontSize: 16, color: C.background1, margin: 0, isTextBox: true });
    s.addText(f.titel, { placeholder: 'title' });
    s.addText('Gruppe 3: Josef, Patrick, Oleksandr, Julian, Maksym', { x: MX, y: 1.98, w: 9, h: 0.4, fontSize: 20, color: C.background1, margin: 0, isTextBox: true });
    s.addText('10:15', { x: W - MX - 3, y: 0.5, w: 3, h: 0.95, fontSize: 54, bold: true, color: C.background1, align: 'right', valign: 'top', margin: 0, isTextBox: true });
    statusZeichen(s, 'belegt', MX, 3.2, 0.95, C.background1);
    s.addText('Belegt', { x: MX + 1.25, y: 2.72, w: 7, h: 1.9, fontSize: 110, bold: true, color: C.background1, margin: 0, valign: 'middle', charSpacing: -2, isTextBox: true });
    s.addText('bis 10:40', { x: MX, y: 4.5, w: 6, h: 0.75, fontSize: 40, bold: true, color: C.background1, margin: 0, valign: 'middle', isTextBox: true });

    s.addShape(pres.ShapeType.rect, { x: 0, y: 5.42, w: W, h: H - 5.42, fill: { color: C.background1 }, line: { type: 'none' }, objectName: 'Streifen unten' });
    s.addText('Heute', { x: MX, y: 5.56, w: 3, h: 0.4, fontSize: 20, bold: true, color: C.text1, margin: 0, isTextBox: true });
    s.addText(
      [{ text: 'Danach ', options: { color: C.text2 } }, { text: 'Fragen 10:35 bis 10:40', options: { bold: true, color: C.text1 } }],
      { x: W - MX - 6, y: 5.56, w: 6, h: 0.4, fontSize: 16, align: 'right', margin: 0, isTextBox: true },
    );
    const y = 6.08;
    const h = 0.5;
    s.addShape(pres.ShapeType.rect, { x: MX, y, w: INNEN, h, fill: { color: C.background2 }, line: { type: 'none' }, objectName: 'Tagesleiste' });
    const w20 = (INNEN * 20) / 25;
    s.addShape(pres.ShapeType.rect, { x: MX, y: y + 0.05, w: w20 - 0.03, h: h - 0.1, fill: { color: C.accent3 }, line: { type: 'none' }, objectName: 'Block Präsentation' });
    s.addText('Präsentation mit Live-Demo', { x: MX + 0.15, y: y + 0.05, w: w20 - 0.4, h: h - 0.1, fontSize: 13, bold: true, color: C.background1, margin: 0, valign: 'middle', isTextBox: true });
    s.addImage({ data: await schraffur(INNEN - w20 - 0.03, h - 0.1), x: MX + w20 + 0.03, y: y + 0.05, w: INNEN - w20 - 0.03, h: h - 0.1, altText: 'Reserviert: Fragen' });
    s.addText('Fragen', { x: MX + w20 + 0.03, y: y + 0.05, w: INNEN - w20 - 0.03, h: h - 0.1, fontSize: 13, bold: true, color: C.text1, align: 'center', margin: 0, valign: 'middle', isTextBox: true });
    s.addShape(pres.ShapeType.rect, { x: MX - 0.015, y: y - 0.08, w: 0.03, h: h + 0.16, fill: { color: C.text1 }, line: { type: 'none' }, objectName: 'Jetzt' });
    ['10:15', '10:20', '10:25', '10:30', '10:35', '10:40'].forEach((t, i) => {
      const x = MX + (INNEN * i) / 5;
      const letzte = i === 5;
      s.addText(t, { x: letzte ? x - 0.8 : x, y: y + h + 0.06, w: 0.8, h: 0.28, fontSize: 12, color: C.text2, align: letzte ? 'right' : 'left', margin: 0, isTextBox: true });
    });
  }

  // ------------------------------------------------ 2 Ablauf
  {
    const [s, f] = neu(2, 'Inhalt');
    s.addText(f.titel, { placeholder: 'title' });
    const y = 2.25;
    const h = 1.15;
    const luecke = 0.07;
    let min = 0;
    const unten = [
      null,
      ['Für Käufer und Anwender', 'Problem, Funktionen, Kosten, Bedienung'],
      ['Technik', 'Entscheidungen, Architektur, Ablauf, Skalierbarkeit'],
      null,
      ['Live-Demo', 'die laufende App auf unserer Testinstanz, danach eure Fragen'],
    ];
    for (let i = 0; i < TEILE.length; i++) {
      const t = TEILE[i];
      const x = MX + (min / GESAMT_MIN) * INNEN;
      const w = (t.minuten / GESAMT_MIN) * INNEN - luecke;
      if (t.name === 'Live-Demo') {
        s.addImage({ data: await schraffur(w, h, { deckkraft: 0.16 }), x, y, w, h, altText: 'Live-Demo, 10 Minuten' });
      } else {
        s.addShape(pres.ShapeType.rect, { x, y, w, h, fill: { color: C.background2 }, line: { type: 'none' }, objectName: `Teil ${t.name}` });
      }
      s.addText(
        t.minuten >= 4
          ? [{ text: String(t.minuten), options: { fontSize: 44, bold: true } }, { text: ' Min', options: { fontSize: 18 } }]
          : [{ text: String(t.minuten), options: { fontSize: 30, bold: true } }],
        { x: x + (t.minuten >= 4 ? 0.2 : 0), y, w: w - (t.minuten >= 4 ? 0.2 : 0), h, color: C.text1, margin: 0, valign: 'middle', align: t.minuten >= 4 ? 'left' : 'center', isTextBox: true },
      );
      if (unten[i]) {
        s.addText(
          [
            { text: unten[i][0], options: { bold: true, fontSize: 16, color: C.text1, breakLine: true } },
            { text: unten[i][1], options: { fontSize: 14, color: C.text2 } },
          ],
          { x, y: y + h + 0.14, w: w - 0.1, h: 0.95, margin: 0, valign: 'top', paraSpaceAfter: 2, isTextBox: true },
        );
      }
      min += t.minuten;
    }
    // Die zwei kurzen Teile (je 1 Minute) bekommen ihren Namen über dem Block
    const xFazit = MX + (TEILE.slice(0, TEILE.findIndex((t) => t.name === 'Fazit')).reduce((sum, t) => sum + t.minuten, 0) / GESAMT_MIN) * INNEN;
    s.addText('Einleitung', { x: MX, y: y - 0.42, w: 3, h: 0.32, fontSize: 16, bold: true, color: C.text1, margin: 0, isTextBox: true });
    s.addText('Fazit und Ausblick', { x: xFazit, y: y - 0.42, w: 3.5, h: 0.32, fontSize: 16, bold: true, color: C.text1, margin: 0, isTextBox: true });
    s.addText('danach Fragen', { x: W - MX - 3, y: y - 0.42, w: 3, h: 0.32, fontSize: 14, color: C.text2, align: 'right', margin: 0, isTextBox: true });

    s.addShape(pres.ShapeType.line, { x: MX, y: 4.72, w: INNEN, h: 0, line: { color: LINIE, width: 1 }, objectName: 'Trennlinie' });
    s.addText('Die drei Kriterien und wo sie beantwortet werden', { x: MX, y: 4.9, w: INNEN, h: 0.35, fontSize: 16, bold: true, color: C.text1, margin: 0, isTextBox: true });
    const krit = [
      ['wallet', 'Umsetzbarkeit und Kosten', 'Folie 5 und in der Demo'],
      ['smartphone', 'Benutzerfreundlichkeit', 'Folie 6 und in der Demo'],
      ['layers', 'Skalierbarkeit', 'Folie 10'],
    ];
    for (let i = 0; i < krit.length; i++) {
      const [sym, kopf, text] = krit[i];
      await punkt(s, { x: MX + i * (INNEN / 3), y: 5.42, w: INNEN / 3 - 0.3, symbol: sym, kopf, text, hoehe: 0.8 });
    }
    zeitleiste(s, f.von, f.teil);
  }

  // ------------------------------------------------ 3 Problem
  {
    const [s, f] = neu(3, 'Inhalt');
    s.addText(f.titel, { placeholder: 'title' });
    const links = [
      ['ghost', 'Geisterbuchungen', 'Räume sind reserviert, aber niemand kommt.'],
      ['search', 'Suche von Tür zu Tür', 'Nirgends steht, welcher Raum gerade wirklich frei ist.'],
      ['key-round', 'Altbau und Neubau', 'Türsystem hier, Schlüssel dort. Eine Lösung muss in beiden funktionieren.'],
    ];
    for (let i = 0; i < links.length; i++) {
      const [sym, kopf, text] = links[i];
      await punkt(s, { x: MX, y: 1.85 + i * 1.12, w: 5.3, symbol: sym, kopf, text, kopfPt: 19, textPt: 15, hoehe: 1.0 });
    }
    // rechts: Kalender gegen Wirklichkeit
    const x = 6.75;
    const w = W - MX - x;
    const sp = [1.45, 2.1, w - 3.55];
    s.addText('Raum', { x, y: 1.8, w: sp[0], h: 0.32, fontSize: 13, color: C.text2, margin: 0, isTextBox: true });
    s.addText('Im Kalender', { x: x + sp[0], y: 1.8, w: sp[1], h: 0.32, fontSize: 13, color: C.text2, margin: 0, isTextBox: true });
    s.addText('Im Raum', { x: x + sp[0] + sp[1], y: 1.8, w: sp[2], h: 0.32, fontSize: 13, color: C.text2, margin: 0, isTextBox: true });
    const zeilen = [
      ['I-0.12', 'gebucht 10 bis 12', 'niemand da', true],
      ['I-1.04', 'gebucht 10 bis 11', 'wird genutzt', false],
      ['II-1.07', 'gebucht 9 bis 13', 'niemand da', true],
      ['I-2.01', 'frei', 'frei, nur weiß es keiner', false],
    ];
    for (let i = 0; i < zeilen.length; i++) {
      const [raum, kal, wirk, geist] = zeilen[i];
      const y = 2.18 + i * 0.74;
      s.addShape(pres.ShapeType.line, { x, y, w, h: 0, line: { color: LINIE, width: 1 }, objectName: `Zeilenlinie ${i}` });
      s.addText(raum, { x, y: y + 0.08, w: sp[0], h: 0.58, fontSize: 20, bold: true, color: C.text1, margin: 0, valign: 'middle', isTextBox: true });
      s.addText(kal, { x: x + sp[0], y: y + 0.08, w: sp[1], h: 0.58, fontSize: 15, color: C.text1, margin: 0, valign: 'middle', isTextBox: true });
      if (geist) {
        s.addShape(pres.ShapeType.rect, { x: x + sp[0] + sp[1], y: y + 0.12, w: sp[2], h: 0.5, fill: { color: C.accent6 }, line: { type: 'none' }, objectName: `Geist ${i}` });
        s.addImage({ data: await icon('ghost', HEX.accent3), x: x + sp[0] + sp[1] + 0.12, y: y + 0.2, w: 0.34, h: 0.34, altText: '' });
      }
      s.addText(wirk, { x: x + sp[0] + sp[1] + (geist ? 0.58 : 0), y: y + 0.08, w: sp[2] - (geist ? 0.58 : 0), h: 0.58, fontSize: 15, bold: geist, color: C.text1, margin: 0, valign: 'middle', isTextBox: true });
    }
    s.addShape(pres.ShapeType.line, { x, y: 2.18 + 4 * 0.74, w, h: 0, line: { color: LINIE, width: 1 }, objectName: 'Zeilenlinie Ende' });
    s.addText('Beispiel zur Veranschaulichung, keine Messung', { x, y: 5.2, w, h: 0.28, fontSize: 11, color: C.text2, margin: 0, isTextBox: true });

    s.addShape(pres.ShapeType.rect, { x: MX, y: 5.62, w: INNEN, h: 0.78, fill: { color: C.accent4 }, line: { type: 'none' }, objectName: 'Antwort' });
    s.addText(
      [
        { text: 'Unsere Antwort: ', options: { bold: true } },
        { text: 'am Handy finden, in drei Schritten buchen. Wer nicht kommt, gibt den Raum nach 5 Minuten automatisch frei.' },
      ],
      { x: MX + 0.25, y: 5.62, w: INNEN - 0.5, h: 0.78, fontSize: 16, color: C.text1, margin: 0, valign: 'middle', isTextBox: true },
    );
    zeitleiste(s, f.von, f.teil);
  }

  // ------------------------------------------------ 4 Überblick: wie im Hotel
  {
    const [s, f] = neu(4, 'Inhalt');
    s.addText(f.titel, { placeholder: 'title' });
    const schritte = [
      ['calendar-check', 'Reservieren', 'Raum und Zeit wählen. Der Zugang steht sofort da, zum Beispiel ein PIN für die Tür.'],
      ['log-in', 'Einchecken', 'Ab Beginn 5 Minuten Zeit: Knopf in der App oder PIN an der Tür.'],
      ['log-out', 'Auschecken', 'Früher fertig? Auschecken, und der Raum ist sofort wieder frei.'],
    ];
    const bw = (INNEN - 2 * 0.5) / 3;
    for (let i = 0; i < 3; i++) {
      const [sym, kopf, text] = schritte[i];
      const x = MX + i * (bw + 0.5);
      s.addShape(pres.ShapeType.rect, { x, y: 1.8, w: bw, h: 1.72, fill: { color: C.background2 }, line: { type: 'none' }, objectName: `Schritt ${i + 1}` });
      s.addImage({ data: await icon(sym, HEX.dk1), x: x + 0.25, y: 2.0, w: 0.46, h: 0.46, altText: '' });
      s.addText(`${i + 1}  ${kopf}`, { x: x + 0.9, y: 1.98, w: bw - 1.1, h: 0.5, fontSize: 22, bold: true, color: C.text1, margin: 0, valign: 'middle', isTextBox: true });
      s.addText(text, { x: x + 0.25, y: 2.6, w: bw - 0.5, h: 0.82, fontSize: 14, color: C.text2, margin: 0, valign: 'top', isTextBox: true });
      if (i < 2) s.addImage({ data: await icon('chevron-right', HEX.dk2), x: x + bw + 0.05, y: 2.46, w: 0.4, h: 0.4, altText: '' });
    }
    s.addShape(pres.ShapeType.rect, { x: MX, y: 3.72, w: INNEN, h: 0.62, fill: { color: C.accent5 }, line: { type: 'none' }, objectName: 'Freigabe' });
    s.addImage({ data: await icon('timer', HEX.dk1), x: MX + 0.25, y: 3.84, w: 0.38, h: 0.38, altText: '' });
    s.addText(
      [{ text: 'Kein Check-in? ', options: { bold: true } }, { text: 'Nach 5 Minuten gibt die App den Raum automatisch wieder frei.' }],
      { x: MX + 0.85, y: 3.72, w: INNEN - 1.1, h: 0.62, fontSize: 16, color: C.text1, margin: 0, valign: 'middle', isTextBox: true },
    );

    // Ampel
    s.addText('Die Ampel an jedem Raum', { x: MX, y: 4.56, w: 5.6, h: 0.35, fontSize: 16, bold: true, color: C.text1, margin: 0, isTextBox: true });
    const ampel = [
      ['frei', 'Frei', 'niemand hat den Raum', C.accent1],
      ['reserviert', 'Reserviert', 'Buchung hat begonnen, Check-in läuft', '9A5B00'],
      ['belegt', 'Belegt', 'jemand ist eingecheckt', C.accent3],
    ];
    ampel.forEach(([art, wort, text, farbe], i) => {
      const y = 5.0 + i * 0.42;
      statusZeichen(s, art, MX + 0.04, y + 0.06, 0.24, farbe);
      s.addText(
        [{ text: wort, options: { bold: true, color: farbe } }, { text: '  ' + text, options: { color: C.text2 } }],
        { x: MX + 0.45, y, w: 5.2, h: 0.36, fontSize: 14, margin: 0, valign: 'middle', isTextBox: true },
      );
    });
    // Rollen
    const xr = 6.95;
    s.addText('Drei Rollen', { x: xr, y: 4.56, w: 5.6, h: 0.35, fontSize: 16, bold: true, color: C.text1, margin: 0, isTextBox: true });
    const rollen = [
      ['presentation', 'Lehrende und Mitarbeitende', 'alle Räume, auch als Serie'],
      ['graduation-cap', 'Studierende', 'nur freigegebene Räume'],
      ['settings', 'Verwaltung', 'Räume pflegen, Statistik'],
    ];
    for (let i = 0; i < rollen.length; i++) {
      const [sym, wer, was] = rollen[i];
      const y = 5.0 + i * 0.42;
      s.addImage({ data: await icon(sym, HEX.dk1), x: xr, y: y + 0.03, w: 0.3, h: 0.3, altText: '' });
      s.addText(
        [{ text: wer, options: { bold: true, color: C.text1 } }, { text: '  ' + was, options: { color: C.text2 } }],
        { x: xr + 0.45, y, w: W - MX - xr - 0.45, h: 0.36, fontSize: 14, margin: 0, valign: 'middle', isTextBox: true },
      );
    }
    zeitleiste(s, f.von, f.teil);
  }

  // ------------------------------------------------ 5 Kosten
  {
    const [s, f] = neu(5, 'Inhalt');
    s.addText(f.titel, { placeholder: 'title' });
    const pw = (INNEN - 0.4) / 2;
    const tafeln = [
      [C.accent6, 'trending-up', HEX.accent3, '30 Altbau-Türen elektronisch nachrüsten', '60.000–100.000 €', '2.000–3.300 € je Tür, dazu Lizenzen jedes Jahr'],
      [C.accent4, 'check', HEX.accent1, 'MCI Raumbuchung betreiben, rund', '30 € pro Monat', 'für einen Server. 0 € Lizenzen, Schlüsselbox 50–150 € je Altbau-Raum'],
    ];
    for (let i = 0; i < 2; i++) {
      const [flaeche, sym, symFarbe, oben, zahl, unten] = tafeln[i];
      const x = MX + i * (pw + 0.4);
      s.addShape(pres.ShapeType.rect, { x, y: 1.8, w: pw, h: 2.2, fill: { color: flaeche }, line: { type: 'none' }, objectName: `Kosten ${i + 1}` });
      s.addImage({ data: await icon(sym, symFarbe), x: x + pw - 0.75, y: 2.0, w: 0.45, h: 0.45, altText: '' });
      s.addText(oben, { x: x + 0.3, y: 1.98, w: pw - 1.2, h: 0.4, fontSize: 16, color: C.text1, margin: 0, valign: 'middle', isTextBox: true });
      s.addText(zahl, { x: x + 0.3, y: 2.42, w: pw - 0.6, h: 0.95, fontSize: 44, bold: true, color: C.text1, margin: 0, valign: 'middle', charSpacing: -1, isTextBox: true });
      s.addText(unten, { x: x + 0.3, y: 3.36, w: pw - 0.6, h: 0.5, fontSize: 14, color: C.text2, margin: 0, valign: 'top', isTextBox: true });
    }
    s.addText('Drei Zugangsarten, pro Raum einstellbar', { x: MX, y: 4.2, w: INNEN, h: 0.35, fontSize: 16, bold: true, color: C.text1, margin: 0, isTextBox: true });
    const arten = [
      ['lock-keyhole', 'Digital', 'Türsystem vorhanden: ein PIN pro Buchung, die Eingabe an der Tür ist der Check-in.'],
      ['key-round', 'Schlüsselbox', 'Altbau: Box mit Zahlencode neben der Tür, den Code zeigt die App.'],
      ['door-open', 'Offen', 'Unversperrter Raum: Check-in per Knopf in der App.'],
    ];
    for (let i = 0; i < 3; i++) {
      const [sym, kopf, text] = arten[i];
      await punkt(s, { x: MX + i * (INNEN / 3), y: 4.72, w: INNEN / 3 - 0.35, symbol: sym, kopf, text, hoehe: 1.1 });
    }
    s.addText('Einführen heißt: Räume eintragen, Link verschicken. Zahlen aus unserer Marktanalyse, Details im technischen Bericht.', {
      x: MX, y: 6.0, w: INNEN, h: 0.3, fontSize: 12, color: C.text2, margin: 0, isTextBox: true,
    });
    zeitleiste(s, f.von, f.teil);
  }

  // ------------------------------------------------ 6 Benutzerfreundlichkeit
  {
    const [s, f] = neu(6, 'Inhalt');
    s.addText(f.titel, { placeholder: 'title' });
    const links = [
      ['list-ordered', 'Drei Schritte', 'Raum wählen, Zeit wählen, bestätigen.'],
      ['circle-dot', 'Nie nur Farbe', 'Der Status steht immer mit Symbol und Wort da.'],
      ['accessibility', 'WCAG 2.2 AA als Maßstab', 'Tastatur vollständig, Kontraste gemessen, automatische Prüfung in den Tests.'],
      ['download', 'Ohne App Store', 'Läuft im Browser, lässt sich installieren, erinnert per Mitteilung.'],
    ];
    for (let i = 0; i < links.length; i++) {
      const [sym, kopf, text] = links[i];
      await punkt(s, { x: MX, y: 1.9 + i * 1.08, w: 5.25, symbol: sym, kopf, text, kopfPt: 19, textPt: 15, hoehe: 0.98 });
    }
    // Handys
    const hw = 1.84;
    const hh = (hw * 869) / 400;
    const x0 = W - MX - 3 * hw - 2 * 0.32;
    const handys = [
      ['handy-raumliste.png', '1  Raum finden', 'Handy: Raumliste mit Ampel und Tagesleiste je Raum'],
      ['handy-buchen.png', '2  Zeit wählen', 'Handy: Dialog Raum buchen mit Datum, Beginn, Ende und Dauer'],
      ['handy-bestaetigt.png', '3  Bestätigt, mit PIN', 'Handy: Buchung bestätigt mit PIN für die Tür und Check-in-Fenster'],
    ];
    for (let i = 0; i < 3; i++) {
      const [datei, unter, alt] = handys[i];
      const x = x0 + i * (hw + 0.32);
      s.addShape(pres.ShapeType.roundRect, { x: x - 0.03, y: 1.72, w: hw + 0.06, h: hh + 0.06, rectRadius: 0.2, fill: { color: C.background1 }, line: { color: LINIE, width: 1.25 }, objectName: `Handyrahmen ${i + 1}` });
      s.addImage({ data: await handy(datei), x, y: 1.75, w: hw, h: hh, altText: alt });
      s.addText(unter, { x, y: 1.75 + hh + 0.1, w: hw + 0.3, h: 0.3, fontSize: 13, bold: true, color: C.text1, margin: 0, isTextBox: true });
    }
    zeitleiste(s, f.von, f.teil);
  }

  // ------------------------------------------------ 7 Entscheidungen
  {
    const [s, f] = neu(7, 'Inhalt');
    s.addText(f.titel, { placeholder: 'title' });
    const zeilen = [
      ['layers', 'Ein Programm statt vieler Dienste', 'Ein Befehl startet alles, ein kleines Team kann es betreiben. Innen bleiben die Module getrennt (modularer Monolith).'],
      ['database', 'Die Datenbank verhindert Doppelbuchungen', 'Auch bei gleichzeitigen Anfragen bekommt nur eine Person den Raum. Die andere bekommt Vorschläge statt einer Fehlermeldung.'],
      ['calculator', 'Der Status wird berechnet, nicht gespeichert', 'Die Ampel stimmt auch dann, wenn ein Hintergrundprozess ausfällt.'],
      ['plug', 'Türen und Geräte hinter einer Schnittstelle', 'Heute Simulation, für Licht ein KNX-Adapter. Ein echtes Türsystem kommt später dazu, ohne Umbau der Buchung.'],
    ];
    const y0 = 1.8;
    const zh = 1.0;
    for (let i = 0; i < zeilen.length; i++) {
      const [sym, kopf, grund] = zeilen[i];
      const y = y0 + i * zh;
      s.addShape(pres.ShapeType.line, { x: MX, y, w: INNEN, h: 0, line: { color: LINIE, width: 1 }, objectName: `Linie ${i}` });
      s.addImage({ data: await icon(sym, HEX.dk1), x: MX, y: y + 0.28, w: 0.44, h: 0.44, altText: '' });
      s.addText(kopf, { x: MX + 0.7, y: y + 0.08, w: 4.55, h: zh - 0.16, fontSize: 19, bold: true, color: C.text1, margin: 0, valign: 'middle', isTextBox: true });
      s.addText(grund, { x: MX + 5.55, y: y + 0.08, w: INNEN - 5.55, h: zh - 0.16, fontSize: 15, color: C.text2, margin: 0, valign: 'middle', isTextBox: true });
    }
    s.addShape(pres.ShapeType.line, { x: MX, y: y0 + 4 * zh, w: INNEN, h: 0, line: { color: LINIE, width: 1 }, objectName: 'Linie Ende' });
    s.addText('Alle 20 Architekturentscheidungen mit ihren Alternativen stehen im technischen Bericht.', { x: MX, y: 6.0, w: INNEN, h: 0.3, fontSize: 12, color: C.text2, margin: 0, isTextBox: true });
    zeitleiste(s, f.von, f.teil);
  }

  // ------------------------------------------------ 8 Architektur
  {
    const [s, f] = neu(8, 'Inhalt');
    s.addText(f.titel, { placeholder: 'title' });
    const y = 1.85;
    const h = 2.45;
    const A = { x: MX, w: 2.95 };
    const B = { x: 4.6, w: 4.95 };
    const D = { x: 10.5, w: W - MX - 10.5 };
    const kasten = (k, name) => s.addShape(pres.ShapeType.rect, { x: k.x, y, w: k.w, h, fill: { color: C.background2 }, line: { type: 'none' }, objectName: name });
    kasten(A, 'Web-App');
    kasten(B, 'Server');
    kasten(D, 'Datenbank');
    s.addImage({ data: await icon('monitor-smartphone', HEX.dk1), x: A.x + 0.25, y: y + 0.22, w: 0.46, h: 0.46, altText: '' });
    s.addText([{ text: 'Web-App', options: { bold: true, fontSize: 20, color: C.text1, breakLine: true } }, { text: 'React, für Handy und Desktop, installierbar', options: { fontSize: 14, color: C.text2 } }],
      { x: A.x + 0.25, y: y + 0.85, w: A.w - 0.5, h: 1.4, margin: 0, valign: 'top', paraSpaceAfter: 4, isTextBox: true });
    s.addImage({ data: await icon('server', HEX.dk1), x: B.x + 0.25, y: y + 0.22, w: 0.46, h: 0.46, altText: '' });
    s.addText([{ text: 'Server: ein Programm', options: { bold: true, fontSize: 20, color: C.text1, breakLine: true } }, { text: 'Java, Spring Boot, innen nach Fachgebieten geteilt', options: { fontSize: 14, color: C.text2 } }],
      { x: B.x + 0.9, y: y + 0.16, w: B.w - 1.1, h: 0.85, margin: 0, valign: 'top', paraSpaceAfter: 3, isTextBox: true });
    const zeilen = [
      [['Nutzer', 0.9], ['Räume', 0.9], ['Buchung', 1.0], ['Raumstatus', 1.25]],
      [['Geräte', 0.9], ['Mitteilungen', 1.4], ['Statistik', 1.05]],
    ];
    zeilen.forEach((zeile, r) => {
      let mx = B.x + 0.25;
      const my = y + 1.25 + r * 0.54;
      zeile.forEach(([m, mw]) => {
        s.addShape(pres.ShapeType.rect, { x: mx, y: my, w: mw, h: 0.42, fill: { color: C.background1 }, line: { color: LINIE, width: 1 }, objectName: `Modul ${m}` });
        s.addText(m, { x: mx, y: my, w: mw, h: 0.42, fontSize: 13, color: C.text1, align: 'center', valign: 'middle', margin: 0, isTextBox: true });
        mx += mw + 0.1;
      });
    });
    s.addImage({ data: await icon('database', HEX.dk1), x: D.x + 0.25, y: y + 0.22, w: 0.46, h: 0.46, altText: '' });
    s.addText([{ text: 'Datenbank', options: { bold: true, fontSize: 20, color: C.text1, breakLine: true } }, { text: 'PostgreSQL: Buchungen und der Schutz vor Doppelbuchungen', options: { fontSize: 14, color: C.text2 } }],
      { x: D.x + 0.25, y: y + 0.85, w: D.w - 0.4, h: 1.5, margin: 0, valign: 'top', paraSpaceAfter: 4, isTextBox: true });
    // Pfeile
    const pfeil = (x1, x2, yy, name) => s.addShape(pres.ShapeType.line, { x: x1, y: yy, w: x2 - x1, h: 0, line: { color: C.text1, width: 1.75, beginArrowType: 'triangle', endArrowType: 'triangle' }, objectName: name });
    pfeil(A.x + A.w + 0.1, B.x - 0.1, y + h / 2, 'Pfeil App Server');
    pfeil(B.x + B.w + 0.1, D.x - 0.1, y + h / 2, 'Pfeil Server Datenbank');
    s.addText('Schnittstelle (REST)', { x: A.x + A.w, y: y + h / 2 + 0.1, w: B.x - A.x - A.w, h: 0.5, fontSize: 11, color: C.text2, align: 'center', valign: 'top', margin: 0, isTextBox: true });
    // Außenwelt
    const yu = 4.98;
    const aussen = [
      ['door-open', 'Türsystem', 'heute der Simulator'],
      ['lightbulb', 'Licht und Lüftung', 'Simulation, Licht auch über KNX'],
      ['bell', 'Mitteilung aufs Handy', 'Erinnerung vor Beginn (Web Push)'],
    ];
    const aw = 3.25;
    const ax0 = B.x + B.w / 2 - 1.5 * aw - 0.3;
    const mitte = (i) => ax0 + i * (aw + 0.3) + aw / 2;
    const gestrichelt = { color: C.text2, width: 1.25, dashType: 'dash' };
    const yb = y + h + 0.32;
    s.addShape(pres.ShapeType.line, { x: mitte(1), y: y + h, w: 0, h: yu - y - h, line: gestrichelt, objectName: 'Anschluss Mitte' });
    s.addShape(pres.ShapeType.line, { x: mitte(0), y: yb, w: mitte(2) - mitte(0), h: 0, line: gestrichelt, objectName: 'Anschluss quer' });
    for (const i of [0, 2]) s.addShape(pres.ShapeType.line, { x: mitte(i), y: yb, w: 0, h: yu - yb, line: gestrichelt, objectName: `Anschluss ${i}` });
    for (let i = 0; i < 3; i++) {
      const [sym, kopf, text] = aussen[i];
      const x = ax0 + i * (aw + 0.3);
      s.addShape(pres.ShapeType.rect, { x, y: yu, w: aw, h: 1.0, fill: { color: C.background1 }, line: { color: LINIE, width: 1.25 }, objectName: `Außen ${kopf}` });
      s.addImage({ data: await icon(sym, HEX.dk1), x: x + 0.22, y: yu + 0.3, w: 0.4, h: 0.4, altText: '' });
      s.addText([{ text: kopf, options: { bold: true, fontSize: 15, color: C.text1, breakLine: true } }, { text, options: { fontSize: 12.5, color: C.text2 } }],
        { x: x + 0.82, y: yu + 0.08, w: aw - 0.95, h: 0.84, margin: 0, valign: 'middle', isTextBox: true });
    }
    s.addText('Vereinfacht. Ein Befehl startet Datenbank, Server und App in Docker. Das vollständige Diagramm steht im technischen Bericht.', { x: MX, y: 6.2, w: INNEN - 1, h: 0.28, fontSize: 12, color: C.text2, margin: 0, isTextBox: true });
    zeitleiste(s, f.von, f.teil);
  }

  // ------------------------------------------------ 9 Ablauf Buchen bis Frei
  {
    const [s, f] = neu(9, 'Inhalt');
    s.addText(f.titel, { placeholder: 'title' });
    const y = 3.2;
    const h = 0.72;
    const b = [4.2, 1.95, 3.85, INNEN - 4.2 - 1.95 - 3.85];
    const xs = [MX, MX + b[0], MX + b[0] + b[1], MX + b[0] + b[1] + b[2]];
    s.addShape(pres.ShapeType.rect, { x: xs[0], y, w: b[0] - 0.04, h, fill: { color: C.background2 }, line: { type: 'none' }, objectName: 'Spur vor Beginn' });
    s.addText('gebucht, der Raum ist noch frei', { x: xs[0] + 0.2, y, w: b[0] - 0.4, h, fontSize: 14, color: C.text2, margin: 0, valign: 'middle', isTextBox: true });
    s.addImage({ data: await schraffur(b[1] - 0.04, h), x: xs[1], y, w: b[1] - 0.04, h, altText: 'Reserviert, 5 Minuten' });
    s.addShape(pres.ShapeType.rect, { x: xs[1] + 0.12, y: y + 0.12, w: b[1] - 0.28, h: h - 0.24, fill: { color: C.accent2 }, line: { type: 'none' }, objectName: 'Reserviert Schild' });
    s.addText([{ text: 'Reserviert', options: { bold: true } }, { text: ' 5 Min' }], { x: xs[1] + 0.12, y: y + 0.12, w: b[1] - 0.28, h: h - 0.24, fontSize: 14, color: C.text1, align: 'center', margin: 0, valign: 'middle', isTextBox: true });
    s.addShape(pres.ShapeType.rect, { x: xs[2], y, w: b[2] - 0.04, h, fill: { color: C.accent3 }, line: { type: 'none' }, objectName: 'Belegt' });
    s.addText('Belegt', { x: xs[2] + 0.2, y, w: b[2] - 0.4, h, fontSize: 16, bold: true, color: C.background1, margin: 0, valign: 'middle', isTextBox: true });
    s.addShape(pres.ShapeType.rect, { x: xs[3], y, w: b[3], h, fill: { color: C.accent1 }, line: { type: 'none' }, objectName: 'Frei' });
    s.addText('Frei', { x: xs[3] + 0.2, y, w: b[3] - 0.4, h, fontSize: 16, bold: true, color: C.background1, margin: 0, valign: 'middle', isTextBox: true });
    const ereignisse = [
      [xs[0], 2.05, 'Buchen', 'Regeln und Raum geprüft, der Zugang entsteht'],
      [xs[0] + 2.3, 1.8, 'Erinnerung', '5 Minuten vor Beginn'],
      [xs[1], 1.85, 'Beginn', 'die Frist zum Einchecken läuft'],
      [xs[2], 3.7, 'Check-in', 'Knopf in der App oder PIN an der Tür. Tür, Licht und Lüftung gehen an.'],
      [xs[3], b[3], 'Ende', 'oder Auschecken: Geräte aus'],
    ];
    ereignisse.forEach(([x, w, kopf, text]) => {
      s.addShape(pres.ShapeType.line, { x, y: 1.85, w: 0, h: y - 1.85 - 0.04, line: { color: C.text1, width: 1.25 }, objectName: `Strich ${kopf}` });
      s.addText([{ text: kopf, options: { bold: true, fontSize: 16, color: C.text1, breakLine: true } }, { text, options: { fontSize: 13, color: C.text2 } }],
        { x: x + 0.12, y: 1.85, w: w - 0.2, h: 1.25, margin: 0, valign: 'top', paraSpaceAfter: 2, isTextBox: true });
    });
    // ohne Check-in
    const yz = 4.75;
    s.addShape(pres.ShapeType.line, { x: xs[2], y: y + h + 0.04, w: 0, h: yz - y - h - 0.04, line: { color: C.text1, width: 1.25, dashType: 'dash' }, objectName: 'Abzweig' });
    s.addShape(pres.ShapeType.rect, { x: xs[2], y: yz, w: 2.6, h, fill: { color: C.accent1 }, line: { type: 'none' }, objectName: 'Frei ohne Check-in' });
    s.addText('Frei', { x: xs[2] + 0.2, y: yz, w: 2.2, h, fontSize: 16, bold: true, color: C.background1, margin: 0, valign: 'middle', isTextBox: true });
    s.addText([{ text: 'Kein Check-in nach 5 Minuten', options: { bold: true, fontSize: 16, color: C.text1, breakLine: true } }, { text: 'Das System gibt den Raum von selbst frei.', options: { fontSize: 13, color: C.text2 } }],
      { x: MX, y: yz - 0.05, w: xs[2] - MX - 0.3, h: h + 0.1, align: 'right', margin: 0, valign: 'middle', isTextBox: true });
    s.addText('Der PIN gilt nicht mehr, die Person bekommt einen Hinweis.', { x: xs[2] + 2.8, y: yz, w: W - MX - xs[2] - 2.8, h, fontSize: 13, color: C.text2, margin: 0, valign: 'middle', isTextBox: true });
    s.addText('Vereinfacht. Die Abläufe je Zugangsart (Digital, Schlüsselbox, Offen) stehen im technischen Bericht.', { x: MX, y: 6.0, w: INNEN, h: 0.28, fontSize: 12, color: C.text2, margin: 0, isTextBox: true });
    zeitleiste(s, f.von, f.teil);
  }

  // ------------------------------------------------ 10 Skalierbarkeit
  {
    const [s, f] = neu(10, 'Inhalt');
    s.addText(f.titel, { placeholder: 'title' });
    const links = [
      ['copy', 'Zustandsloser Server', 'Bei Bedarf laufen mehrere Instanzen nebeneinander.'],
      ['timer', 'Hintergrundaufgaben laufen nur einmal', 'Freigabe und Erinnerungen, abgesichert mit ShedLock.'],
      ['database', 'Die Datenbank schützt und sucht schnell', 'Schutz vor Doppelbuchung und Indizes für die Suche.'],
      ['link', 'Rollout ohne Installation', 'Web-App: Räume eintragen, Link verschicken.'],
    ];
    for (let i = 0; i < links.length; i++) {
      const [sym, kopf, text] = links[i];
      await punkt(s, { x: MX, y: 1.8 + i * 0.86, w: 6.35, symbol: sym, kopf, text, hoehe: 0.8 });
    }
    const px = 7.45;
    const pw = W - MX - px;
    const py = 1.8;
    const ph = 3.35;
    s.addShape(pres.ShapeType.rect, { x: px, y: py, w: pw, h: ph, fill: { color: C.accent4 }, line: { type: 'none' }, objectName: 'Lasttest' });
    s.addText('Gemessen im Lasttest', { x: px + 0.35, y: py + 0.2, w: pw - 0.7, h: 0.36, fontSize: 16, bold: true, color: C.text1, margin: 0, isTextBox: true });
    s.addText(LASTTEST.gross, { x: px + 0.35, y: py + 0.52, w: 2.6, h: 0.95, fontSize: 60, bold: true, color: C.text1, margin: 0, valign: 'middle', charSpacing: -1, isTextBox: true });
    s.addText(LASTTEST.unterGross.map((t2, i) => ({ text: t2, options: { breakLine: i === 0 } })), { x: px + 0.35, y: py + 1.46, w: pw - 0.7, h: 0.52, fontSize: 14, color: C.text1, margin: 0, valign: 'top', isTextBox: true });
    for (let i = 0; i < LASTTEST.punkte.length; i++) {
      const y = py + 2.12 + i * 0.38;
      s.addImage({ data: await icon('check', HEX.accent1), x: px + 0.35, y: y + 0.03, w: 0.28, h: 0.28, altText: '' });
      s.addText(LASTTEST.punkte[i], { x: px + 0.75, y, w: pw - 1.05, h: 0.34, fontSize: 14, color: C.text1, margin: 0, valign: 'top', isTextBox: true });
    }
    s.addShape(pres.ShapeType.rect, { x: MX, y: 5.35, w: INNEN, h: 0.95, fill: { color: C.background2 }, line: { type: 'none' }, objectName: 'Testumgebung' });
    s.addText(
      [{ text: 'Testumgebung: ', options: { bold: true, color: C.text1 } }, { text: LASTTEST.umgebung, options: { color: C.text2 } }],
      { x: MX + 0.25, y: 5.35, w: INNEN - 0.5, h: 0.95, fontSize: 13, margin: 0, valign: 'middle', isTextBox: true },
    );
    zeitleiste(s, f.von, f.teil);
  }

  // ------------------------------------------------ 11 Fazit: Türanzeige „Frei“
  {
    const [s, f] = neu(11, 'Tür frei');
    const band = 2.9;
    s.addShape(pres.ShapeType.rect, { x: 0, y: 0, w: W, h: band, fill: { color: C.accent1 }, line: { type: 'none' }, objectName: 'Band frei' });
    // QR-Code zur Testinstanz: nach der Demo springt man für die Fragen hierher zurück
    const qw = 2.3;
    const qx = W - MX - qw;
    const qy = 0.3;
    s.addShape(pres.ShapeType.rect, { x: qx, y: qy, w: qw, h: qw, fill: { color: C.background1 }, line: { type: 'none' }, objectName: 'QR Tafel' });
    s.addImage({ data: await qrCode(DEMO.adresse), x: qx + 0.14, y: qy + 0.14, w: qw - 0.28, h: qw - 0.28, altText: `QR-Code zur Testinstanz ${DEMO.adresse}` });
    s.addText(
      [
        { text: 'Selbst ausprobieren', options: { bold: true, fontSize: 22, breakLine: true } },
        { text: DEMO.adresse.replace('https://', ''), options: { fontSize: 17, breakLine: true } },
        { text: 'Testkonto antippen, schon angemeldet.', options: { fontSize: 13 } },
      ],
      { x: qx - 4.3, y: qy + 0.3, w: 4.05, h: 1.7, color: C.background1, align: 'right', valign: 'middle', margin: 0, paraSpaceAfter: 5, isTextBox: true },
    );
    s.addText(f.titel, { placeholder: 'title' });
    statusZeichen(s, 'frei', MX + 0.05, 1.12, 0.8, C.background1);
    s.addText('Frei', { x: MX + 1.15, y: 0.72, w: 4, h: 1.6, fontSize: 96, bold: true, color: C.background1, margin: 0, valign: 'middle', charSpacing: -2, isTextBox: true });
    s.addText('ab 10:40', { x: MX, y: 2.12, w: 4, h: 0.6, fontSize: 32, bold: true, color: C.background1, margin: 0, valign: 'middle', isTextBox: true });

    const spalten = [
      ['wallet', 'Umsetzbar und günstig', 'Läuft heute, in jedem Gebäude, ohne neue Hardware. Rund 30 € im Monat.'],
      ['smartphone', 'Benutzerfreundlich', 'Drei Schritte am Handy, barrierearm gebaut, eine Ampel mit Wort und Symbol.'],
      ['layers', 'Skalierbar', 'Mehr Räume, Gebäude und Instanzen ohne Umbau. Gemessen: 200 Nutzer in 6 ms, Grenze bei rund 6.500.'],
    ];
    for (let i = 0; i < 3; i++) {
      const [sym, kopf, text] = spalten[i];
      await punkt(s, { x: MX + i * (INNEN / 3), y: 3.3, w: INNEN / 3 - 0.35, symbol: sym, kopf, text, kopfPt: 18, textPt: 15, farbe: HEX.accent1, hoehe: 1.35 });
    }
    s.addShape(pres.ShapeType.line, { x: MX, y: 4.95, w: INNEN, h: 0, line: { color: LINIE, width: 1 }, objectName: 'Trennlinie' });
    s.addText('Als Nächstes', { x: MX, y: 5.15, w: 2.2, h: 0.4, fontSize: 16, bold: true, color: C.text1, margin: 0, valign: 'top', isTextBox: true });
    const naechstes = ['Anmeldung mit dem MCI-Konto', 'echte Türsysteme über die Schnittstelle', 'Standort aus dem MCI-Netz', 'Feiertage und Schließtage'];
    s.addText(
      naechstes.map((t2, i) => ({ text: t2, options: { bullet: true, breakLine: i < naechstes.length - 1 } })),
      { x: MX + 2.3, y: 5.12, w: 5.2, h: 1.3, fontSize: 14, color: C.text1, margin: 0, valign: 'top', paraSpaceAfter: 3, isTextBox: true },
    );
    s.addText(
      [{ text: 'Unterlagen', options: { bold: true, breakLine: true } }, { text: 'Code, Bedienungsanleitung und technischer Bericht folgen mit dem Portfolio am 18. Dezember.', options: { color: C.text2 } }],
      { x: 8.6, y: 5.15, w: W - MX - 8.6, h: 1.2, fontSize: 14, color: C.text1, margin: 0, valign: 'top', paraSpaceAfter: 3, isTextBox: true },
    );
    zeitleiste(s, f.von, f.teil);
  }

  // ------------------------------------------------ 12 Live-Demo: Türanzeige „Reserviert“
  {
    const [s, f] = neu(12, 'Tür reserviert');
    s.addImage({ data: await schraffur(W, 5.42, { deckkraft: 0.1, abstand: 40, breite: 14 }), x: 0, y: 0, w: W, h: 5.42, altText: '' });
    s.addText('Testinstanz im Internet: mci-book.mg-srv-tst.de', { x: MX, y: 0.5, w: 9, h: 0.35, fontSize: 16, color: C.text1, margin: 0, isTextBox: true });
    s.addText(f.titel, { placeholder: 'title' });
    s.addText('mit Testkonten und vier Wochen Testdaten', { x: MX, y: 1.98, w: 9, h: 0.4, fontSize: 20, color: C.text1, margin: 0, isTextBox: true });
    statusZeichen(s, 'reserviert', MX, 3.2, 0.95, C.text1);
    s.addText('Reserviert', { x: MX + 1.25, y: 2.72, w: 9, h: 1.9, fontSize: 110, bold: true, color: C.text1, margin: 0, valign: 'middle', charSpacing: -2, isTextBox: true });
    s.addText('für 10 Minuten', { x: MX, y: 4.5, w: 7, h: 0.75, fontSize: 40, bold: true, color: C.text1, margin: 0, valign: 'middle', isTextBox: true });

    s.addShape(pres.ShapeType.rect, { x: 0, y: 5.42, w: W, h: H - 5.42, fill: { color: C.background1 }, line: { type: 'none' }, objectName: 'Streifen unten' });
    s.addText('Stationen', { x: MX, y: 5.56, w: 3, h: 0.4, fontSize: 20, bold: true, color: C.text1, margin: 0, isTextBox: true });
    const stationen = [
      ['Lena bucht einen Raum', ['A', 'B', 'C']],
      ['Buchungen', ['D']],
      ['Sara', ['E']],
      ['Statistik', ['F']],
      ['Check-in', ['G']],
      ['Geräte', ['H']],
      ['Handy', ['J']],
    ];
    const dauer = (ids) => DEMO.bloecke.filter((b) => ids.includes(b.id)).reduce((sum, b) => sum + b.dauer, 0);
    const y = 6.08;
    const h = 0.5;
    let t = 0;
    stationen.forEach(([name, ids]) => {
      const d = dauer(ids);
      const x = MX + (t / 600) * INNEN;
      const w = (d / 600) * INNEN - 0.05;
      s.addShape(pres.ShapeType.rect, { x, y, w, h, fill: { color: C.background2 }, line: { type: 'none' }, objectName: `Station ${name}` });
      s.addText(name, { x: x + 0.08, y, w: w - 0.1, h, fontSize: 12, bold: true, color: C.text1, margin: 0, valign: 'middle', isTextBox: true });
      s.addText(mmss(t), { x, y: y + h + 0.06, w: 0.8, h: 0.28, fontSize: 12, color: C.text2, margin: 0, isTextBox: true });
      t += d;
    });
    s.addText('10:00', { x: W - MX - 0.8, y: y + h + 0.06, w: 0.8, h: 0.28, fontSize: 12, color: C.text2, align: 'right', margin: 0, isTextBox: true });
  }

  // ------------------------------------------------ 13 Reserve
  {
    const [s, f] = neu(13, 'Inhalt');
    s.addText(f.titel, { placeholder: 'title' });
    const kopf = (text) => ({ text, options: { bold: true, color: C.text1, fill: { color: C.background2 }, fontSize: 13 } });
    const zelle = (text, fett) => ({ text, options: { color: fett ? C.text1 : C.text2, bold: !!fett, fontSize: 14 } });
    s.addTable(
      [[kopf('Regel'), kopf('Wert'), kopf('Warum')], ...REGELN.map(([a, b2, c2]) => [zelle(a, true), zelle(b2, true), zelle(c2)])],
      { x: MX, y: 1.85, w: 7.6, colW: [1.75, 2.75, 3.1], rowH: 0.58, border: { type: 'solid', pt: 0.75, color: LINIE }, valign: 'middle', margin: [5, 9, 5, 9], objectName: 'Regeln' },
    );
    s.addText('Alle Werte sind Einstellungen, kein Programmcode.', { x: MX, y: 6.05, w: 7.6, h: 0.3, fontSize: 12, color: C.text2, margin: 0, isTextBox: true });
    const xr = 8.75;
    s.addText('Was die App noch nicht kann', { x: xr, y: 1.85, w: W - MX - xr, h: 0.4, fontSize: 18, bold: true, color: C.text1, margin: 0, isTextBox: true });
    s.addText(
      GRENZEN.map((g, i) => ({ text: g, options: { bullet: true, breakLine: i < GRENZEN.length - 1 } })),
      { x: xr, y: 2.4, w: W - MX - xr, h: 3.6, fontSize: 14, color: C.text1, margin: 0, valign: 'top', paraSpaceAfter: 9, isTextBox: true },
    );
  }

  // ------------------------------------------------ 14 Reserve: Lasttest
  if (fs.existsSync(LASTTEST_BILD)) {
    const [s, f] = neu(14, 'Inhalt');
    s.addText(f.titel, { placeholder: 'title' });
    const bh = 4.85;
    const bw = (bh * 16) / 9;
    s.addImage({ path: LASTTEST_BILD, x: MX, y: 1.55, w: bw, h: bh, altText: 'Diagramm: Antwortzeit (p50, p95, p99) bei 10 bis 16.000 gleichzeitigen Nutzern. Bis 4.000 Nutzer bleibt p95 unter 10 ms, bei 8.000 steigt es auf 148 ms, bei 16.000 auf 408 ms. Fehlerquote 0 %.' });
    const xr = MX + bw + 0.4;
    s.addText('So wurde gemessen', { x: xr, y: 1.75, w: W - MX - xr, h: 0.4, fontSize: 18, bold: true, color: C.text1, margin: 0, isTextBox: true });
    const punkte = [
      'Testumgebung: eine Backend-Instanz mit Datenbank in Docker, 5 CPU-Kerne und 4,8 GB RAM für alles',
      'k6 spielt Personen nach: alle 15 s die Raumliste, dazu buchen und stornieren',
      'Grenze bei etwa 3.250 Anfragen pro Sekunde: CPU voll, Datenbank nicht',
      'Netzlaufzeit nicht enthalten, mehrere Instanzen nicht gemessen',
    ];
    s.addText(
      punkte.map((t2, i) => ({ text: t2, options: { bullet: true, breakLine: i < punkte.length - 1 } })),
      { x: xr, y: 2.3, w: W - MX - xr, h: 3.8, fontSize: 14, color: C.text1, margin: 0, valign: 'top', paraSpaceAfter: 9, isTextBox: true },
    );
  } else {
    console.warn(`Ohne Reservefolie 14: ${LASTTEST_BILD} fehlt (kommt mit INT-48).`);
  }

  await pres.writeFile({ fileName: ZIEL });
  if (APPLY_THEME) {
    const { applyTheme } = require(APPLY_THEME);
    await applyTheme(ZIEL, THEME);
  }
  console.log(`geschrieben: ${ZIEL}`);
}

bauen().catch((e) => {
  console.error(e);
  process.exit(1);
});
