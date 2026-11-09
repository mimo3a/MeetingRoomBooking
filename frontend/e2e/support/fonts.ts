import { expect, type Page } from '@playwright/test';

/** Schrift der App (`src/index.css`, Noto Sans mit Breiten-Achse, selbst gehostet). */
const APP_FONT = '600 16px "Noto Sans Variable"';

/**
 * Wartet, bis die Schrift der App geladen ist, und bricht ab, wenn sie nicht lädt. Die App lädt
 * sie mit `font-display: swap`: Bis die Datei da ist, steht der Text in der Systemschrift, und die
 * ist anders breit (der Titel im Header breiter, der Text in Auswahlfeldern schmaler). Tests, die
 * Umbrüche und Breiten messen, messen sonst die Systemschrift. So im dritten Probe-Merge (08.11.):
 * Vite lieferte die Schrift nicht aus (`node_modules` als Verknüpfung außerhalb des Ordners), die
 * Tests meldeten „Buchunge|n“ im Header statt der fehlenden Schrift.
 */
export async function expectAppFont(page: Page): Promise<void> {
  const loaded = await page.evaluate(async (font) => {
    try {
      await document.fonts.load(font);
    } catch {
      // Datei nicht geladen: das zeigt `check` unten
    }
    await document.fonts.ready;
    return document.fonts.check(font);
  }, APP_FONT);
  expect(
    loaded,
    'Schrift der App (Noto Sans Variable) geladen; ohne sie misst der Test die Systemschrift',
  ).toBe(true);
}
