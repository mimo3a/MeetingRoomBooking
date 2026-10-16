import { expect, test, type Locator, type Page } from '@playwright/test';
import { signIn } from './support/auth';
import { waitUntilStill } from './support/axe';
import { seedUsers } from './support/seed';

/**
 * Zeitfelder zeigen ihren ganzen Inhalt (Bug INT-74). Das Format von `<input type="time">` kommt
 * von der Sprache des Browsers, nicht von der Seite: In englischem Chrome steht dort „07:00 AM“
 * (rund 133 px breit statt 102 px mit „07:00“). Die Felder der Öffnungszeiten (112 px) und Von/Bis
 * in der 16 rem breiten Filterspalte (je 122 px) schnitten „AM“/„PM“ ab, aus 22:00 wurde „10:00 P“.
 * Der Test startet Chrome deshalb mit englischer Oberfläche; die Seite bleibt deutsch.
 */
test.use({ launchOptions: { args: ['--lang=en-US'] } });

/** Wie breit das Feld mit `width: auto` wäre, also mit seinem ganzen Inhalt. */
async function naturalWidth(field: Locator): Promise<number> {
  return field.evaluate((element) => {
    const clone = element.cloneNode() as HTMLInputElement;
    clone.style.width = 'auto';
    clone.style.minWidth = '0';
    clone.style.position = 'absolute';
    clone.style.visibility = 'hidden';
    element.parentElement!.append(clone);
    const width = clone.getBoundingClientRect().width;
    clone.remove();
    return width;
  });
}

async function expectWholeContent(page: Page, field: Locator, name: string) {
  const natural = await naturalWidth(field);
  const box = await field.boundingBox();
  expect(box, `${name} ist sichtbar`).not.toBeNull();
  expect(
    box!.width,
    `${name}: ${Math.round(box!.width)} px breit, Inhalt braucht ${Math.round(natural)} px`,
  ).toBeGreaterThanOrEqual(natural - 0.5);
  // Das Feld ragt nirgends über die Seite hinaus
  expect(box!.x + box!.width).toBeLessThanOrEqual(page.viewportSize()!.width);
}

test.describe('Zeitfelder mit englischer Oberfläche von Chrome', () => {
  test('Filter Von/Bis in der Seitenspalte zeigen „AM“/„PM“ ganz', async ({ page }) => {
    await signIn(page, seedUsers.user);
    await page.goto('/?von=10:00&bis=22:00');
    const filters = page.getByRole('complementary', { name: 'Filter' });
    const from = filters.getByLabel('Von', { exact: true });
    const to = filters.getByLabel('Bis', { exact: true });
    await expect(to).toHaveValue('22:00');
    // Ohne englisches Format wäre der Test wirkungslos: dann passen die Felder immer
    expect(await naturalWidth(to), 'Zeitfeld im englischen Format („10:00 PM“)').toBeGreaterThan(
      125,
    );
    await expectWholeContent(page, from, 'Von');
    await expectWholeContent(page, to, 'Bis');
  });

  test('Öffnungszeiten im Gebäudeformular zeigen „AM“/„PM“ ganz, auch bei 320 px', async ({
    page,
  }) => {
    await signIn(page, seedUsers.admin);
    for (const width of [1280, 320]) {
      await page.setViewportSize({ width, height: 800 });
      await page.goto('/verwaltung');
      await page.getByRole('button', { name: 'MCI I bearbeiten' }).click();
      const sheet = page.getByRole('dialog', { name: 'Gebäude bearbeiten' });
      const monday = sheet.getByLabel('Montag von');
      await expect(monday).toHaveValue('07:00');
      // Das Sheet federt mit Skalierung ein; gemessen wird erst, wenn es still steht
      await waitUntilStill(sheet);
      await expectWholeContent(page, monday, `Montag von (${width} px)`);
      await expectWholeContent(page, sheet.getByLabel('Montag bis'), `Montag bis (${width} px)`);
      // Ohne Änderung schließt das Sheet ohne Rückfrage
      await page.keyboard.press('Escape');
      await expect(sheet).toBeHidden();
    }
  });
});
