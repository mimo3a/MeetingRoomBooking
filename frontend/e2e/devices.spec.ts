import { createRequire } from 'node:module';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { expectNoAxeViolations } from './support/axe';
import { weekdayAt } from './support/clock';
import { seedUsers, type SeedUser } from './support/seed';

/**
 * Gerätepanel und Ereignislog (INT-38): Lena ist am nächsten Werktag seit 10:01 in I-0.12 (Tür mit
 * PIN, DIGITAL) und in II-1.07 (Schlüsselbox) eingecheckt. Auf der Karte von I-0.12 stehen Tür,
 * Licht und Lüftung; sie schaltet die Lüftung aus, zuerst ohne Verbindung (die Wahl springt zurück),
 * dann mit einem langsamen Server (die Wahl steht sofort da), danach das Licht (INT-101). Bei
 * II-1.07 steht statt des Panels der Hinweis zur Zugangsart. Der Admin sieht beide Übersteuerungen
 * im Ereignislog des Raums.
 *
 * Wie `door-simulator.spec.ts` mit eigenem Ersatz-Backend im Testprozess: Eingecheckte Buchungen,
 * die gerade laufen, legt der Test dort ohne Regelprüfung an (`POST /__fake/bookings`), ohne den
 * gemeinsamen Ersatz der übrigen Tests zu verändern. Läuft deshalb nur mit `npm run e2e:fake`.
 */

interface FakeApi {
  server: Server;
}

const require = createRequire(import.meta.url);
const { createFakeApi } = require('./fake-api/server.cjs') as {
  createFakeApi: (options: { start: Date }) => FakeApi;
};

const TOKEN_KEY = 'mrb.token';
const NETWORK_KEY = 'mrb.network';
const DOOR_ROOM = 'I-0.12 Besprechung';
const KEYBOX_ROOM = 'II-1.07 Seminar';
const VENTILATION = '**/api/v1/rooms/*/devices/ventilation';

test.describe('Gerätepanel und Ereignislog', () => {
  test.skip(
    !process.env.E2E_FAKE_API_URL,
    'Braucht ein eigenes Ersatz-Backend im Testprozess (npm run e2e:fake).',
  );

  const now = weekdayAt(1, 10, 12);
  const start = new Date(now.getTime() - 12 * 60_000);
  const end = new Date(start.getTime() + 60 * 60_000);
  let api: FakeApi;
  let base: string;

  test.beforeAll(async () => {
    api = createFakeApi({ start: now });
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

  /** Neue Seite, angemeldet am eigenen Ersatz, Uhr auf jetzt; liefert auch die ID der Person. */
  async function signedInPage(
    context: BrowserContext,
    user: SeedUser,
  ): Promise<{ page: Page; userId: number; token: string }> {
    await routeToOwnApi(context);
    const page = await context.newPage();
    const login = await page.request.post(`${base}/api/v1/auth/login`, {
      data: { email: user.email, password: user.password },
    });
    expect(login.status(), `Anmeldung von ${user.email} am eigenen Ersatz`).toBe(200);
    const body = (await login.json()) as { accessToken: string; user: { id: number } };
    await page.addInitScript(([key, value]) => window.sessionStorage.setItem(key, value), [
      TOKEN_KEY,
      body.accessToken,
    ] as const);
    // Wie `signIn`: „nicht im MCI-Netz“, sonst verdeckt die Frage nach dem Standort die Seite
    // (INT-29); eine Wahl, die schon da ist, bleibt
    await page.addInitScript((key) => {
      if (window.sessionStorage.getItem(key) === null) window.sessionStorage.setItem(key, 'none');
    }, NETWORK_KEY);
    await page.clock.setFixedTime(now);
    return { page, userId: body.user.id, token: body.accessToken };
  }

  async function roomId(page: Page, token: string, name: string): Promise<number> {
    const response = await page.request.get(`${base}/api/v1/rooms?size=100`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const { content } = (await response.json()) as { content: { id: number; name: string }[] };
    const room = content.find((candidate) => candidate.name === name);
    expect(room, `Raum ${name} im eigenen Ersatz`).toBeDefined();
    return room!.id;
  }

  /** Eine laufende, seit 10:01 eingecheckte Buchung, wie per SQL angelegt. */
  async function checkedIn(page: Page, room: number, userId: number) {
    const response = await page.request.post(`${base}/__fake/bookings`, {
      data: {
        roomId: room,
        userId,
        start: start.toISOString(),
        end: end.toISOString(),
        status: 'CHECKED_IN',
        checkedInAt: new Date(start.getTime() + 60_000).toISOString(),
        checkinSource: 'APP',
      },
    });
    expect(response.status(), `Buchung in Raum ${room} anlegen`).toBe(201);
  }

  /** Kein seitliches Scrollen bei dieser Breite (WCAG 1.4.10). */
  async function expectNoSideScroll(page: Page, width: number) {
    await page.setViewportSize({ width, height: 800 });
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow, `seitliches Scrollen bei ${width} px`).toBeLessThanOrEqual(0);
    await page.setViewportSize({ width: 1280, height: 800 });
  }

  test('Lena schaltet Lüftung und Licht, das Panel spiegelt es sofort, der Admin sieht es im Log', async ({
    browser,
  }) => {
    // ----- Lena ist in einem Raum mit Türsystem und in einem mit Schlüsselbox eingecheckt -----
    const lenaContext = await browser.newContext();
    const { page: lena, userId, token } = await signedInPage(lenaContext, seedUsers.user);
    const doorRoom = await roomId(lena, token, DOOR_ROOM);
    await checkedIn(lena, doorRoom, userId);
    await checkedIn(lena, await roomId(lena, token, KEYBOX_ROOM), userId);

    await lena.goto('/buchungen?ansicht=aktuell');
    const cards = lena.getByRole('tabpanel').getByRole('listitem');
    const doorCard = cards.filter({ hasText: DOOR_ROOM });
    const devices = doorCard.getByRole('group', { name: 'Geräte im Raum' });
    const toggle = devices.getByRole('switch', { name: 'Lüftung' });
    await expect(toggle).toHaveAttribute('aria-checked', 'true');
    // Mit dem Check-in ging alles an: Zeichen und Wort je Gerät
    await expect(devices.getByRole('listitem').nth(0)).toHaveText(/^Tür\s*Entriegelt$/);
    await expect(devices.getByRole('listitem').nth(1)).toHaveText(/^Licht\s*An$/);
    await expect(devices.locator('li svg')).toHaveCount(3);

    // ----- Ohne Verbindung: die Wahl springt zurück, darunter steht ruhig, warum -----
    await lena.route(VENTILATION, (route) => route.abort('connectionfailed'));
    await toggle.click();
    const result = devices.getByRole('status', { name: 'Ergebnis beim Umschalten' });
    await expect(result).toContainText('Die Lüftung bleibt an.');
    await expect(toggle).toHaveAttribute('aria-checked', 'true');
    await lena.unroute(VENTILATION);

    // ----- Langsamer Server: die Wahl steht sofort da, bevor er antwortet -----
    let answer: () => void = () => {};
    const held = new Promise<void>((resolve) => (answer = resolve));
    await lena.route(VENTILATION, async (route) => {
      await held;
      await route.fallback();
    });
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-checked', 'false');
    await expect(toggle).toHaveAttribute('aria-busy', 'true');
    await expect(devices).toContainText('Wird ausgeschaltet …');
    await expect(result).toBeEmpty();
    answer();
    // Bestätigt ist der Befehl mit der nächsten Abfrage (alle 2 s, solange er unterwegs ist)
    await expect(devices).toContainText('Von dir geschaltet');
    await expect(toggle).toHaveAttribute('aria-checked', 'false');
    await lena.unroute(VENTILATION);

    // ----- Das Licht schaltet sie während der Buchung ebenso von Hand (INT-101) -----
    const light = devices.getByRole('switch', { name: 'Licht' });
    await light.click();
    await expect(light).toHaveAttribute('aria-checked', 'false');
    await expect(devices.getByRole('listitem').nth(1)).toContainText('Von dir geschaltet');

    // Nach dem Neuladen steht der Stand des Servers da
    await lena.reload();
    await expect(toggle).toHaveAttribute('aria-checked', 'false');
    await expect(light).toHaveAttribute('aria-checked', 'false');

    // ----- Schlüsselbox: kein Panel, ein Hinweis zur Zugangsart -----
    const keyCard = cards.filter({ hasText: KEYBOX_ROOM });
    const keyDevices = keyCard.getByRole('group', { name: 'Geräte im Raum' });
    await expect(keyDevices).toContainText(
      'Keine Gerätesteuerung. Der Raum hat eine Schlüsselbox, Licht und Lüftung bedienst du im Raum selbst.',
    );
    await expect(keyDevices.getByRole('switch')).toHaveCount(0);

    await expectNoAxeViolations(lena, 'Meine Buchungen mit Gerätepanel');
    await expectNoSideScroll(lena, 320);

    // ----- Der Admin sieht die Übersteuerung im Ereignislog des Raums -----
    const adminContext = await browser.newContext();
    const { page: admin } = await signedInPage(adminContext, seedUsers.admin);
    await admin.goto(`/verwaltung/ereignislog?raum=${doorRoom}`);
    await expect(admin.getByRole('heading', { level: 1, name: 'Ereignislog' })).toBeVisible();
    const log = admin.getByRole('table', { name: `Ereignislog von ${DOOR_ROOM}, neueste zuerst` });
    await expect(log.getByRole('columnheader')).toHaveText(['Zeit', 'Gerät', 'Aktion', 'Auslöser']);
    const newest = log.getByRole('row').nth(1).getByRole('cell');
    await expect(newest).toHaveText([/^\d{2}:\d{2}:\d{2}$/, 'Licht', 'aus', 'Person']);
    await expect(log.getByRole('row').nth(2).getByRole('cell')).toHaveText([
      /^\d{2}:\d{2}:\d{2}$/,
      'Lüftung',
      'aus',
      'Person',
    ]);
    // Davor ging mit dem Check-in alles an, ausgelöst vom System
    await expect(log).toContainText('entriegelt');
    await expect(admin.getByText('5 Einträge in I-0.12 Besprechung, neueste zuerst')).toBeVisible();
    await expectNoAxeViolations(admin, 'Ereignislog eines Raums');
    await expectNoSideScroll(admin, 320);

    // Alle Räume: mit Spalte „Raum“
    await admin.getByRole('combobox', { name: 'Raum' }).selectOption({ label: 'Alle Räume' });
    const all = admin.getByRole('table', { name: 'Ereignislog aller Räume, neueste zuerst' });
    await expect(all.getByRole('columnheader')).toHaveText([
      'Zeit',
      'Raum',
      'Gerät',
      'Aktion',
      'Auslöser',
    ]);
    await expect(all.getByRole('row').nth(1)).toContainText(DOOR_ROOM);
    await expectNoAxeViolations(admin, 'Ereignislog aller Räume');
    // Mit der Spalte „Raum“ scrollt am Handy nur die Tabelle in ihrem Kasten, nie die Seite
    await expectNoSideScroll(admin, 320);
    const box = admin.getByRole('region', { name: 'Ereignislog aller Räume, neueste zuerst' });
    await expect(box).toHaveAttribute('tabindex', '0');

    await adminContext.close();
    await lenaContext.close();
  });
});
