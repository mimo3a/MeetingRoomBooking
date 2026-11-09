import { expect, test, type APIRequestContext, type Browser, type Page } from '@playwright/test';
import { apiToken, authHeaders, signIn, signInWithForm } from './support/auth';
import { expectNoAxeViolations, waitUntilStill } from './support/axe';
import { expectFocusVisible } from './support/focus';
import { expectAppFont } from './support/fonts';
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
      await request.post(`/api/v1/admin/users/${user.id}/deactivate`, {
        headers: authHeaders(token),
      });
    }
  }
}

async function loginStatus(request: APIRequestContext, email: string, password: string) {
  const response = await request.post('/api/v1/auth/login', { data: { email, password } });
  return response.status();
}

/** Antwortet `GET /api/v1/me` mit diesem Token? (200 gültig, 401 beendet) */
async function meStatus(request: APIRequestContext, token: string): Promise<number> {
  return (await request.get('/api/v1/me', { headers: authHeaders(token) })).status();
}

/**
 * Zeilen, über die der sichtbare Titel im Header am Handy läuft (vor der Uhr, beide nur fürs Auge).
 * Gezählt über die Textknoten: Jedes Wort steht in einem eigenen Kasten, dessen Oberkante nicht die
 * des Textes ist.
 */
async function headerTitleLines(page: Page): Promise<number> {
  await expectAppFont(page);
  return page
    .locator('header p[aria-hidden="true"]')
    .first()
    .evaluate((title) => {
      const tops = new Set<number>();
      const texts = document.createTreeWalker(title, NodeFilter.SHOW_TEXT);
      while (texts.nextNode()) {
        const range = document.createRange();
        range.selectNodeContents(texts.currentNode);
        for (const rect of range.getClientRects()) {
          if (rect.width > 0.5) tops.add(Math.round(rect.top));
        }
      }
      return tops.size;
    });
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

  test('Ein beendetes Token gilt nach dem Wiederaktivieren und nach der Rolle hin und zurück nicht wieder', async ({
    request,
  }) => {
    const person = await createAccount(request, 'USER');
    created.push(person.email);
    const admin = authHeaders(await apiToken(request, seedUsers.admin));
    const before = await apiToken(request, person);

    for (const step of ['deactivate', 'activate']) {
      const response = await request.post(`/api/v1/admin/users/${person.id}/${step}`, {
        headers: admin,
      });
      expect(response.status(), step).toBe(200);
    }
    expect(await meStatus(request, before), 'Token von vor dem Deaktivieren').toBe(401);

    const second = await apiToken(request, person);
    expect(await meStatus(request, second)).toBe(200);
    for (const role of ['STUDENT', 'USER']) {
      const response = await request.put(`/api/v1/admin/users/${person.id}`, {
        data: { name: person.name, email: person.email, role, password: null },
        headers: admin,
      });
      expect(response.status(), `Rolle ${role}`).toBe(200);
    }
    expect(await meStatus(request, second), 'Token von vor der Rolle hin und zurück').toBe(401);
    expect(await meStatus(request, await apiToken(request, person))).toBe(200);
  });

  test('Nur den Status ändern lässt Name und Rolle, wie sie gespeichert sind', async ({
    request,
  }) => {
    const person = await createAccount(request, 'USER');
    created.push(person.email);
    const admin = authHeaders(await apiToken(request, seedUsers.admin));
    // Ein anderer Admin hat inzwischen umbenannt, das Formular schickt keinen Status mit
    const renamed = await request.put(`/api/v1/admin/users/${person.id}`, {
      data: { name: `${person.name} Neu`, email: person.email, role: 'STUDENT', password: null },
      headers: admin,
    });
    expect(((await renamed.json()) as ApiUser).active).toBe(true);

    const response = await request.post(`/api/v1/admin/users/${person.id}/deactivate`, {
      headers: admin,
    });

    expect(response.status()).toBe(200);
    expect(await response.json()).toMatchObject({
      name: `${person.name} Neu`,
      role: 'STUDENT',
      active: false,
    });
  });

  test('Liste und E-Mail-Regel wie im Backend (Spring, Hibernate)', async ({ request }) => {
    const admin = authHeaders(await apiToken(request, seedUsers.admin));
    const ids = async (params: Record<string, string>) => {
      const response = await request.get('/api/v1/admin/users', {
        params: { q: 'demo.mci.local', size: '100', ...params },
        headers: admin,
      });
      expect(response.status(), JSON.stringify(params)).toBe(200);
      const { content } = (await response.json()) as { content: ApiUser[] };
      return content.map((user) => `${user.id}:${user.active}`);
    };

    const all = await ids({});
    const active = await ids({ active: 'true' });
    expect(active.length).toBeGreaterThan(0);
    expect(active.every((entry) => entry.endsWith(':true'))).toBe(true);
    // `StringToBooleanConverter`: auch 1, yes, on und Großbuchstaben; leer ist kein Filter
    for (const value of ['TRUE', '1', 'yes', 'on'])
      expect(await ids({ active: value })).toEqual(active);
    expect(await ids({ active: '', role: '' })).toEqual(all);
    const unreadable = await request.get('/api/v1/admin/users', {
      params: { active: 'vielleicht' },
      headers: admin,
    });
    expect(unreadable.status()).toBe(400);

    // `@Email` von Hibernate dazu: was das Backend ablehnt, lehnt auch der Ersatz ab
    for (const email of [
      'a..b@x.de',
      'lena.@x.de',
      'lena@mci.at.',
      'a@-x.de',
      `${'a'.repeat(65)}@x.de`,
    ]) {
      const response = await request.post('/api/v1/admin/users', {
        data: { name: 'E2E Ungültig', email, role: 'USER', password: 'start-geheim-123' },
        headers: admin,
      });
      expect(response.status(), email).toBe(400);
      expect(((await response.json()) as { errors?: Record<string, string> }).errors?.email).toBe(
        'Keine gültige E-Mail-Adresse.',
      );
    }
  });

  test('Konto über die Tastatur: Header, Formular und Rückmeldung', async ({ page, request }) => {
    const person = await createAccount(request, 'USER');
    created.push(person.email);
    await signIn(page, person);
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1, name: 'Räume' })).toBeAttached();

    // Vom Inhalt rückwärts in den Header: zuerst das Konto (ganz rechts, seit INT-14 ohne
    // „Abmelden“ dahinter), davor die Glocke (INT-34) und der Standort (INT-29)
    const banner = page.getByRole('banner');
    const account = banner.getByRole('link', { name: /^Konto/ });
    await page.locator('#main').focus();
    await page.keyboard.press('Shift+Tab');
    await expect(account).toBeFocused();
    await expectFocusVisible(page);
    await page.keyboard.press('Shift+Tab');
    await expect(banner.getByRole('button', { name: /^Benachrichtigungen/ })).toBeFocused();
    await page.keyboard.press('Shift+Tab');
    await expect(banner.getByRole('button', { name: /^Standort \(Simulation\)/ })).toBeFocused();
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    await expect(account).toBeFocused();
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

test.describe('Konto im Header: aktuelle Seite', () => {
  /** Balken an der Unterkante des Links (::before) und sein eigener Rahmen. */
  async function accountMarks(page: Page) {
    return page
      .getByRole('banner')
      .getByRole('link', { name: /^Konto/ })
      .evaluate((link) => {
        const bar = getComputedStyle(link, '::before');
        const own = getComputedStyle(link);
        return {
          bar: bar.content === 'none' ? 0 : parseFloat(bar.borderBottomWidth),
          barStyle: bar.borderBottomStyle,
          border: parseFloat(own.borderTopWidth),
          borderStyle: own.borderTopStyle,
          icon: (link.querySelector('svg')?.getBoundingClientRect().width ?? 0) > 0,
        };
      });
  }

  for (const width of [375, 1280]) {
    test(`trägt auf /konto den Akzentbalken der Navigation (${width} px)`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await signIn(page, seedUsers.user);
      await page.goto('/buchungen');
      await expect(page.getByRole('heading', { level: 1, name: 'Meine Buchungen' })).toBeAttached();
      expect((await accountMarks(page)).bar).toBe(0);

      await page.goto('/konto');
      await expect(page.getByRole('heading', { level: 1, name: 'Konto' })).toBeAttached();
      const marks = await accountMarks(page);
      expect(marks).toMatchObject({ bar: 3, barStyle: 'solid', border: 1, borderStyle: 'solid' });
      // Auch ab 1024 px steht das Zeichen der Person vor Name und Rolle
      expect(marks.icon).toBe(true);
    });
  }

  test.describe('im Kontrastmodus (emuliert)', () => {
    test.use({
      forcedColors: 'active',
      colorScheme: 'dark',
      viewport: { width: 375, height: 800 },
    });

    test('zeigt Rahmen und Balken in Systemfarben', async ({ page }) => {
      await signIn(page, seedUsers.user);
      await page.goto('/konto');
      await expect(page.getByRole('heading', { level: 1, name: 'Konto' })).toBeAttached();
      expect(await page.evaluate(() => matchMedia('(forced-colors: active)').matches)).toBe(true);

      const colors = await page
        .getByRole('banner')
        .getByRole('link', { name: 'Konto', exact: true })
        .evaluate((link) => ({
          border: getComputedStyle(link).borderTopColor,
          bar: getComputedStyle(link, '::before').borderBottomColor,
        }));
      expect(colors.border).not.toBe('rgba(0, 0, 0, 0)');
      expect(colors.bar).not.toBe('rgba(0, 0, 0, 0)');
    });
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

    // Neben dem Titel stehen am Handy Glocke und Konto (INT-14 mit INT-34), die Uhr erst ab 360 px:
    // sonst bräche der Titel mitten im Wort um, wo der Browser Deutsch nicht trennt
    test('der Titel im Header bricht nicht mitten im Wort um', async ({ page }) => {
      await signIn(page, seedUsers.admin);
      for (const [path, words] of [
        ['/buchungen', 1],
        ['/verwaltung', 1],
        ['/verwaltung/nutzer', 1],
        ['/konto', 1],
        ['/verwaltung/buchungen', 2],
      ] as const) {
        await page.goto(path);
        await expect(page.getByRole('heading', { level: 1 })).toBeAttached();
        expect(await headerTitleLines(page), `Zeilen des Titels auf ${path}`).toBeLessThanOrEqual(
          words,
        );
      }
      await expect(
        page.getByRole('banner').getByRole('link', { name: 'Konto', exact: true }),
      ).toBeVisible();
      await expect(
        page.getByRole('banner').getByRole('button', { name: /^Benachrichtigungen/ }),
      ).toBeVisible();
      // „Abmelden“ steht auf der Seite „Konto“, der Standort ist am Handy nicht im Header
      await expect(page.getByRole('banner').getByRole('button', { name: 'Abmelden' })).toHaveCount(
        0,
      );
      await expect(
        page.getByRole('banner').getByRole('button', { name: /^Standort/ }),
      ).toBeHidden();
    });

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

/** Was bei großer Schrift nicht passieren darf, für die Seite und einen Bereich darin. */
interface LayoutProblems {
  /** Um so viele Pixel scrollt die Seite seitlich. */
  page: number;
  /** Elemente des Bereichs, die links oder rechts aus dem Bild ragen. */
  outside: string[];
  /** Elemente des Bereichs, die in sich seitlich scrollen (Eingabefelder ausgenommen). */
  scrolling: string[];
  /** Wörter, die über zwei Zeilen laufen, ohne Bindestrich; Werte aus Daten (`bdi`) zählen nicht. */
  brokenWords: string[];
  /**
   * Auswahlfelder, deren gewählter Text nicht ganz zu sehen ist: breiter als der Platz zwischen den
   * Innenabständen (gemessen mit der Schrift des Felds) oder vom Pfeil überdeckt.
   */
  clippedSelects: string[];
  /** Elemente, die in `main` rechts über die Spalte hinaus in den Seitenrand ragen. */
  beyondColumn: string[];
  /** Schaltflächen, deren Inhalt über ihren Innenabstand hinausläuft (liegt dann schief). */
  overfullButtons: string[];
}

async function layoutProblems(page: Page, scope: string, ignore: string[] = []) {
  return page.evaluate(
    ([selector, ignored]) => {
      const width = document.documentElement.clientWidth;
      const found: LayoutProblems = {
        page: document.documentElement.scrollWidth - width,
        outside: [],
        scrolling: [],
        brokenWords: [],
        clippedSelects: [],
        beyondColumn: [],
        overfullButtons: [],
      };
      const root = document.querySelector(selector);
      if (!root) return { ...found, outside: [`${selector} fehlt`] };
      const shown = (element: Element) => {
        const box = element.getBoundingClientRect();
        return box.width > 1 && box.height > 1 && getComputedStyle(element).visibility !== 'hidden';
      };
      const label = (element: Element) =>
        `${element.tagName.toLowerCase()} „${(element.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 30)}“`;
      for (const element of root.querySelectorAll('*')) {
        if (!shown(element)) continue;
        const box = element.getBoundingClientRect();
        if (box.left < -0.5 || box.right > width + 0.5) {
          found.outside.push(
            `${label(element)} ${Math.round(box.left)} bis ${Math.round(box.right)}`,
          );
        }
        const { overflowX } = getComputedStyle(element);
        if (
          element.tagName !== 'INPUT' &&
          overflowX !== 'visible' &&
          element.scrollWidth > element.clientWidth + 1
        ) {
          found.scrolling.push(`${label(element)} ${element.scrollWidth} > ${element.clientWidth}`);
        }
      }
      /** Inhaltsfläche eines Elements: ohne Rahmen und Innenabstand. */
      const contentBox = (element: Element) => {
        const box = element.getBoundingClientRect();
        const style = getComputedStyle(element);
        return {
          left: box.left + parseFloat(style.borderLeftWidth) + parseFloat(style.paddingLeft),
          right: box.right - parseFloat(style.borderRightWidth) - parseFloat(style.paddingRight),
        };
      };
      // Ein natives Auswahlfeld bricht nicht um, sein Text wird am Innenabstand abgeschnitten
      const canvas = document.createElement('canvas').getContext('2d')!;
      for (const select of root.querySelectorAll('select')) {
        if (!shown(select)) continue;
        const text = select.options[select.selectedIndex]?.text ?? '';
        canvas.font = getComputedStyle(select).font;
        const needed = canvas.measureText(text).width;
        const room = contentBox(select);
        if (needed > room.right - room.left + 0.5) {
          found.clippedSelects.push(
            `„${text}“ ${Math.round(needed)} px, Platz ${Math.round(room.right - room.left)} px`,
          );
        }
        const chevron = select.parentElement?.querySelector('svg')?.getBoundingClientRect();
        if (
          chevron &&
          (chevron.left < room.right - 0.5 || chevron.right > select.getBoundingClientRect().right)
        ) {
          found.clippedSelects.push(`Pfeil von „${text}“ liegt nicht im rechten Innenabstand`);
        }
      }
      // Nur rechts: Links rückt die Unternavigation absichtlich in den Rand (`-ml-3`, ihr Text
      // steht bündig mit dem Titel)
      if (root.matches('main')) {
        const column = contentBox(root);
        for (const element of root.querySelectorAll('*')) {
          if (!shown(element)) continue;
          const box = element.getBoundingClientRect();
          if (box.right > column.right + 0.5) {
            found.beyondColumn.push(
              `${label(element)} bis ${Math.round(box.right)}, Spalte bis ${Math.round(column.right)}`,
            );
          }
        }
      }
      for (const button of root.querySelectorAll('button')) {
        if (!shown(button)) continue;
        const room = contentBox(button);
        for (const child of button.children) {
          if (!shown(child)) continue;
          const box = child.getBoundingClientRect();
          if (box.left < room.left - 0.5 || box.right > room.right + 0.5) {
            found.overfullButtons.push(
              `${label(button)} Inhalt ${Math.round(box.right - box.left)} px, Platz ${Math.round(room.right - room.left)} px`,
            );
          }
        }
      }
      const texts = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      while (texts.nextNode()) {
        const node = texts.currentNode as Text;
        const parent = node.parentElement;
        if (!parent || !shown(parent) || parent.closest('bdi')) continue;
        for (const match of node.data.matchAll(/\S+/g)) {
          // Am Bindestrich darf das Wort umbrechen („E-Mail-|Adresse“)
          if (/-/.test(match[0]) || ignored.includes(match[0])) continue;
          const range = document.createRange();
          range.setStart(node, match.index);
          range.setEnd(node, match.index + match[0].length);
          const lines = new Set(
            [...range.getClientRects()]
              .filter((rect) => rect.width > 0.5)
              .map((rect) => Math.round(rect.top)),
          );
          if (lines.size > 1) found.brokenWords.push(match[0]);
        }
      }
      return found;
    },
    [scope, ignore] as const,
  );
}

async function expectNoLayoutProblems(page: Page, scope: string, where: string, ignore?: string[]) {
  // Mit der Systemschrift statt der Schrift der App wären die Breiten andere
  await expectAppFont(page);
  expect(await layoutProblems(page, scope, ignore), where).toEqual({
    page: 0,
    outside: [],
    scrolling: [],
    brokenWords: [],
    clippedSelects: [],
    beyondColumn: [],
    overfullButtons: [],
  });
}

/*
 * Bei 320 px mit 150 und 200 % Schrift scrollte „Nutzer“ seitlich (101 bzw. 241 px: „Deaktivieren“
 * und „Konto anlegen“ brachen nicht um), im Formular und in der Rückfrage brachen Wörter mitten im
 * Wort um („bearbeiten“, „deaktivieren?“), weil die Ränder mit der Schrift wuchsen. Geprüft mit der
 * Schrift der Seite (`html { font-size }`) und mit der Schriftgröße des Browsers (Einstellung, hier
 * über die DevTools-Schnittstelle von Chrome); die Media Queries in rem sehen nur die zweite.
 * Nacharbeit (08.11. morgens): Die Auswahlfelder „Rolle“ und „Status“ schnitten ihren Text ab
 * (bei 200 % „Mitarbeiten“, „Nur deaktiv“), „Filter zurücksetzen“ zog die Spalte 20 px in den
 * Seitenrand, „Abmelden“ auf „Konto“ ragte 31 px über die Spalte; das sah keine der Prüfungen oben.
 */
/** Werte der Filter auf „Nutzer“, wie sie im Auswahlfeld stehen. */
const FILTER_OPTIONS = [
  ['Rolle', ['Alle Rollen', 'Admin', 'Mitarbeitende', 'Studierende']],
  ['Status', ['Alle Konten', 'Aktiv', 'Deaktiviert']],
] as const;

test.describe('Nutzer und Konto bei 320 px mit großer Schrift', () => {
  test.use({ viewport: { width: 320, height: 640 } });

  for (const how of ['Seite', 'Browser'] as const) {
    for (const percent of [150, 200]) {
      test(`${percent} % Schrift (${how}): nichts scrollt seitlich, kein Wort bricht mitten im Wort um`, async ({
        page,
        request,
      }) => {
        test.slow();
        // Ein deaktiviertes Konto für die Rückfrage „aktivieren?“ (bleibt deaktiviert)
        const inactive = await createAccount(request, 'STUDENT');
        const token = await apiToken(request, seedUsers.admin);
        const off = await request.post(`/api/v1/admin/users/${inactive.id}/deactivate`, {
          headers: authHeaders(token),
        });
        expect(off.status(), 'Konto über die API deaktivieren').toBe(200);

        if (how === 'Browser') {
          const cdp = await page.context().newCDPSession(page);
          await cdp.send('Page.setFontSizes', {
            fontSizes: { standard: (16 * percent) / 100, fixed: Math.round((13 * percent) / 100) },
          });
        } else {
          await page.addInitScript((size) => {
            document.addEventListener('DOMContentLoaded', () => {
              const style = document.createElement('style');
              style.textContent = `html { font-size: ${size}% !important; }`;
              document.head.append(style);
            });
          }, percent);
        }
        await signIn(page, seedUsers.admin);
        const at = (what: string) => `${what} bei ${percent} % (${how})`;

        await page.goto('/verwaltung/nutzer');
        const deactivate = page.getByRole('button', { name: 'Max Mitarbeiter deaktivieren' });
        await expect(deactivate).toBeVisible();
        await expectNoLayoutProblems(page, 'main', at('Liste'));

        // Jeder Wert der Filter ganz zu sehen, von 320 bis 414 px; mit Filter steht dazu „Filter
        // zurücksetzen“ in der Spalte
        for (const [name, options] of FILTER_OPTIONS) {
          const select = page.getByRole('combobox', { name, exact: true });
          for (const option of options) {
            const shown = await select.evaluate(
              (field: HTMLSelectElement) => field.selectedOptions[0]?.text,
            );
            // Ein anderer Wert lädt die Liste neu; gemessen wird mit der neuen Liste
            const loaded =
              shown === option
                ? Promise.resolve()
                : page.waitForResponse((response) =>
                    response.url().includes('/api/v1/admin/users?'),
                  );
            await select.selectOption({ label: option });
            await loaded;
            for (const width of [320, 375, 414]) {
              await page.setViewportSize({ width, height: 640 });
              await expectNoLayoutProblems(
                page,
                'main',
                at(`Liste mit ${name} „${option}“ bei ${width} px`),
              );
            }
          }
          await select.selectOption({ index: 0 });
        }
        await page.setViewportSize({ width: 320, height: 640 });

        await page.getByRole('button', { name: 'Konto anlegen' }).click();
        const create = page.getByRole('dialog', { name: 'Konto anlegen' });
        await waitUntilStill(create);
        await create.getByRole('button', { name: 'Speichern' }).click();
        await expect(create.getByRole('textbox', { name: 'Name' })).toBeFocused();
        await expectNoLayoutProblems(page, '[role="dialog"]', at('Konto anlegen mit Fehlern'));
        await create.getByRole('button', { name: 'Abbrechen' }).click();
        await expect(create).toBeHidden();

        await page.getByRole('button', { name: 'Lena Lehrende bearbeiten' }).click();
        const edit = page.getByRole('dialog', { name: 'Konto bearbeiten' });
        await waitUntilStill(edit);
        await expectNoLayoutProblems(page, '[role="dialog"]', at('Konto bearbeiten'));
        await edit.getByRole('button', { name: 'Abbrechen' }).click();
        await expect(edit).toBeHidden();

        await deactivate.click();
        const ask = page.getByRole('alertdialog');
        await expect(ask).toContainText(/Buchung/);
        await waitUntilStill(ask);
        await expectNoLayoutProblems(page, '[role="alertdialog"]', at('Rückfrage Deaktivieren'));
        await ask.getByRole('button', { name: 'Aktiv lassen' }).click();
        await expect(ask).toBeHidden();

        await page.goto(`/verwaltung/nutzer?suche=${encodeURIComponent(inactive.email)}`);
        await page.getByRole('button', { name: `${inactive.name} aktivieren` }).click();
        await waitUntilStill(ask);
        // Der Name steht im Titel als Wert aus den Daten
        await expectNoLayoutProblems(
          page,
          '[role="alertdialog"]',
          at('Rückfrage Aktivieren'),
          inactive.name.split(' '),
        );
        await ask.getByRole('button', { name: 'Deaktiviert lassen' }).click();
        await expect(ask).toBeHidden();

        await page.goto('/konto');
        await expect(
          page.getByRole('heading', { level: 2, name: 'Passwort ändern' }),
        ).toBeVisible();
        await page.getByRole('button', { name: 'Passwort ändern' }).click();
        await expect(page.getByLabel('Aktuelles Passwort', { exact: true })).toBeFocused();
        await expectNoLayoutProblems(page, 'main', at('Konto mit Fehlern'));
      });
    }
  }
});

/*
 * Rückfrage „deaktivieren?“ bei großer Schrift auf jeder Breite (Prüfung der Runde 8, 08.11.): Der
 * Titel eines Dialogs stand unter 9 rem Breite eine Stufe kleiner, „deaktivieren?“ braucht in
 * `text-xl` aber 9,06 rem. Knapp über der Schwelle brach es deshalb in zwei Zeilen
 * („deaktivieren|?“): bei 200 % bei 372 und 373 px, im Kontrastmodus (Rahmen des Dialogs) bei 375
 * und 376 px, ebenso in Bändern von 1 bis 3 px bei 170 bis 195 %. Die Prüfung oben misst die
 * Rückfrage nur bei 320 px, hier jede Breite von 320 bis 430 px. Geprüft mit der Schrift der
 * Seite; die Schwelle ist eine Container Query in rem und sieht beide Wege.
 */
test.describe('Rückfrage „deaktivieren?“ bei großer Schrift von 320 bis 430 px', () => {
  for (const forcedColors of ['none', 'active'] as const) {
    test(`kein Wort bricht mitten im Wort um (Kontrastmodus ${forcedColors === 'active' ? 'an' : 'aus'})`, async ({
      page,
    }) => {
      test.slow();
      await page.setViewportSize({ width: 320, height: 640 });
      await page.emulateMedia({ forcedColors });
      await signIn(page, seedUsers.admin);
      await page.goto('/verwaltung/nutzer');
      await page.getByRole('button', { name: 'Max Mitarbeiter deaktivieren' }).click();
      const ask = page.getByRole('alertdialog');
      await expect(ask).toContainText(/Buchung/);
      await waitUntilStill(ask);
      await expectAppFont(page);
      // Schrift der Seite: ein eigenes `style`, dessen Inhalt je Größe wechselt
      await page.evaluate(() => {
        const style = document.createElement('style');
        style.id = 'font-scale';
        document.head.append(style);
      });
      const found: string[] = [];
      for (const percent of [170, 175, 180, 190, 195, 200]) {
        await page.evaluate((size) => {
          document.getElementById('font-scale')!.textContent =
            `html { font-size: ${size}% !important; }`;
        }, percent);
        for (let width = 320; width <= 430; width += 1) {
          await page.setViewportSize({ width, height: 640 });
          const problems = await layoutProblems(page, '[role="alertdialog"]');
          const bad = Object.entries(problems).filter(([, value]) =>
            Array.isArray(value) ? value.length > 0 : value !== 0,
          );
          if (bad.length > 0) {
            found.push(`${percent} %, ${width} px: ${JSON.stringify(Object.fromEntries(bad))}`);
          }
        }
      }
      expect(found, 'Rückfrage „deaktivieren?“ bei 170 bis 200 % Schrift').toEqual([]);
    });
  }
});

/*
 * Die Filter auf „Nutzer“ stehen in einer Spalte `grid-cols-1` (`minmax(0, 1fr)`): Ist ein Eintrag
 * breiter als die Spalte, ragt nur er hinaus, die Felder bleiben in ihr. Mit der automatischen
 * Spalte zog „Filter zurücksetzen“ bei 200 % alle Felder 20 px in den Seitenrand (Nacharbeit 08.11.
 * morgens); seit sein Innenabstand nicht mehr mitwächst, passt er bis 200 %, und die Prüfungen oben
 * sehen die Spalte nicht mehr. Deshalb bei 250 % (über der Vorgabe): Dort braucht die Schaltfläche
 * mehr Platz, als die Spalte hat.
 */
test('Filter auf „Nutzer“ bei 320 px und 250 % Schrift: ein zu breiter Eintrag zieht die Felder nicht mit', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.addInitScript(() => {
    document.addEventListener('DOMContentLoaded', () => {
      const style = document.createElement('style');
      style.textContent = 'html { font-size: 250% !important; }';
      document.head.append(style);
    });
  });
  await signIn(page, seedUsers.admin);
  await page.goto('/verwaltung/nutzer?rolle=mitarbeitende');
  await expect(page.getByRole('button', { name: 'Filter zurücksetzen' })).toBeVisible();
  await expectAppFont(page);
  const layout = await page.getByRole('search', { name: 'Konten filtern' }).evaluate((form) => {
    const main = form.closest('main')!;
    const reset = [...form.querySelectorAll('button')].find((button) =>
      button.textContent?.includes('zurücksetzen'),
    )!;
    return {
      columnRight:
        main.getBoundingClientRect().right - parseFloat(getComputedStyle(main).paddingRight),
      column: form.clientWidth,
      resetNeeds: reset.scrollWidth,
      fields: [...form.querySelectorAll<HTMLInputElement | HTMLSelectElement>('input, select')].map(
        (field) => ({
          name: field.labels?.[0]?.textContent ?? field.name,
          right: field.getBoundingClientRect().right,
        }),
      ),
    };
  });
  // Ohne das prüfte der Test nichts: Die Schaltfläche ist bei 250 % breiter als die Spalte
  expect(layout.resetNeeds, '„Filter zurücksetzen“ braucht mehr als die Spalte').toBeGreaterThan(
    layout.column,
  );
  expect(layout.fields).toHaveLength(3);
  for (const field of layout.fields) {
    expect(field.right, `Feld „${field.name}“ in der Spalte`).toBeLessThanOrEqual(
      layout.columnRight + 0.5,
    );
  }
});
