import { expect, type Page } from '@playwright/test';

/** Was gerade den Fokus hat, so beschrieben, wie ein Mensch es sieht (für Fehlermeldungen). */
export async function focusedName(page: Page): Promise<string> {
  return page.evaluate(() => {
    const element = document.activeElement;
    if (!element || element === document.body) return '<body>';
    const label = element instanceof HTMLInputElement ? element.labels?.[0]?.textContent : null;
    const name = element.getAttribute('aria-label') ?? label ?? element.textContent ?? '';
    return `${element.tagName.toLowerCase()} „${name.trim().replace(/\s+/g, ' ').slice(0, 60)}“`;
  });
}

/**
 * Prüft, dass das fokussierte Element zu sehen ist (WCAG 2.4.11, Fokus nicht verdeckt): Es liegt
 * im Fenster, in jedem Vorfahren, der Überlauf abschneidet (Sheet, Filterspalte), und in seiner
 * Mitte liegt nichts anderes darüber (Header, Fußzeile eines Sheets). Bei einem Kästchen zählt die
 * Beschriftung, denn das Kästchen selbst ist unsichtbar und der Fokusrahmen liegt um sie.
 */
export async function expectFocusVisible(page: Page): Promise<void> {
  const problem = await page.evaluate(() => {
    const element = document.activeElement;
    if (!element || element === document.body) return 'Fokus liegt auf body';
    const target =
      element instanceof HTMLInputElement && element.type === 'checkbox'
        ? (element.closest('label') ?? element)
        : element;
    const box = target.getBoundingClientRect();
    const clips: { top: number; bottom: number; left: number; right: number }[] = [
      { top: 0, bottom: window.innerHeight, left: 0, right: window.innerWidth },
    ];
    for (let parent = target.parentElement; parent; parent = parent.parentElement) {
      const style = getComputedStyle(parent);
      if (style.overflowX !== 'visible' || style.overflowY !== 'visible') {
        clips.push(parent.getBoundingClientRect());
      }
    }
    for (const clip of clips) {
      if (
        box.top < clip.top - 1 ||
        box.bottom > clip.bottom + 1 ||
        box.left < clip.left - 1 ||
        box.right > clip.right + 1
      ) {
        return `außerhalb des sichtbaren Bereichs (${Math.round(box.top)}..${Math.round(box.bottom)}, Bereich ${Math.round(clip.top)}..${Math.round(clip.bottom)})`;
      }
    }
    const onTop = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
    if (!onTop || !(target.contains(onTop) || onTop.contains(target))) {
      return `verdeckt von ${onTop ? onTop.tagName.toLowerCase() : 'nichts'}`;
    }
    return null;
  });
  expect(problem, `Fokus auf ${await focusedName(page)}`).toBeNull();
}
