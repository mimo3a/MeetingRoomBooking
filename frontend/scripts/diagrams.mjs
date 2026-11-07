/**
 * Gemeinsame Teile für die Diagramme in docs/diagrams (INT-91): von `render-diagrams.mjs` (macht
 * aus jeder Quelle `*.mmd` ein SVG und ein PNG) und von `diagrams.test.mjs` (prüft, dass die Bilder
 * zur Quelle passen). Ohne Abhängigkeiten, nur Node.
 */
import { createHash } from 'node:crypto';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
export const repo = resolve(here, '../..');
export const diagramDir = resolve(repo, 'docs/diagrams');

/**
 * Jedes Bild ist eine ganze Folie im Format 16:9 (Full HD): oben der Titel, darunter das Diagramm.
 * Auf der Folie füllt das Bild die ganze Fläche, eine eigene Titelzeile braucht die Folie nicht.
 */
export const FRAME = { width: 1920, height: 1080 };

/** Titel oben links im Bild (Pixel bei 1920 × 1080): fett, Grundlinie bei `baseline`. */
export const TITLE = { x: 56, baseline: 86, size: 52 };

/** Fläche unter dem Titel, in der das Diagramm mittig steht (Pixel bei 1920 × 1080). */
export const AREA = { x: 56, y: 126, width: FRAME.width - 112, height: FRAME.height - 126 - 32 };

/** In dieser Schriftgröße zeichnet Mermaid jede Beschriftung (vor dem Einpassen ins Bild). */
export const BASE_FONT_PX = 36;

/**
 * Kleinste Schrift im fertigen Bild (Pixel bei 1920 × 1080). Eine 16:9-Folie ist 540 pt hoch, ein
 * Pixel also 0,5 pt: 36 px sind 18 pt, so groß soll Text am Beamer mindestens sein. Das gilt, weil
 * das Bild die ganze Folie füllt (Titel im Bild); unter einer zusätzlichen Titelzeile würde es
 * kleiner.
 */
export const MIN_FONT_PX = 36;

/**
 * Bilder im Manual (docs/manual) stehen 130 mm breit im PDF (`manual-pdf.mjs`): 42 px sind dort
 * rund 8 pt. Kleinere Diagramme gehören nicht ins Manual.
 */
export const MANUAL_MIN_FONT_PX = 42;

/** Höchstens so stark wird ein kleines Diagramm vergrößert, damit es nicht aufgeblasen wirkt. */
export const MAX_SCALE = 1.5;

/** Name des Attributs am SVG mit dem Fingerabdruck der Quelle, aus der es gemacht ist. */
export const HASH_ATTRIBUTE = 'data-quelle';

/** Name des Attributs am SVG mit der kleinsten Schrift im fertigen Bild (Pixel bei 1920 × 1080). */
export const FONT_ATTRIBUTE = 'data-kleinste-schrift';

/**
 * Name des Attributs am SVG mit der Zahl der Fehler im Bild, die das Skript misst: Linie durch eine
 * Beschriftung oder unter ihrem weißen Kasten, Beschriftungen übereinander, Text ragt aus einer Form
 * mit runden Enden.
 */
export const PROBLEMS_ATTRIBUTE = 'data-probleme';

/** Schlüsselwort des Textblocks im PNG, der den Fingerabdruck der Quelle trägt. */
export const PNG_HASH_KEYWORD = 'quelle';

/** Zeilenenden wie in Git (die Arbeitskopien haben unter Windows CRLF), ohne BOM. */
export function normalizeSource(text) {
  return text.replace(/^﻿/, '').replace(/\r\n?/g, '\n');
}

/** Fingerabdruck einer Quelle: gleich unter Windows und Linux, ändert sich mit jedem Zeichen. */
export function sourceHash(text) {
  return createHash('sha256').update(normalizeSource(text), 'utf8').digest('hex');
}

/** Fingerabdruck, der im SVG steht (`data-quelle="sha256:…"`), oder null. */
export function svgSourceHash(svg) {
  const match = new RegExp(`${HASH_ATTRIBUTE}="sha256:([0-9a-f]{64})"`).exec(svg);
  return match ? match[1] : null;
}

/** Kleinste Schrift, die im SVG steht (`data-kleinste-schrift="36.0"`), oder null. */
export function svgSmallestFont(svg) {
  return numberAttribute(svg, FONT_ATTRIBUTE);
}

/** Zahl der gemessenen Fehler, die im SVG steht (`data-probleme="0"`), oder null. */
export function svgProblems(svg) {
  return numberAttribute(svg, PROBLEMS_ATTRIBUTE);
}

function numberAttribute(svg, name) {
  const match = new RegExp(`<svg[^>]* ${name}="([0-9]+(?:[.][0-9]+)?)"`).exec(svg);
  return match ? Number(match[1]) : null;
}

/** Titel aus `accTitle` der Quelle, oder null. */
export function sourceTitle(source) {
  const match = /^\s*accTitle:\s*(.+?)\s*$/m.exec(normalizeSource(source));
  return match ? match[1] : null;
}

/**
 * Diagramme einer Familie (gleicher Anfang des Namens) stehen auf Folien nebeneinander und haben
 * deshalb dieselbe Schriftgröße: die größte, bei der alle in die Fläche passen.
 */
export function familyOf(name) {
  return /^(use-cases|ablauf|sonderfall)-/.exec(name)?.[1] ?? name;
}

/**
 * So stark lässt sich ein Diagramm mit dem Inhalt `box` (Koordinaten der `viewBox`) vergrößern,
 * damit es in die Fläche unter dem Titel passt; höchstens `MAX_SCALE`. Unter 1 wird es verkleinert,
 * die Schrift dann kleiner als `BASE_FONT_PX`.
 */
export function fitScale(box) {
  return Math.min(MAX_SCALE, AREA.width / box.width, AREA.height / box.height);
}

/**
 * Ausschnitt (`viewBox`) im Format 16:9, in dem der Inhalt `box` mit dem Maßstab `scale` (Pixel des
 * fertigen Bilds je Einheit des Diagramms) mittig in der Fläche unter dem Titel steht.
 */
export function frameFor(box, scale) {
  return {
    x: box.x - (AREA.x + (AREA.width - box.width * scale) / 2) / scale,
    y: box.y - (AREA.y + (AREA.height - box.height * scale) / 2) / scale,
    width: FRAME.width / scale,
    height: FRAME.height / scale,
    scale,
  };
}

/**
 * Läuft eine Linie durch oder unter einer Beschriftung? `points` sind Punkte auf der Linie, `label.text`
 * der Kasten des Texts und `label.background` der weiße Kasten dahinter (nur Beschriftungen an
 * Pfeilen haben einen, sonst null); alle in Pixeln mit left, right, top, bottom. Den Text darf die
 * Linie nicht schneiden (2 px Spielraum, die Zeilenhöhe lässt Luft um die Buchstaben). Den weißen
 * Kasten darf ihr Strich (halbe Breite `halfStroke`) nicht einmal berühren: Er liegt über den Linien,
 * die Linie sähe dort unterbrochen aus. Ergebnis 'durch', 'unter' oder null.
 *
 * Läuft auch im Browser (`render-diagrams.mjs` gibt den Quelltext der Seite mit), deshalb ohne
 * Bezug auf etwas außerhalb der Funktion.
 */
export function lineUnderLabel(points, label, halfStroke) {
  const inside = (p, r, margin) =>
    p.x > r.left + margin &&
    p.x < r.right - margin &&
    p.y > r.top + margin &&
    p.y < r.bottom - margin;
  if (points.some((p) => inside(p, label.text, 2))) return 'durch';
  if (label.background && points.some((p) => inside(p, label.background, -halfStroke))) {
    return 'unter';
  }
  return null;
}

/** Alle Farben `#rrggbb` eines Textes, klein geschrieben. */
export function hexColors(text) {
  return new Set([...text.matchAll(/#[0-9a-fA-F]{6}\b/g)].map((match) => match[0].toLowerCase()));
}

/** Breite und Höhe eines PNG aus dem Kopf (IHDR). */
export function pngSize(bytes) {
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
}

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function crc32(bytes) {
  let c = 0xffffffff;
  for (const byte of bytes) c = CRC_TABLE[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/**
 * Hängt an ein PNG einen Textblock (`tEXt`, Latin-1) direkt nach dem Kopf an, etwa den
 * Fingerabdruck der Quelle. Das Bild selbst bleibt gleich.
 */
export function withPngText(png, keyword, text) {
  const data = Buffer.from(`${keyword}\0${text}`, 'latin1');
  const chunk = Buffer.alloc(12 + data.length);
  chunk.writeUInt32BE(data.length, 0);
  chunk.write('tEXt', 4, 'latin1');
  data.copy(chunk, 8);
  chunk.writeUInt32BE(crc32(chunk.subarray(4, 8 + data.length)), 8 + data.length);
  const afterHeader = 8 + 12 + png.readUInt32BE(8);
  return Buffer.concat([png.subarray(0, afterHeader), chunk, png.subarray(afterHeader)]);
}

/** Alle Textblöcke (`tEXt`) eines PNG als { Schlüsselwort: Text }; Blöcke mit falscher Prüfsumme fehlen. */
export function pngTexts(png) {
  const texts = {};
  for (let at = 8; at + 12 <= png.length;) {
    const length = png.readUInt32BE(at);
    const type = png.toString('latin1', at + 4, at + 8);
    const end = at + 12 + length;
    if (end > png.length) break;
    if (
      type === 'tEXt' &&
      png.readUInt32BE(at + 8 + length) === crc32(png.subarray(at + 4, at + 8 + length))
    ) {
      const data = png.toString('latin1', at + 8, at + 8 + length);
      const split = data.indexOf('\0');
      texts[data.slice(0, split)] = data.slice(split + 1);
    }
    at = end;
  }
  return texts;
}
