import { createRequire } from 'node:module';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { expectNoAxeViolations } from './support/axe';
import { weekdayAt } from './support/clock';
import { seedRoom, seedUsers, type SeedUser } from './support/seed';

/**
 * Türsystem-Simulator (INT-36): Lena bucht einen Raum mit Türsystem, die App meldet „PIN … an
 * Tür-System übergeben (Simulation)“; der Admin gibt diesen PIN im Simulator ein, zuerst zu früh,
 * dann im Check-in-Fenster; danach ist Lenas Buchung eingecheckt.
 *
 * Gebucht wird wie in der App mit Vorlauf, eingecheckt erst ab Beginn. Damit der Test nicht zehn
 * Minuten wartet, spricht er mit einem eigenen Ersatz-Backend im Testprozess, dessen Uhr er
 * vorstellt (`setNow`); alle Anfragen der Seiten an `/api/v1` gehen dorthin (`context.route`).
 * Die Uhr im Browser steht wie in den anderen Tests am nächsten Werktag, erst 09:50, dann 10:01.
 * Läuft deshalb nur mit `npm run e2e:fake`. Dazu die Seite des Simulators bei 320 px und großer
 * Schrift.
 */

interface FakeApi {
  server: Server;
  setNow: (date: Date) => void;
}

const require = createRequire(import.meta.url);
const { createFakeApi } = require('./fake-api/server.cjs') as {
  createFakeApi: (options: { start: Date }) => FakeApi;
};

/** Raum mit Türsystem (DIGITAL), 2 Min Gehzeit; Lena hat im Seed erst am Tag danach dort gebucht. */
const doorRoom = seedRoom('I-0.12 Besprechung');
const TOKEN_KEY = 'mrb.token';
const NETWORK_KEY = 'mrb.network';

test.describe('Türsystem-Simulator', () => {
  test.skip(
    !process.env.E2E_FAKE_API_URL,
    'Braucht ein Ersatz-Backend mit verstellbarer Uhr im Testprozess (npm run e2e:fake).',
  );

  const bookingDay = weekdayAt(1, 9, 50);
  const tenOhOne = new Date(bookingDay.getTime() + 11 * 60_000);
  let api: FakeApi;
  let base: string;

  test.beforeAll(async () => {
    api = createFakeApi({ start: bookingDay });
    await new Promise<void>((resolve) => api.server.listen(0, '127.0.0.1', resolve));
    base = `http://127.0.0.1:${(api.server.address() as AddressInfo).port}`;
  });

  test.afterAll(async () => {
    await new Promise((resolve) => api.server.close(resolve));
  });

  /** Alle Anfragen der Seiten an die API gehen an das eigene Ersatz-Backend. */
  async function routeToOwnApi(context: BrowserContext) {
    await context.route(/\/api\/v1\//, async (route) => {
      const url = new URL(route.request().url());
      const response = await route.fetch({ url: `${base}${url.pathname}${url.search}` });
      await route.fulfill({ response });
    });
  }

  /** Neue Seite, angemeldet am eigenen Ersatz (Token im sessionStorage wie `signIn`). */
  async function signedInPage(context: BrowserContext, user: SeedUser): Promise<Page> {
    await routeToOwnApi(context);
    const page = await context.newPage();
    const login = await page.request.post(`${base}/api/v1/auth/login`, {
      data: { email: user.email, password: user.password },
    });
    expect(login.status(), `Anmeldung von ${user.email} am eigenen Ersatz`).toBe(200);
    const { accessToken } = (await login.json()) as { accessToken: string };
    await page.addInitScript(([key, value]) => window.sessionStorage.setItem(key, value), [
      TOKEN_KEY,
      accessToken,
    ] as const);
    // Wie `signIn`: „nicht im MCI-Netz“, sonst verdeckt die Frage nach dem Standort die Seite
    // (INT-29); eine Wahl, die schon da ist, bleibt
    await page.addInitScript((key) => {
      if (window.sessionStorage.getItem(key) === null) window.sessionStorage.setItem(key, 'none');
    }, NETWORK_KEY);
    return page;
  }

  /** ID eines Raums bzw. Gebäudes aus Sicht des Admins (IDs vergibt der Ersatz wie die DB). */
  async function roomOf(
    page: Page,
    name = doorRoom.name,
  ): Promise<{ id: number; buildingId: number }> {
    const token = await page.evaluate((key) => window.sessionStorage.getItem(key), TOKEN_KEY);
    const response = await page.request.get(`${base}/api/v1/rooms?size=100`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const { content } = (await response.json()) as {
      content: { id: number; name: string; buildingId: number }[];
    };
    const room = content.find((candidate) => candidate.name === name);
    expect(room, `Raum ${name} im eigenen Ersatz`).toBeDefined();
    return room!;
  }

  test('Buchen meldet den PIN, der Admin gibt ihn an der Tür ein, die Buchung ist eingecheckt', async ({
    browser,
  }) => {
    // ----- Lena bucht um 09:50 „Jetzt buchen“ im Netz von MCI I: 10:00 bis 11:00 -----
    const lenaContext = await browser.newContext();
    const lena = await signedInPage(lenaContext, seedUsers.user);
    await lena.clock.setFixedTime(bookingDay);
    await lena.goto('/');
    const room = await roomOf(lena);
    await lena.addInitScript(([key, value]) => window.sessionStorage.setItem(key, value), [
      NETWORK_KEY,
      String(room.buildingId),
    ] as const);
    await lena.goto(`/raeume/${room.id}`);
    await expect(lena.getByRole('heading', { level: 1, name: doorRoom.name })).toBeVisible();
    await lena.getByRole('button', { name: 'Jetzt buchen' }).click();
    const sheet = lena.getByRole('dialog', { name: 'Raum buchen' });
    await expect(sheet.getByLabel('Beginn', { exact: true })).toHaveValue('10:00');
    await sheet.getByRole('button', { name: 'Buchen', exact: true }).click();

    const done = lena.getByRole('dialog', { name: 'Buchung bestätigt' });
    await expect(done).toContainText('10:00 bis 11:00');
    const toast = lena
      .locator('[data-sonner-toast]')
      .filter({ hasText: /PIN \d{6} für Raum I-0\.12 an Tür-System übergeben \(Simulation\)/ });
    await expect(toast).toBeVisible();
    const pin = /PIN (\d{6})/.exec((await toast.textContent()) ?? '')?.[1];
    expect(pin, 'PIN im Toast').toMatch(/^\d{6}$/);
    // Derselbe PIN steht unter „Zugang“
    await expect(done).toContainText('PIN für die Tür, gilt ab 10:00');
    expect((await done.locator('p.schild').allTextContents()).join('|')).toContain(pin!);

    // ----- Der Admin gibt den PIN zu früh ein: die Tür bleibt zu -----
    const adminContext = await browser.newContext();
    const admin = await signedInPage(adminContext, seedUsers.admin);
    await admin.clock.setFixedTime(bookingDay);
    await admin.goto(`/verwaltung/tuersystem?raum=${room.id}`);
    await expect(
      admin.getByRole('heading', { level: 1, name: 'Türsystem-Simulator' }),
    ).toBeVisible();
    await expect(admin.getByText('Simulation ohne echtes Türsystem')).toBeVisible();
    const panel = admin.getByRole('region', { name: 'An der Tür' });
    await expect(panel.getByRole('combobox', { name: 'Raum' })).toHaveValue(String(room.id));
    const field = panel.getByLabel('PIN', { exact: true });
    const enter = panel.getByRole('button', { name: 'An Tür eingeben' });
    const outcome = panel.getByRole('status', { name: 'Ergebnis an der Tür' });

    await field.fill(pin!);
    await enter.click();
    await expect(outcome).toContainText('Tür bleibt zu');
    await expect(outcome).toContainText(
      'Zu früh: Der PIN gilt erst ab Beginn der Buchung um 10:00.',
    );

    // ----- 10:01, im Check-in-Fenster: erst ein falscher PIN, dann der richtige -----
    api.setNow(tenOhOne);
    await admin.clock.setFixedTime(tenOhOne);
    await field.fill(pin === '000000' ? '000001' : '000000');
    await enter.click();
    await expect(outcome).toContainText('PIN ungültig');

    await field.fill(pin!);
    await enter.click();
    await expect(outcome).toContainText('Tür geöffnet, eingecheckt');
    await expect(outcome).toContainText('Lena Lehrende ist um 10:01 an der Tür eingecheckt.');

    // Das Log des Raums: neueste zuerst, die Geräte gingen mit dem Check-in an
    const log = admin.getByRole('table', { name: /^Ereignislog von I-0\.12 Besprechung/ });
    const rows = log.getByRole('row');
    await expect(rows.nth(1)).toContainText('Lüftung');
    await expect(log).toContainText('Tür');
    await expect(log).toContainText('entriegelt');
    await expect(log).toContainText('angenommen');
    await expect(log).toContainText('abgelehnt');
    await expect(log).toContainText('PIN an Tür-System übergeben');
    await expectNoAxeViolations(admin, 'Türsystem-Simulator nach dem Check-in');

    // ----- Lena sieht ihre Buchung eingecheckt -----
    await lena.clock.setFixedTime(tenOhOne);
    await lena.goto('/buchungen?ansicht=aktuell');
    const booking = lena.getByRole('tabpanel').getByRole('listitem').filter({
      hasText: doorRoom.name,
    });
    await expect(booking).toContainText('Eingecheckt');

    await adminContext.close();
    await lenaContext.close();
  });

  test('Große Schrift am Handy: 320 px und Schrift des Browsers auf 150 %, kein seitliches Scrollen, „An Tür eingeben“ bricht um', async ({
    browser,
  }) => {
    // Ein Raum, an dessen Tür kein Test etwas eingibt: Das Log ist leer. Die Tabelle des Logs ist
    // bei 150 % noch zu breit (TASKS.md INT-36, sie kommt mit INT-38 neu); hier geht es um die
    // Fläche „An der Tür“, deren „An Tür eingeben“ ohne Umbruch die Spalte vorher breiter machte als
    // die Seite (32 px)
    const quietRoom = seedRoom('I-1.04 Meeting');
    const context = await browser.newContext({ viewport: { width: 320, height: 640 } });
    const admin = await signedInPage(context, seedUsers.admin);
    await admin.clock.setFixedTime(bookingDay);
    // Wie die Einstellung „Schriftgröße“ in Chrome (16 px sind 100 %), nur in Chrome und Chromium
    const cdp = await context.newCDPSession(admin);
    await cdp.send('Page.setFontSizes', { fontSizes: { standard: 24, fixed: 20 } });
    await admin.goto('/verwaltung/tuersystem');
    const room = await roomOf(admin, quietRoom.name);
    await admin.goto(`/verwaltung/tuersystem?raum=${room.id}`);

    const panel = admin.getByRole('region', { name: 'An der Tür' });
    await expect(panel.getByRole('combobox', { name: 'Raum' })).toHaveValue(String(room.id));
    await expect(admin.getByRole('heading', { name: 'Noch keine Ereignisse' })).toBeVisible();
    // Vorbedingung: die Vergrößerung greift
    expect(await admin.evaluate(() => getComputedStyle(document.documentElement).fontSize)).toBe(
      '24px',
    );
    const sideways = await admin.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(sideways, 'seitliches Scrollen der Seite in px').toBe(0);
    // „An Tür eingeben“ bricht um (`wrap`); vorher ragte die Beschriftung 26 px aus der
    // Schaltfläche, ohne dass die Seite scrollte (die Prüfung oben sah es nicht)
    const enter = panel.getByRole('button', { name: 'An Tür eingeben' });
    await expect(enter).toBeVisible();
    const outside = await enter.evaluate((button) => button.scrollWidth - button.clientWidth);
    expect(outside, 'Beschriftung ragt aus „An Tür eingeben“ in px').toBe(0);

    await context.close();
  });
});
