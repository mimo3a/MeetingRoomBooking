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

/** Größe der Bilder: 16:9 für die Folien, Full HD. */
export const FRAME = { width: 1920, height: 1080 };

/**
 * Kleinste Schrift im fertigen Bild (Pixel bei 1920 × 1080). 28 px sind auf einer 16:9-Folie rund
 * 14 pt, so groß wie die Beschriftung eines Diagramms am Beamer mindestens sein sollte.
 */
export const MIN_FONT_PX = 28;

/** Höchstens so stark wird ein kleines Diagramm vergrößert, damit es nicht aufgeblasen wirkt. */
export const MAX_SCALE = 1.5;

/** Name des Attributs am SVG mit dem Fingerabdruck der Quelle, aus der es gemacht ist. */
export const HASH_ATTRIBUTE = 'data-quelle';

/** Name des Attributs am SVG mit der kleinsten Schrift im fertigen Bild (Pixel bei 1920 × 1080). */
export const FONT_ATTRIBUTE = 'data-kleinste-schrift';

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

/** Kleinste Schrift, die im SVG steht (`data-kleinste-schrift="29.1"`), oder null. */
export function svgSmallestFont(svg) {
  const match = new RegExp(`${FONT_ATTRIBUTE}="([0-9]+(?:[.][0-9]+)?)"`).exec(svg);
  return match ? Number(match[1]) : null;
}

/**
 * Ausschnitt im Format 16:9 um den Inhalt eines Diagramms (Koordinaten der `viewBox`): mit Rand,
 * mittig, nie stärker vergrößert als `MAX_SCALE`. `scale` sagt, wie viele Pixel des fertigen Bilds
 * eine Einheit des Diagramms sind.
 */
export function frame16x9(box) {
  const pad = Math.max(24, 0.03 * Math.max(box.width, box.height));
  const width = Math.max(
    box.width + 2 * pad,
    ((box.height + 2 * pad) * FRAME.width) / FRAME.height,
    FRAME.width / MAX_SCALE,
  );
  const height = (width * FRAME.height) / FRAME.width;
  return {
    x: box.x - (width - box.width) / 2,
    y: box.y - (height - box.height) / 2,
    width,
    height,
    scale: FRAME.width / width,
  };
}

/** Alle Farben `#rrggbb` eines Textes, klein geschrieben. */
export function hexColors(text) {
  return new Set([...text.matchAll(/#[0-9a-fA-F]{6}\b/g)].map((match) => match[0].toLowerCase()));
}

/** Breite und Höhe eines PNG aus dem Kopf (IHDR). */
export function pngSize(bytes) {
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
}
