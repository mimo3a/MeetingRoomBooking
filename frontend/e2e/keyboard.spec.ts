import { expect, test, type Locator, type Page } from '@playwright/test';
import { signIn } from './support/auth';
import { expectFocusVisible, focusedName } from './support/focus';
import { seedRoom, seedUsers } from './support/seed';

/**
 * Bedienung nur mit der Tastatur (INT-46, WCAG 2.1.1, 2.4.3, 2.4.7, 2.4.11): die Wege, die im
 * Durchgang wichtig waren und dort Mängel hatten. Jeder Schritt läuft über Tab, Enter, Leertaste,
 * Pfeiltasten und Escape; geklickt wird nicht.
 */

/** Drückt Tab (bzw. Umschalt+Tab), bis `isTarget` für das fokussierte Element stimmt. */
async function tabUntil(
  page: Page,
  isTarget: () => Promise<boolean>,
  { key = 'Tab', max = 80 }: { key?: 'Tab' | 'Shift+Tab'; max?: number } = {},
): Promise<void> {
  for (let step = 0; step < max; step++) {
    await page.keyboard.press(key);
    if (await isTarget()) return;
  }
  throw new Error(`Nach ${max}× ${key} nicht am Ziel, Fokus auf ${await focusedName(page)}`);
}

const isFocused = (locator: Locator) => () =>
  locator.evaluate((element) => element === document.activeElement);

test.describe('Bedienung ohne Maus', () => {
  test('Filter: schnell getippte Werte bleiben stehen', async ({ page }) => {
    await signIn(page, seedUsers.user);
    await page.goto('/');
    const seats = page
      .getByRole('complementary', { name: 'Filter' })
      .getByLabel('Sitzplätze mindestens', { exact: true });
    await tabUntil(page, isFocused(seats));
    // Tasten ohne Pause wie beim schnellen Tippen; vorher blieb von „12“ nur „2“ (Bug INT-68)
    await page.keyboard.type('12');
    await expect(seats).toHaveValue('12');
    await expect(page).toHaveURL(/plaetze=12(&|$)/);
  });

  test('Raumformular: jedes Feld bleibt mit Fokus sichtbar, Escape führt zurück zur Zeile', async ({
    page,
  }) => {
    const room = seedRoom('I-0.12 Besprechung');
    await signIn(page, seedUsers.admin);
    await page.goto('/verwaltung');
    const building = page.getByRole('button', { name: new RegExp(`^${room.building},`) });
    await tabUntil(page, isFocused(building));
    await page.keyboard.press('Enter');
    await expect(building).toHaveAttribute('aria-expanded', 'true');

    const row = page.getByRole('button', { name: new RegExp(`^${room.name},`) });
    await tabUntil(page, isFocused(row));
    await page.keyboard.press('Enter');
    const sheet = page.getByRole('dialog', { name: 'Raum bearbeiten' });
    await expect(sheet).toBeVisible();

    // Einmal rundherum: Name … Kästchen … Speichern, Schließen. Die Kästchen lagen vorher beim
    // Fokus unter der Fußzeile des Sheets oder unter dem Fensterrand (Bug INT-67)
    const seen = new Set<string>();
    for (let step = 0; step < 40; step++) {
      await page.keyboard.press('Tab');
      const name = await focusedName(page);
      if (seen.has(name)) break;
      seen.add(name);
      expect(
        await sheet.evaluate((dialog) => dialog.contains(document.activeElement)),
        `Fokus bleibt im Sheet (${name})`,
      ).toBe(true);
      await expectFocusVisible(page);
    }
    expect(seen.size, 'Felder im Raumformular').toBeGreaterThan(15);
    expect([...seen].join(' | ')).toContain('Für Studierende buchbar');

    // Ohne Änderung schließt Escape sofort, der Fokus steht wieder auf der Zeile
    await page.keyboard.press('Escape');
    await expect(sheet).toBeHidden();
    await expect(row).toBeFocused();
  });
});

test.describe('Bedienung ohne Maus bei 200 % Zoom', () => {
  // 200 % in einem Full-HD-Fenster: rund 960 × 475 CSS-Pixel, Layout mit Filterspalte
  test.use({ viewport: { width: 960, height: 475 }, deviceScaleFactor: 2 });

  test('Filterspalte: die unteren Filter bleiben mit Fokus sichtbar', async ({ page }) => {
    // Die lange Liste (alle Räume aufgeklappt) lässt die Spalte kleben; vorher lagen die unteren
    // Filter dann unter dem Fensterrand (Bug INT-67)
    await signIn(page, seedUsers.user);
    await page.goto('/?plaetze=1');
    const filters = page.getByRole('complementary', { name: 'Filter' });
    const lastRoom = page.getByRole('link', { name: 'IV-1.06 Projektraum', exact: true });
    await expect(lastRoom).toBeVisible();

    // Von der letzten Raumkarte rückwärts in die Filter
    await lastRoom.focus();
    const accessible = filters.getByRole('checkbox', { name: 'Nur barrierefreie Räume' });
    await tabUntil(page, isFocused(accessible), { key: 'Shift+Tab' });
    await expectFocusVisible(page);
    await page.keyboard.press('Space');
    await expect(accessible).toBeChecked();

    const seats = filters.getByLabel('Sitzplätze mindestens', { exact: true });
    await tabUntil(page, isFocused(seats), { key: 'Shift+Tab' });
    await expectFocusVisible(page);
  });
});
