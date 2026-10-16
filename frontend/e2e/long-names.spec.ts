import { expect, test, type Locator, type Page } from '@playwright/test';
import { apiToken, authHeaders, signIn } from './support/auth';
import { seedUsers } from './support/seed';

/**
 * Lange Namen ohne Leerzeichen (deutsche Komposita, Raumcodes) dürfen weder einen Dialog noch eine
 * Zeile sprengen. Der Test legt dafür einen Tag mit 50 Zeichen an, so viel wie das Backend
 * erlaubt, und löscht ihn danach wieder (Tags lassen sich anders als Räume löschen).
 */
// Eindeutig je Worker (fullyParallel: jeder Worker legt seinen eigenen Tag an und löscht ihn)
const unique = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const tagName = `E2E${unique}Hochleistungsvideokonferenzanlagemitdecke`.slice(0, 50);
let tagId: number | undefined;

test.describe('Lange Namen', () => {
  test.beforeAll(async ({ request }) => {
    const token = await apiToken(request, seedUsers.admin);
    const response = await request.post('/api/v1/admin/tags', {
      headers: authHeaders(token),
      data: { name: tagName },
    });
    expect(response.status(), `Tag „${tagName}“ anlegen`).toBe(201);
    tagId = ((await response.json()) as { id: number }).id;
  });

  test.afterAll(async ({ request }) => {
    if (tagId === undefined) return;
    const token = await apiToken(request, seedUsers.admin);
    await request.delete(`/api/v1/admin/tags/${tagId}`, { headers: authHeaders(token) });
  });

  test('Tag mit 50 Zeichen: Löschdialog und Umbenennen bei 320 px ohne seitliches Scrollen', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await signIn(page, seedUsers.admin);
    await page.goto('/verwaltung/tags');
    await expect(page.getByText(tagName, { exact: true })).toBeVisible();
    await expectNoSideScroll(page);

    await page.getByRole('button', { name: `${tagName} löschen` }).click();
    const dialog = page.getByRole('alertdialog', { name: `Tag „${tagName}“ löschen?` });
    await expect(dialog).toBeVisible();
    await expectFits(dialog.getByRole('heading', { name: `Tag „${tagName}“ löschen?` }));
    await expectFits(dialog);
    await dialog.getByRole('button', { name: 'Behalten' }).click();
    await expect(dialog).toBeHidden();

    await page.getByRole('button', { name: `${tagName} umbenennen` }).click();
    await expect(page.getByLabel(`Neuer Name für „${tagName}“`)).toBeFocused();
    await expectNoSideScroll(page);
  });

  test('Tag mit 50 Zeichen: „Speichern“ steht ab 768 px neben dem Feld, nicht darunter', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 768, height: 800 });
    await signIn(page, seedUsers.admin);
    await page.goto('/verwaltung/tags');
    await page.getByRole('button', { name: `${tagName} umbenennen` }).click();

    const field = page.getByLabel(`Neuer Name für „${tagName}“`);
    const save = page.getByRole('button', { name: 'Speichern' });
    const [fieldBox, saveBox] = [await field.boundingBox(), await save.boundingBox()];
    expect(fieldBox && saveBox).toBeTruthy();
    // Gleiche Oberkante: die Beschriftung über dem Feld bricht nicht in eine zweite Zeile
    expect(Math.abs(fieldBox!.y - saveBox!.y)).toBeLessThanOrEqual(1);
    await expectNoSideScroll(page);
  });
});

async function expectNoSideScroll(page: Page) {
  const widths = await page.evaluate(() => ({
    content: document.documentElement.scrollWidth,
    viewport: window.innerWidth,
  }));
  expect(widths.content, 'Seite scrollt nicht seitlich').toBeLessThanOrEqual(widths.viewport);
}

/** Der Inhalt ist nicht breiter als das Element selbst (nichts ragt hinaus oder wird abgeschnitten). */
async function expectFits(locator: Locator) {
  const widths = await locator.evaluate((element) => ({
    content: element.scrollWidth,
    box: element.clientWidth,
  }));
  expect(widths.content, 'Inhalt passt in die Breite').toBeLessThanOrEqual(widths.box);
}
