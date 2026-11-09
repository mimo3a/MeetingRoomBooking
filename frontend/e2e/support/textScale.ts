import type { CDPSession, Locator, Page } from '@playwright/test';

/**
 * Hilfen für große Schrift (WCAG 1.4.4, 1.4.10, INT-46): Schrift des Browsers vergrößern, seitliches
 * Scrollen messen und Wörter finden, die mitten im Wort ohne Trennstrich umbrechen.
 */

const sessions = new WeakMap<Page, CDPSession>();

/**
 * Stellt die Schriftgröße des Browsers auf `percent` Prozent, wie die Einstellung „Schriftgröße“ in
 * Chrome (16 px sind 100 %). Über das DevTools-Protokoll, also nur in Chrome und Chromium (die
 * Projekte in playwright.config.ts). Anders als `html { font-size }` in der Seite wachsen damit auch
 * Media Queries in rem mit, wie bei einer echten Einstellung. Gilt für die Seite, auch nach einem
 * Seitenwechsel, und wirkt sofort.
 */
export async function setTextScale(page: Page, percent: number): Promise<void> {
  let session = sessions.get(page);
  if (!session) {
    session = await page.context().newCDPSession(page);
    sessions.set(page, session);
  }
  await session.send('Page.setFontSizes', {
    fontSizes: {
      standard: Math.round((16 * percent) / 100),
      fixed: Math.round((13 * percent) / 100),
    },
  });
}

/** Schriftgröße der Wurzel in px (für die Vorbedingung „die Vergrößerung greift“). */
export async function rootFontSize(page: Page): Promise<number> {
  return page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).fontSize));
}

export interface SidewaysScroll {
  /** Wie weit die Seite seitlich scrollen kann, in px (0: gar nicht). */
  scrollX: number;
  /** Sichtbare Elemente, die über den rechten Rand ragen, mit der Länge in px (für die Meldung). */
  beyond: string[];
}

/**
 * Seitliches Scrollen der Seite und was über den rechten Rand ragt. Bereiche, die in sich scrollen
 * (das Raster der Belegung), zählen nicht: das ist erlaubt (WCAG 1.4.10, zweidimensionale Inhalte).
 */
export async function sidewaysScroll(page: Page): Promise<SidewaysScroll> {
  return page.evaluate(() => {
    const width = document.documentElement.clientWidth;
    const scrollsItself = (element: Element) => {
      for (let node = element.parentElement; node; node = node.parentElement) {
        const { overflowX } = getComputedStyle(node);
        if (overflowX === 'auto' || overflowX === 'scroll') return true;
      }
      return false;
    };
    const beyond: string[] = [];
    for (const element of document.body.querySelectorAll('*')) {
      const box = element.getBoundingClientRect();
      if (box.width === 0 || box.right <= width + 0.5 || scrollsItself(element)) continue;
      const text = (element.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 40);
      beyond.push(
        `${element.tagName.toLowerCase()} „${text}“ +${Math.round(box.right - width)} px`,
      );
    }
    return {
      scrollX: document.documentElement.scrollWidth - width,
      beyond: beyond.slice(0, 10),
    };
  });
}

/**
 * Wörter in den Elementen, die über zwei Zeilen laufen, ohne dass am Zeilenende ein Trennstrich
 * steht (weicher Trennstrich U+00AD, Bindestrich) oder ein Schrägstrich: „Buchunge|n“. Text nur für
 * Screenreader (`sr-only`) zählt nicht. Gemessen wird je Zeichen, in welcher Zeile es steht.
 */
export async function wordsBrokenMidWord(locator: Locator): Promise<string[]> {
  return locator.evaluateAll((elements) => {
    const allowedBefore = new Set(['\u00AD', '-', '\u2010', '/', '\u2013']);
    const invisible = (element: Element) => {
      for (let node: Element | null = element; node; node = node.parentElement) {
        const style = getComputedStyle(node);
        if (style.display === 'none' || style.visibility === 'hidden') return true;
        if (style.position === 'absolute' && style.clip !== 'auto' && style.clip !== '')
          return true;
        if (style.clipPath !== 'none') return true;
      }
      return false;
    };
    const lineOf = (text: Text, index: number) => {
      const range = document.createRange();
      range.setStart(text, index);
      range.setEnd(text, index + 1);
      const boxes = [...range.getClientRects()].filter((box) => box.width > 0);
      const box = boxes[boxes.length - 1];
      return box ? box.top + box.height / 2 : null;
    };
    const found: string[] = [];
    for (const element of elements) {
      const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        const text = node as Text;
        if (!text.parentElement || invisible(text.parentElement)) continue;
        for (const match of text.data.matchAll(/\S+/g)) {
          const start = match.index ?? 0;
          const word = match[0];
          let previous: number | null = null;
          // Zeilen des Worts f\u00FCr die Meldung, ein weicher Trennstrich als \u201E-\u201C
          let shown = '';
          let bad = false;
          for (let index = 0; index < word.length; index += 1) {
            const character = word.charAt(index);
            const line = lineOf(text, start + index);
            if (line !== null && previous !== null && Math.abs(line - previous) > 2) {
              if (!allowedBefore.has(word.charAt(index - 1))) bad = true;
              shown += '|';
            }
            if (line !== null) previous = line;
            shown += character === '\u00AD' ? '-' : character;
          }
          if (bad) found.push(shown);
        }
      }
    }
    return found;
  });
}

/**
 * Elemente (meist Schaltflächen), deren Inhalt breiter ist als sie selbst: Die Beschriftung ragt
 * über den Rahmen hinaus oder wird abgeschnitten, auch wenn die Seite nicht seitlich scrollt.
 */
export async function contentWiderThanBox(locator: Locator): Promise<string[]> {
  return locator.evaluateAll((elements) =>
    elements
      .filter((element) => element.scrollWidth > element.clientWidth + 1)
      .map(
        (element) =>
          `„${(element.textContent ?? '').trim()}“ +${element.scrollWidth - element.clientWidth} px`,
      ),
  );
}

/**
 * Schaltflächen, deren Beschriftung in den Innenabstand ragt: Sie steht dann schief oder läuft über
 * den Rand, auch wenn `contentWiderThanBox` nichts merkt (der Text bleibt im Innenabstand). Gemessen
 * wird der Text samt Zeichen gegen den Inhaltsbereich (Rahmen und Innenabstand abgezogen).
 */
export async function labelsInPadding(locator: Locator): Promise<string[]> {
  return locator.evaluateAll((elements) =>
    elements.flatMap((element) => {
      const box = element.getBoundingClientRect();
      const style = getComputedStyle(element);
      const left = box.left + parseFloat(style.borderLeftWidth) + parseFloat(style.paddingLeft);
      const right = box.right - parseFloat(style.borderRightWidth) - parseFloat(style.paddingRight);
      const range = document.createRange();
      range.selectNodeContents(element);
      const rects = [...range.getClientRects()].filter((rect) => rect.width > 0);
      if (rects.length === 0) return [];
      const over = Math.max(
        left - Math.min(...rects.map((rect) => rect.left)),
        Math.max(...rects.map((rect) => rect.right)) - right,
      );
      return over > 1
        ? [`„${(element.textContent ?? '').trim()}“ ${Math.round(over)} px im Innenabstand`]
        : [];
    }),
  );
}

/**
 * Was an einem Dialog oder Sheet seitlich übersteht. `sidewaysScroll` sieht das nicht: Der Dialog
 * liegt mit fester Position über der Seite, das Dokument wird davon nicht breiter. Gemeldet wird der
 * Dialog selbst, wenn er über das Fenster ragt, jeder Bereich darin, der seitlich scrollt (auch der
 * Dialog), jedes sichtbare Element und jeder Text, der links oder rechts über den Dialog hinausragt
 * (Text auch dann, wenn sein Element im Dialog bleibt und er nur über dessen Rahmen hinausläuft).
 */
export async function overflowInDialog(dialog: Locator): Promise<string[]> {
  return dialog.evaluate((root) => {
    const describe = (element: Element) =>
      `${element.tagName.toLowerCase()} „${(element.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 40)}“`;
    const found: string[] = [];
    const box = root.getBoundingClientRect();
    const width = document.documentElement.clientWidth;
    const beyondDialog = (rect: DOMRect) => Math.max(rect.right - box.right, box.left - rect.left);
    if (box.left < -0.5 || box.right > width + 0.5) {
      found.push(
        `${describe(root)} liegt bei ${Math.round(box.left)} bis ${Math.round(box.right)} px`,
      );
    }
    for (const element of [root, ...root.querySelectorAll('*')]) {
      const { overflowX } = getComputedStyle(element);
      const scrolls = overflowX === 'auto' || overflowX === 'scroll';
      if (scrolls && element.scrollWidth > element.clientWidth + 1) {
        found.push(`${describe(element)} scrollt +${element.scrollWidth - element.clientWidth} px`);
      }
      if (element === root) continue;
      const inner = element.getBoundingClientRect();
      if (inner.width === 0) continue;
      const beyond = beyondDialog(inner);
      if (beyond > 0.5) found.push(`${describe(element)} +${Math.round(beyond)} px`);
    }
    // Text nur für Screenreader (`sr-only`: abgeschnitten, 1 px breit) läuft unsichtbar weiter
    const invisible = (element: Element | null) => {
      for (let node = element; node && node !== root; node = node.parentElement) {
        const style = getComputedStyle(node);
        if (style.display === 'none' || style.visibility === 'hidden') return true;
        if (style.position === 'absolute' && style.clip !== 'auto' && style.clip !== '') {
          return true;
        }
        if (style.clipPath !== 'none') return true;
      }
      return false;
    };
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      if (!node.textContent?.trim() || invisible(node.parentElement)) continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      for (const rect of range.getClientRects()) {
        const beyond = beyondDialog(rect);
        if (rect.width > 0 && beyond > 0.5) {
          found.push(`Text „${node.textContent.trim().slice(0, 40)}“ +${Math.round(beyond)} px`);
          break;
        }
      }
    }
    return found.slice(0, 10);
  });
}

/**
 * Eingabefelder, die schmaler sind als ihr Inhalt: Ein Zeitfeld schneidet dann die Minuten ab
 * („11:3“), ohne dass `scrollWidth` etwas merkt. Verglichen wird mit einer Kopie mit `width: auto`
 * (wie in time-fields.spec.ts); das Format und damit die Breite kommen von der Sprache des Browsers.
 */
export async function fieldsNarrowerThanContent(locator: Locator): Promise<string[]> {
  return locator.evaluateAll((fields) =>
    (fields as HTMLInputElement[]).flatMap((field) => {
      const clone = field.cloneNode() as HTMLInputElement;
      clone.style.width = 'auto';
      clone.style.minWidth = '0';
      clone.style.position = 'absolute';
      clone.style.visibility = 'hidden';
      field.parentElement!.append(clone);
      const natural = clone.getBoundingClientRect().width;
      clone.remove();
      const width = field.getBoundingClientRect().width;
      const label = field.labels?.[0]?.textContent?.trim() ?? field.getAttribute('type');
      return width + 0.5 < natural
        ? [`„${label}“ ${Math.round(width)} px breit, Inhalt braucht ${Math.round(natural)} px`]
        : [];
    }),
  );
}
