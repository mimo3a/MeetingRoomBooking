import { expect, test, type APIRequestContext, type Browser, type Page } from '@playwright/test';
import { apiToken, authHeaders, signIn, signInWithForm } from './support/auth';
import { expectNoAxeViolations, waitUntilStill } from './support/axe';
import { expectFocusVisible } from './support/focus';
import { seedUsers, type SeedUser } from './support/seed';

/*
 * Nutzerverwaltung und Passwort ändern (INT-14). Konten lassen sich nicht löschen: Jeder Test legt
 * eigene an (E-Mail mit Zeitstempel) und deaktiviert sie am Ende über die API. Die Testnutzer aus
 * dem Seed werden nur angesehen, nie geändert, weil die anderen Tests parallel mit ihnen laufen.
 */

const stamp = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

interface ApiUser {
  id: number;
  name: string;
  email: string;
  role: 'ADMIN' | 'USER' | 'STUDENT';
  active: boolean;
}

/** Ein frisches Konto über die API (`POST /api/v1/admin/users`), mit eigenem Startpasswort. */
async function createAccount(
  request: APIRequestContext,
  role: SeedUser['role'] = 'USER',
): Promise<SeedUser & { id: number; name: string }> {
  const id = stamp();
  const account = {
    name: `E2E Person ${id}`,
    email: `e2e-${id}@test.mci.local`,
    role,
    password: `Start-${id}-Passwort`,
  };
  const token = await apiToken(request, seedUsers.admin);
  const response = await request.post('/api/v1/admin/users', {
    data: account,
    headers: authHeaders(token),
  });
  expect(response.status(), 'Konto über die API anlegen').toBe(201);
  const created = (await response.json()) as ApiUser;
  return { ...account, id: created.id };
}

/** Deaktiviert übrig gebliebene Konten dieser Tests (aktive mit E-Mail `e2e-…@test.mci.local`). */
async function deactivateLeftovers(request: APIRequestContext, emails: string[]): Promise<void> {
  if (emails.length === 0) return;
  const token = await apiToken(request, seedUsers.admin);
  for (const email of emails) {
    const found = await request.get('/api/v1/admin/users', {
      params: { q: email, size: 5 },
      headers: authHeaders(token),
    });
    const { content } = (await found.json()) as { content: ApiUser[] };
    for (const user of content.filter((entry) => entry.email === email && entry.active)) {
      await request.put(`/api/v1/admin/users/${user.id}`, {
        data: {
          name: user.name,
          email: user.email,
          role: user.role,
          active: false,
          password: null,
        },
        headers: authHeaders(token),
      });
    }
  }
}

async function loginStatus(request: APIRequestContext, email: string, password: string) {
  const response = await request.post('/api/v1/auth/login', { data: { email, password } });
  return response.status();
}

/** Eine zweite Person im selben Test: eigener Browser-Kontext, eigene Sitzung. */
async function personPage(browser: Browser): Promise<Page> {
  const context = await browser.newContext({ locale: 'de-AT', timezoneId: 'Europe/Vienna' });
  return context.newPage();
}

test.describe('Nutzerverwaltung', () => {
  const created: string[] = [];

  test.afterEach(async ({ request }) => {
    await deactivateLeftovers(request, created.splice(0));
  });

  test('Admin legt ein Konto an, die Person meldet sich an und ändert ihr Passwort', async ({
    page,
    browser,
    request,
  }) => {
    const id = stamp();
    const person = {
      role: 'STUDENT' as const,
      name: `E2E Studentin ${id}`,
      email: `e2e-${id}@test.mci.local`,
      password: `Start-${id}-Passwort`,
    };
    created.push(person.email);

    await signIn(page, seedUsers.admin);
    await page.goto('/verwaltung/nutzer');
    await expect(page.getByRole('heading', { level: 1, name: 'Nutzer' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Nutzer', exact: true })).toHaveAttribute(
      'aria-current',
      'page',
    );

    await page.getByRole('button', { name: 'Konto anlegen' }).click();
    const sheet = page.getByRole('dialog', { name: 'Konto anlegen' });
    await sheet.getByRole('textbox', { name: 'Name' }).fill(person.name);
    await sheet.getByRole('textbox', { name: 'E-Mail' }).fill(person.email);
    await sheet.getByRole('radio', { name: 'Studierende' }).check();
    await sheet.getByLabel('Startpasswort', { exact: true }).fill(person.password);
    await sheet.getByRole('button', { name: 'Speichern' }).click();

    await expect(sheet).toBeHidden();
    await expect(page.getByText(`Konto für ${person.name} angelegt`)).toBeVisible();
    await page.getByRole('searchbox', { name: 'Suche' }).fill(id);
    const row = page.getByRole('listitem').filter({ hasText: person.email });
    await expect(row).toContainText('Rolle: Studierende');
    await expect(row).toContainText('Status: Aktiv');

    // Die Person meldet sich mit dem Startpasswort an und kommt über den Header zum Konto
    const own = await personPage(browser);
    await signInWithForm(own, person);
    await own
      .getByRole('banner')
      .getByRole('link', { name: /^Konto/ })
      .click();
    await expect(own.getByRole('heading', { level: 1, name: 'Konto' })).toBeVisible();
    await expect(own.getByRole('region', { name: 'Angaben' })).toContainText('Studierende');

    const newPassword = `Neu ${id} Pferd Batterie`;
    await own.getByLabel('Aktuelles Passwort', { exact: true }).fill(person.password);
    await own.getByLabel('Neues Passwort', { exact: true }).fill(newPassword);
    await own.getByLabel('Neues Passwort wiederholen', { exact: true }).fill(newPassword);
    await own.getByRole('button', { name: 'Passwort ändern' }).click();

    await expect(own.getByRole('status').filter({ hasText: 'Passwort geändert.' })).toBeVisible();
    // Weiter angemeldet, auch nach dem Neuladen: das neue Token liegt im Tab
    await own.reload();
    await expect(own.getByRole('heading', { level: 1, name: 'Konto' })).toBeVisible();
    expect(await loginStatus(request, person.email, person.password)).toBe(401);
    expect(await loginStatus(request, person.email, newPassword)).toBe(200);
    await own.context().close();
  });

  test('Admin deaktiviert ein Konto: die Person ist sofort abgemeldet und kommt nicht mehr hinein', async ({
    page,
    browser,
    request,
  }) => {
    const person = await createAccount(request, 'USER');
    created.push(person.email);
    const own = await personPage(browser);
    await signInWithForm(own, person);
    await own.goto('/buchungen');
    await expect(own.getByRole('heading', { level: 1, name: 'Meine Buchungen' })).toBeVisible();

    await signIn(page, seedUsers.admin);
    await page.goto(`/verwaltung/nutzer?suche=${encodeURIComponent(person.email)}`);
    await page.getByRole('button', { name: `${person.name} deaktivieren` }).click();
    const dialog = page.getByRole('alertdialog', {
      name: `Konto von ${person.name} deaktivieren?`,
    });
    await expect(dialog).toContainText(
      `${person.name} hat keine laufenden oder kommenden Buchungen.`,
    );
    await expect(dialog.getByRole('button', { name: 'Aktiv lassen' })).toBeFocused();
    await dialog.getByRole('button', { name: 'Deaktivieren' }).click();

    await expect(page.getByText(`Konto von ${person.name} deaktiviert`)).toBeVisible();
    await expect(page.getByRole('button', { name: `${person.name} aktivieren` })).toBeFocused();
    await expect(page.getByRole('listitem').filter({ hasText: person.email })).toContainText(
      'Status: Deaktiviert',
    );

    // Die laufende Sitzung endet bei der nächsten Anfrage (das Token gilt nicht mehr)
    await own.reload();
    await expect(own.getByRole('heading', { level: 1, name: 'Anmelden' })).toBeVisible();
    await expect(
      own.getByText('Deine Sitzung ist abgelaufen. Melde dich erneut an.'),
    ).toBeVisible();
    await own.getByLabel('E-Mail').fill(person.email);
    await own.getByLabel('Passwort', { exact: true }).fill(person.password);
    await own.getByRole('button', { name: 'Anmelden' }).click();
    await expect(own.getByText(/E-Mail oder Passwort ist falsch/)).toBeVisible();
    await own.context().close();
  });

  test('Konto über die Tastatur: Header, Formular und Rückmeldung', async ({ page, request }) => {
    const person = await createAccount(request, 'USER');
    created.push(person.email);
    await signIn(page, person);
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1, name: 'Räume' })).toBeAttached();

    // Vom Inhalt rückwärts in den Header: der letzte Link vor „Abmelden“ ist das Konto
    await page.getByRole('banner').getByRole('button', { name: 'Abmelden' }).focus();
    await page.keyboard.press('Shift+Tab');
    await expectFocusVisible(page);
    await expect(page.getByRole('banner').getByRole('link', { name: /^Konto/ })).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('heading', { level: 1, name: 'Konto' })).toBeVisible();

    await page.getByLabel('Aktuelles Passwort', { exact: true }).focus();
    await page.keyboard.type('falsches-passwort');
    await page.keyboard.press('Tab');
    await page.keyboard.type('pferd batterie heftklammer');
    await page.keyboard.press('Tab');
    await page.keyboard.type('pferd batterie heftklammer');
    await page.keyboard.press('Enter');

    const current = page.getByLabel('Aktuelles Passwort', { exact: true });
    await expect(current).toBeFocused();
    await expect(current).toHaveAccessibleDescription('Das aktuelle Passwort stimmt nicht.');
  });
});

test.describe('Nutzerverwaltung und Konto: Barrierefreiheit (axe, WCAG 2.2 AA)', () => {
  test('Nutzer: Liste, Formular mit Fehlern, Rückfrage (Desktop)', async ({ page }) => {
    await signIn(page, seedUsers.admin);
    await page.goto('/verwaltung/nutzer');
    await expect(page.getByRole('heading', { level: 2, name: 'Konten' })).toBeVisible();
    await expect(page.getByRole('button', { name: /bearbeiten$/ }).first()).toBeVisible();
    await expectNoAxeViolations(page, 'Nutzer, Liste');

    await page.getByRole('button', { name: 'Konto anlegen' }).click();
    const sheet = page.getByRole('dialog', { name: 'Konto anlegen' });
    await waitUntilStill(sheet);
    await sheet.getByRole('button', { name: 'Speichern' }).click();
    await expect(sheet.getByRole('textbox', { name: 'Name' })).toBeFocused();
    await expectNoAxeViolations(page, 'Nutzer, Konto anlegen mit Fehlern');
    await sheet.getByRole('button', { name: 'Abbrechen' }).click();
    await expect(sheet).toBeHidden();

    // Nur ansehen und abbrechen: der Testnutzer bleibt aktiv
    await page.getByRole('button', { name: 'Max Mitarbeiter deaktivieren' }).click();
    const dialog = page.getByRole('alertdialog');
    await waitUntilStill(dialog);
    await expect(dialog).toContainText(/Buchung/);
    await expectNoAxeViolations(page, 'Nutzer, Rückfrage Deaktivieren');
    await dialog.getByRole('button', { name: 'Aktiv lassen' }).click();
    await expect(page.getByRole('button', { name: 'Max Mitarbeiter deaktivieren' })).toBeFocused();
  });

  test('Konto mit Fehlern (Desktop)', async ({ page }) => {
    await signIn(page, seedUsers.student);
    await page.goto('/konto');
    await expect(page.getByRole('heading', { level: 2, name: 'Passwort ändern' })).toBeVisible();
    await expectNoAxeViolations(page, 'Konto');

    await page.getByRole('button', { name: 'Passwort ändern' }).click();
    await expect(page.getByLabel('Aktuelles Passwort', { exact: true })).toBeFocused();
    await expectNoAxeViolations(page, 'Konto mit Fehlern');
  });

  test.describe('am Handy (375 px)', () => {
    test.use({ viewport: { width: 375, height: 812 } });

    test('Nutzer und Konto', async ({ page }) => {
      await signIn(page, seedUsers.admin);
      await page.goto('/verwaltung/nutzer');
      await expect(page.getByRole('button', { name: /bearbeiten$/ }).first()).toBeVisible();
      await expectNoAxeViolations(page, 'Nutzer am Handy');

      // Am Handy führt das Zeichen der Person im Header zum Konto
      const account = page.getByRole('banner').getByRole('link', { name: 'Konto', exact: true });
      await expect(account).toBeVisible();
      const box = await account.boundingBox();
      expect(box?.width).toBeGreaterThanOrEqual(44);
      expect(box?.height).toBeGreaterThanOrEqual(44);
      await account.click();
      await expect(page.getByRole('heading', { level: 1, name: 'Konto' })).toBeAttached();
      await expectNoAxeViolations(page, 'Konto am Handy');
    });
  });

  test.describe('bei 320 px', () => {
    test.use({ viewport: { width: 320, height: 640 } });

    test('scrollt nichts seitlich', async ({ page }) => {
      await signIn(page, seedUsers.admin);
      for (const path of ['/verwaltung/nutzer', '/konto']) {
        await page.goto(path);
        await expect(page.getByRole('heading', { level: 1 })).toBeAttached();
        await expect(page.getByRole('heading', { level: 2 }).first()).toBeVisible();
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
        );
        expect(overflow, `seitliches Scrollen auf ${path}`).toBe(0);
      }
    });
  });
});
