import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Locator, type Page } from '@playwright/test';

/** Regeln von axe-core für WCAG 2.0, 2.1 und 2.2, jeweils Stufe A und AA (CLAUDE.md: WCAG 2.2 AA). */
export const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

/**
 * Prüft die Seite mit axe-core und schlägt bei jedem Verstoß fehl. Die Meldung nennt je Element
 * Regel, Gewichtung, Kurzbeschreibung, Ziel (CSS-Selektor) und den Link zur Erklärung; der ganze
 * Bericht hängt als JSON am Testergebnis (HTML-Report). Regeln werden hier nicht abgeschaltet:
 * Verstöße behebt man in der App.
 */
export async function expectNoAxeViolations(page: Page, where: string): Promise<void> {
  const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
  await test.info().attach(`axe ${where}`, {
    body: JSON.stringify(results.violations, null, 2),
    contentType: 'application/json',
  });
  const found = results.violations.flatMap((violation) =>
    violation.nodes.map(
      (node) =>
        `${violation.id} [${violation.impact ?? 'ohne Gewichtung'}] ${violation.help} | ` +
        `Ziel: ${node.target.join(' ')} | ${violation.helpUrl}`,
    ),
  );
  expect(found, `axe-Verstöße (WCAG 2.2 AA) auf „${where}“`).toEqual([]);
}

/**
 * Wartet, bis ein Element still steht: gleiche Lage, Größe und volle Deckkraft über zwei Frames.
 * Sheets und Dialoge blenden mit einer Feder ein; mitten in der Bewegung meldete axe sonst
 * Kontraste halb durchsichtiger Schrift.
 */
export async function waitUntilStill(locator: Locator): Promise<void> {
  await expect
    .poll(() =>
      locator.evaluate(
        (element) =>
          new Promise<boolean>((resolve) => {
            const read = () => {
              const box = element.getBoundingClientRect();
              const { opacity } = getComputedStyle(element);
              return `${box.x},${box.y},${box.width},${box.height},${opacity}`;
            };
            const before = read();
            requestAnimationFrame(() =>
              requestAnimationFrame(() =>
                resolve(read() === before && getComputedStyle(element).opacity === '1'),
              ),
            );
          }),
      ),
    )
    .toBe(true);
}
