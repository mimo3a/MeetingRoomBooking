import { expect, test } from '@playwright/test';
import { signInWithForm, signOut } from './support/auth';
import { seedUsers, type SeedRole } from './support/seed';

/** Was jede Rolle in der Hauptnavigation sieht (src/navigation.ts) und wie der Header sie nennt. */
const expected: Record<SeedRole, { nav: string[]; roleLabel: string }> = {
  ADMIN: { nav: ['Räume', 'Meine Buchungen', 'Verwaltung', 'Statistik'], roleLabel: 'Admin' },
  USER: { nav: ['Räume', 'Meine Buchungen'], roleLabel: 'Mitarbeitende' },
  STUDENT: { nav: ['Räume', 'Meine Buchungen'], roleLabel: 'Studierende' },
};

test.describe('Anmeldung über das Formular', () => {
  for (const user of Object.values(seedUsers)) {
    const { nav, roleLabel } = expected[user.role];

    test(`${roleLabel}: Anmelden, Bereiche der Rolle, Abmelden`, async ({ page }) => {
      await signInWithForm(page, user);

      const header = page.getByRole('banner');
      // Genau das Wort der Rolle: „Admin“ stünde sonst auch im Namen „Admin Demo“
      await expect(header.getByText(roleLabel, { exact: true })).toBeVisible();
      await expect(
        page.getByRole('navigation', { name: 'Hauptnavigation' }).getByRole('link'),
      ).toHaveText(nav);

      // Reload bleibt angemeldet (Token im sessionStorage)
      await page.reload();
      await expect(page.getByRole('heading', { level: 1, name: 'Räume' })).toBeVisible();

      // „Abmelden“ steht seit INT-14 auf der Seite „Konto“ (Header mit Standort und Glocke)
      await expect(header.getByRole('button', { name: 'Abmelden' })).toHaveCount(0);
      await signOut(page);
      // „Zurück“ im Browser führt nicht wieder hinein
      await page.goBack();
      await expect(page.getByRole('heading', { level: 1, name: 'Anmelden' })).toBeVisible();
      await expect(page).toHaveURL(/\/login$/);
      await expect(page.getByRole('heading', { level: 1, name: 'Konto' })).toHaveCount(0);
    });
  }

  test('falsches Passwort: Fehler am Feld, keine Anmeldung', async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel('E-Mail').fill(seedUsers.user.email);
    await page.getByLabel('Passwort', { exact: true }).fill(`${seedUsers.user.password}-falsch`);
    await page.getByRole('button', { name: 'Anmelden' }).click();

    const password = page.getByLabel('Passwort', { exact: true });
    await expect(password).toBeFocused();
    await expect(password).toHaveAttribute('aria-invalid', 'true');
    await expect(page.getByText('E-Mail oder Passwort ist falsch.')).toBeVisible();
    await expect(page).toHaveURL(/\/login$/);
  });
});
