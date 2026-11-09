/**
 * Setzt das Benutzer-Manual (docs/manual/*.md, INT-53) zu einem PDF zusammen:
 * `npm run manual:pdf` → docs/manual/MCI-Raumbuchung-Manual.pdf (A4, nicht im Repository).
 *
 * Ohne neue Abhängigkeiten: Ein kleiner Umsetzer macht aus dem Markdown HTML (nur das, was das
 * Manual braucht: Überschriften, Absätze, Listen auch verschachtelt, Tabellen, Zitate, Code, Bilder,
 * Links, fett), Playwright druckt es mit dem installierten Chrome als PDF. Abschnitte zwischen
 * `<!-- pdf:aus -->` und `<!-- pdf:an -->` (Hinweise fürs Team) bleiben draußen. Hat das PDF mehr
 * als 20 Seiten (Vorgabe von INT-53), endet das Skript mit Fehler.
 *
 * Browser wie bei den E2E-Tests: E2E_BROWSER_CHANNEL (Standard `chrome`, `chromium` = Chromium von
 * Playwright, `msedge` = Edge).
 */
import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from '@playwright/test';

const here = dirname(fileURLToPath(import.meta.url));
const repo = resolve(here, '../..');
const manualDir = join(repo, 'docs/manual');
const output = join(manualDir, 'MCI-Raumbuchung-Manual.pdf');
const MAX_PAGES = 20;
/**
 * Reihenfolge im PDF, wie die Tabelle in docs/manual/README.md. Die Übersicht und „Für alle“
 * teilen sich die erste Seite (sonst blieben dort zwei Drittel leer); „Für Admins“ und die Technik
 * beginnen auf einer neuen Seite. Direkt an schließen das kurze Kapitel für Studierende (ergänzt
 * „Für alle“) und die Türanzeige (gehört zum Teil für Admins). Wie viel Platz bis 20 Seiten bleibt,
 * steht in TASKS.md bei INT-53 (Seitenbudget).
 */
const parts = [
  { file: 'README.md', newPage: false },
  { file: 'nutzer.md', newPage: false },
  { file: 'studierende.md', newPage: false },
  { file: 'admin.md', newPage: true },
  { file: 'tuerranzeige.md', newPage: false },
  { file: 'technik.md', newPage: true },
];
const chapters = parts.map((part) => part.file);
/** Maßstab der Bilder in mm je Pixel: 1280 Pixel breite Bilder werden 154 mm breit. */
const MM_PER_PX = 0.12;
/**
 * Diagramme aus docs/diagrams (INT-91) sind 1920 × 1080 für Folien und hätten mit MM_PER_PX volle
 * Breite. 130 mm sparen je Bild rund 27 mm Höhe (Seitenbudget, siehe oben). Ins Manual kommen nur
 * Diagramme mit mindestens 42 px Schrift, das sind hier rund 2,8 mm (8 pt); das prüft
 * `diagrams.test.mjs` (MANUAL_MIN_FONT_PX).
 */
const DIAGRAM_MM = 130;

const escapeHtml = (text) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Anker wie bei GitHub und Gitea: klein, ohne Satzzeichen, Leerzeichen als Bindestrich. */
const slug = (text) =>
  text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s_-]/gu, '')
    .trim()
    .replace(/\s/g, '-');

const chapterId = (file) => `kapitel-${file.replace(/\.md$/, '').toLowerCase()}`;

/** Breite und Höhe eines PNG aus dem Kopf (IHDR). */
function pngSize(path) {
  const bytes = readFileSync(path);
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
}

function image(alt, src) {
  const path = resolve(manualDir, src);
  const { width } = pngSize(path);
  const diagram = path.startsWith(join(repo, 'docs/diagrams'));
  const mm = diagram ? DIAGRAM_MM.toFixed(1) : (width * MM_PER_PX).toFixed(1);
  return `<img src="${pathToFileURL(path).href}" alt="${alt}" style="width:${mm}mm">`;
}

function link(label, href, file) {
  if (/^https?:/.test(href)) return `<a href="${href}">${label}</a>`;
  const [target, anchor] = href.split('#');
  if (!target) return `<a href="#${chapterId(file)}--${anchor}">${label}</a>`;
  if (chapters.includes(target)) {
    return `<a href="#${chapterId(target)}${anchor ? `--${anchor}` : ''}">${label}</a>`;
  }
  // Datei außerhalb des Manuals: im PDF der Pfad im Repository
  const path = relative(repo, resolve(manualDir, target)).replace(/\\/g, '/');
  return label === path ? `<code>${path}</code>` : `${label} (<code>${path}</code>)`;
}

/** Text innerhalb eines Blocks: Code, Bilder, Links, fett; `\` am Zeilenende ist ein Umbruch. */
function inline(text, file) {
  const codes = [];
  let html = text.replace(/`([^`]+)`/g, (_, code) => {
    codes.push(code);
    return `\u0000${codes.length - 1}\u0000`;
  });
  html = escapeHtml(html)
    .replace(/!\[([^\]]*)\]\(([^)]+)\)/g, (_, alt, src) => image(alt, src))
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, label, href) => link(label, href, file))
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\\\u0001/g, '<br>')
    .replace(/\u0001/g, ' ');
  return html.replace(
    /\u0000(\d+)\u0000/g,
    (_, index) => `<code>${escapeHtml(codes[index])}</code>`,
  );
}

/** Zeilen eines Absatzes oder Listenpunkts verbinden; `\u0001` markiert die Zeilenwechsel. */
const joinLines = (lines) => lines.map((line) => line.trim()).join('\u0001');

const indentOf = (line) => line.length - line.trimStart().length;
const LIST_ITEM = /^(\s*)(\d+\.|-)\s+(.*)$/;
const isBlank = (line) => line.trim() === '';

function startsBlock(line, next) {
  return (
    /^#{1,6}\s/.test(line) ||
    /^```/.test(line) ||
    /^>/.test(line) ||
    LIST_ITEM.test(line) ||
    /^<!--/.test(line) ||
    (/^\|/.test(line) && next !== undefined && /^\|[\s:|-]+\|\s*$/.test(next))
  );
}

function parseList(lines, start, file) {
  const first = LIST_ITEM.exec(lines[start]);
  const base = first[1].length;
  const ordered = /\d/.test(first[2]);
  const items = [];
  let i = start;
  while (i < lines.length) {
    const match = LIST_ITEM.exec(lines[i]);
    if (!match || match[1].length !== base || /\d/.test(match[2]) !== ordered) break;
    const contentIndent = match[1].length + match[2].length + 1;
    const text = [match[3]];
    const children = [];
    i += 1;
    while (i < lines.length) {
      const line = lines[i];
      if (isBlank(line)) {
        let next = i + 1;
        while (next < lines.length && isBlank(lines[next])) next += 1;
        if (next < lines.length && indentOf(lines[next]) >= contentIndent) {
          i = next;
          continue;
        }
        break;
      }
      const nested = LIST_ITEM.exec(line);
      if (nested && nested[1].length >= contentIndent) {
        const [html, after] = parseList(lines, i, file);
        children.push(html);
        i = after;
        continue;
      }
      if (nested || indentOf(line) < contentIndent) break;
      text.push(line);
      i += 1;
    }
    items.push(`<li>${inline(joinLines(text), file)}${children.join('')}</li>`);
  }
  const tag = ordered ? 'ol' : 'ul';
  return [`<${tag}>${items.join('')}</${tag}>`, i];
}

function cells(row) {
  return row
    .trim()
    .replace(/^\||\|$/g, '')
    .split('|')
    .map((cell) => cell.trim());
}

function render(lines, file) {
  const html = [];
  let i = 0;
  let h1Seen = false;
  while (i < lines.length) {
    const line = lines[i];
    if (/<!--\s*pdf:aus\s*-->/.test(line)) {
      while (i < lines.length && !/<!--\s*pdf:an\s*-->/.test(lines[i])) i += 1;
      i += 1;
      continue;
    }
    if (/^<!--/.test(line)) {
      while (i < lines.length && !/-->/.test(lines[i])) i += 1;
      i += 1;
      continue;
    }
    if (isBlank(line)) {
      i += 1;
      continue;
    }
    const heading = /^(#{1,6})\s+(.*)$/.exec(line);
    if (heading) {
      const level = heading[1].length;
      const id =
        level === 1 && !h1Seen ? chapterId(file) : `${chapterId(file)}--${slug(heading[2])}`;
      if (level === 1) h1Seen = true;
      html.push(`<h${level} id="${id}">${inline(heading[2], file)}</h${level}>`);
      i += 1;
      continue;
    }
    if (/^```/.test(line)) {
      const code = [];
      i += 1;
      while (i < lines.length && !/^```/.test(lines[i])) code.push(lines[i++]);
      i += 1;
      html.push(`<pre><code>${escapeHtml(code.join('\n'))}</code></pre>`);
      continue;
    }
    if (/^>/.test(line)) {
      const quoted = [];
      while (i < lines.length && /^>/.test(lines[i])) quoted.push(lines[i++].replace(/^> ?/, ''));
      html.push(`<blockquote>${render(quoted, file)}</blockquote>`);
      continue;
    }
    if (LIST_ITEM.test(line)) {
      const [list, after] = parseList(lines, i, file);
      html.push(list);
      i = after;
      continue;
    }
    if (/^\|/.test(line) && /^\|[\s:|-]+\|\s*$/.test(lines[i + 1] ?? '')) {
      const head = cells(line);
      i += 2;
      const rows = [];
      while (i < lines.length && /^\|/.test(lines[i])) rows.push(cells(lines[i++]));
      const th = head.map((cell) => `<th>${inline(cell, file)}</th>`).join('');
      const body = rows
        .map((row) => `<tr>${row.map((cell) => `<td>${inline(cell, file)}</td>`).join('')}</tr>`)
        .join('');
      html.push(`<table><thead><tr>${th}</tr></thead><tbody>${body}</tbody></table>`);
      continue;
    }
    const paragraph = [line];
    i += 1;
    while (i < lines.length && !isBlank(lines[i]) && !startsBlock(lines[i], lines[i + 1])) {
      paragraph.push(lines[i++]);
    }
    const onlyImages = paragraph.every((entry) => /^!\[[^\]]*\]\([^)]+\)\s*$/.test(entry.trim()));
    html.push(
      onlyImages
        ? `<p class="bilder">${paragraph.map((entry) => inline(entry.trim(), file)).join('')}</p>`
        : `<p>${inline(joinLines(paragraph), file)}</p>`,
    );
  }
  return html.join('\n');
}

const fontUrl = pathToFileURL(
  join(
    here,
    '../node_modules/@fontsource-variable/noto-sans/files/noto-sans-latin-wdth-normal.woff2',
  ),
).href;

const css = `
@font-face { font-family: 'Noto Sans'; src: url('${fontUrl}') format('woff2');
  font-weight: 100 900; font-stretch: 62.5% 100%; }
/* Ränder, Zeilenhöhe und Abstände um Überschriften und Listenpunkte knapp (Seitenbudget INT-53,
   08.11.): vorher 16/16/18 mm, Zeilenhöhe 1,42, h2 6 mm und h3 4 mm darüber, Listenpunkte 1 mm */
@page { size: A4; margin: 14mm 14mm 16mm; }
* { box-sizing: border-box; }
html { font-family: 'Noto Sans', sans-serif; font-size: 9.5pt; line-height: 1.38; color: #10202f; }
body { margin: 0; }
h1, h2, h3 { font-stretch: 75%; font-weight: 700; line-height: 1.1; break-after: avoid; }
h1 { font-size: 24pt; margin: 0 0 4mm; padding-top: 2mm; border-top: 1.2mm solid #f49b00; }
h2 { font-size: 15pt; margin: 5mm 0 1.5mm; }
h3 { font-size: 12pt; margin: 3.5mm 0 1.2mm; }
.neue-seite { break-before: page; }
p { margin: 0 0 2mm; }
ol, ul { margin: 0 0 2mm; padding-left: 6mm; }
li { margin: 0 0 0.6mm; }
li > ol, li > ul { margin-top: 1mm; }
strong { font-weight: 650; }
a { color: #004983; }
code { font-family: Consolas, 'Courier New', monospace; font-size: 8.5pt; background: #f6f7f8;
  padding: 0 0.6mm; border-radius: 0.6mm; }
pre { background: #f6f7f8; padding: 2mm 3mm; border-radius: 1mm; white-space: pre-wrap;
  break-inside: avoid; }
pre code { background: none; padding: 0; }
table { border-collapse: collapse; width: 100%; margin: 0 0 3mm; break-inside: avoid; }
th, td { text-align: left; vertical-align: top; padding: 1.2mm 2mm 1.2mm 0; border-bottom: 0.2mm solid #dfe4ea; }
th { font-weight: 650; border-bottom-color: #10202f; }
blockquote { margin: 0 0 3mm; padding: 2mm 3mm; background: #f6f7f8; border-left: 1mm solid #004983;
  break-inside: avoid; }
blockquote > :last-child { margin-bottom: 0; }
p.bilder { display: flex; gap: 4mm; align-items: flex-start; margin: 1mm 0 3mm; break-inside: avoid; }
img { display: block; max-width: 100%; border: 0.2mm solid #dfe4ea; break-inside: avoid; }
`;

const body = parts
  .map(({ file, newPage }) => {
    const lines = readFileSync(join(manualDir, file), 'utf8').split(/\r?\n/);
    return `<section${newPage ? ' class="neue-seite"' : ''}>${render(lines, file)}</section>`;
  })
  .join('\n');

const htmlPath = join(tmpdir(), `mrb-manual-${process.pid}.html`);
writeFileSync(
  htmlPath,
  `<!doctype html><html lang="de"><head><meta charset="utf-8"><title>Benutzer-Manual MCI Raumbuchung</title><style>${css}</style></head><body>${body}</body></html>`,
);

const requested = process.env.E2E_BROWSER_CHANNEL ?? 'chrome';
const channel = requested === '' || requested === 'chromium' ? undefined : requested;
const browser = await chromium.launch({ channel });
try {
  const page = await browser.newPage();
  await page.goto(pathToFileURL(htmlPath).href);
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  await page.pdf({
    path: output,
    format: 'A4',
    preferCSSPageSize: true,
    printBackground: true,
    displayHeaderFooter: true,
    headerTemplate: '<span></span>',
    footerTemplate:
      '<div style="width:100%;font-size:7pt;color:#4a5868;padding:0 14mm;display:flex;justify-content:space-between;font-family:sans-serif"><span>Benutzer-Manual MCI Raumbuchung</span><span>Seite <span class="pageNumber"></span> von <span class="totalPages"></span></span></div>',
    outline: true,
    tagged: true,
  });
} finally {
  await browser.close();
  rmSync(htmlPath, { force: true });
}

const pages = (readFileSync(output, 'latin1').match(/\/Type\s*\/Page(?!s)/g) ?? []).length;
console.log(`${relative(repo, output)}: ${pages} Seiten`);
if (pages > MAX_PAGES) {
  console.error(`Zu lang: höchstens ${MAX_PAGES} Seiten (INT-53).`);
  process.exit(1);
}
