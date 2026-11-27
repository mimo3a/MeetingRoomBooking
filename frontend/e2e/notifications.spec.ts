import { expect, test, type Page } from '@playwright/test';
import { roomIdFor } from './support/api';
import { apiToken, authHeaders, signIn, signOut } from './support/auth';
import { expectNoAxeViolations, waitUntilStill } from './support/axe';
import type { SeedUser } from './support/seed';

/**
 * Benachrichtigungen (INT-34): Glocke mit Zahl der ungelesenen, Liste, Erinnerungen aktivieren nur
 * auf Klick nach dem Anmelden, Subscription beim Backend an- und beim Abmelden abmelden,
 * Installationshinweis auf dem iPhone.
 *
 * Max (Seed) nutzt sonst kein Test: Seine Liste und seine Subscriptions ändert nur diese Datei.
 * Einen echten Push-Dienst gibt es im Test nicht. `stubPush` ersetzt deshalb Service Worker und
 * PushManager im Browser (der Service Worker selbst läuft im Entwicklungsserver nicht; geprüft
 * wird er gegen den Build mit `npm run e2e:pwa`, e2e/pwa/installability.pwa.ts). Die Erlaubnis für
 * Mitteilungen gibt der Test erst kurz vor dem Klick (`grantPermissions`), wie ein Mensch, der im
 * Dialog des Browsers „Zulassen“ wählt.
 */

const max: SeedUser = {
  role: 'USER',
  email: process.env.E2E_PUSH_EMAIL ?? 'max@demo.mci.local',
  password: process.env.E2E_PASSWORD ?? 'demo1234',
};

const fakeApi = process.env.E2E_FAKE_API_URL;

const IPHONE_SAFARI =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1';

interface PushCalls {
  requestPermission: number;
  subscribe: number;
  unsubscribe: number;
}

/**
 * Ersetzt Service Worker und PushManager: `getRegistration` und `ready` liefern eine Registrierung,
 * deren `subscribe` eine Subscription mit gültigen Schlüsselformaten anlegt (65 Byte P-256-Punkt,
 * 16 Byte Auth). Zählt Abfragen der Erlaubnis, Bestellungen und Abbestellungen.
 */
async function stubPush(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const calls = { requestPermission: 0, subscribe: 0, unsubscribe: 0 };
    (window as unknown as { __push: typeof calls }).__push = calls;
    const ask = Notification.requestPermission.bind(Notification);
    Notification.requestPermission = () => {
      calls.requestPermission += 1;
      return ask();
    };
    const base64url = (bytes: number[]) =>
      btoa(String.fromCharCode(...bytes))
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=+$/, '');
    const keys = {
      p256dh: base64url([4, ...new Array<number>(64).fill(7)]),
      auth: base64url(new Array<number>(16).fill(3)),
    };
    let current: unknown = null;
    const registration = {
      active: {},
      pushManager: {
        getSubscription: async () => current,
        subscribe: async () => {
          calls.subscribe += 1;
          const endpoint = `https://fcm.googleapis.com/fcm/send/e2e-${calls.subscribe}`;
          current = {
            endpoint,
            options: { applicationServerKey: null },
            toJSON: () => ({ endpoint, keys }),
            unsubscribe: async () => {
              calls.unsubscribe += 1;
              current = null;
              return true;
            },
          };
          return current;
        },
      },
    };
    Object.defineProperty(ServiceWorkerContainer.prototype, 'getRegistration', {
      configurable: true,
      value: async () => registration,
    });
    Object.defineProperty(ServiceWorkerContainer.prototype, 'ready', {
      configurable: true,
      get: () => Promise.resolve(registration),
    });
  });
}

const pushCalls = (page: Page) =>
  page.evaluate(() => (window as unknown as { __push: PushCalls }).__push);

/** Ob der Server Push verschickt (VAPID-Schlüssel); ohne gibt es kein Angebot und keinen Hinweis. */
async function pushEnabled(page: Page): Promise<boolean> {
  const token = await apiToken(page.request, max);
  const response = await page.request.get('/api/v1/push/public-key', {
    headers: authHeaders(token),
  });
  expect(response.status()).toBe(200);
  return ((await response.json()) as { enabled: boolean }).enabled;
}

function bell(page: Page, name: string | RegExp = /^Benachrichtigungen/) {
  // Ein Text gilt genau: „Benachrichtigungen“ passt sonst auch auf „…, 2 ungelesen“
  return page.getByRole('banner').getByRole('button', { name, exact: typeof name === 'string' });
}

test.describe('Benachrichtigungen (INT-34)', () => {
  test('Glocke: Zahl der ungelesenen, Liste, gelesen beim Öffnen, Eintrag führt zur Buchung', async ({
    page,
  }) => {
    test.skip(
      !fakeApi,
      'Legt Benachrichtigungen über die Steuerung des Ersatz-Backends an (npm run e2e:fake, POST /__fake/notifications); im Backend entstehen sie nur über Jobs und Ereignisse.',
    );
    const token = await apiToken(page.request, max);
    // Was frühere Läufe hinterlassen haben, zählt nicht mit
    await page.request.post('/api/v1/notifications/read', { headers: authHeaders(token) });
    const roomId = await roomIdFor(page.request, max, 'I-0.12 Besprechung');
    for (const entry of [
      {
        kind: 'RELEASED',
        title: 'Buchung freigegeben',
        body: 'Kein Check-in bis 09:05: I-0.12 Besprechung (09:00–10:00) ist wieder für alle frei.',
        url: `/raeume/${roomId}`,
      },
      {
        kind: 'REMINDER_DEADLINE',
        title: 'Check-in nur noch bis 10:05',
        body: 'I-0.15 Projektraum, 10:00–12:00. Ohne Check-in wird der Raum um 10:05 freigegeben.',
        url: '/buchungen?ansicht=aktuell',
      },
    ]) {
      const created = await page.request.post(`${fakeApi}/__fake/notifications`, {
        data: { email: max.email, ...entry },
      });
      expect(created.status(), 'Benachrichtigung im Ersatz-Backend').toBe(201);
    }

    await signIn(page, max);
    await page.goto('/');
    await expect(bell(page, 'Benachrichtigungen, 2 ungelesen')).toBeVisible();

    await bell(page).click();
    const dialog = page.getByRole('dialog', { name: 'Benachrichtigungen' });
    const entries = dialog.getByRole('list', { name: 'Benachrichtigungen' }).getByRole('link');
    await expect(entries.first()).toContainText('Check-in nur noch bis 10:05');
    await expect(entries.first()).toContainText('Neu, heute');
    await expect(entries.nth(1)).toContainText('Buchung freigegeben');
    await waitUntilStill(dialog);
    await expectNoAxeViolations(page, 'Glocke mit Liste');

    // Gelesen beim Öffnen: auf dem Server sofort, „Neu“ bleibt stehen, solange die Liste offen ist
    await expect
      .poll(async () => {
        const list = await page.request.get('/api/v1/notifications', {
          headers: authHeaders(token),
        });
        return ((await list.json()) as { unreadCount: number }).unreadCount;
      })
      .toBe(0);
    await expect(entries.first()).toContainText('Neu, heute');

    await entries.first().click();
    await expect(page).toHaveURL(/\/buchungen\?ansicht=aktuell$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Meine Buchungen' })).toBeAttached();
    await expect(page.getByRole('tab', { name: /^Aktuell/, selected: true })).toBeVisible();
    await expect(page.locator('#main')).toBeFocused();
    await expect(bell(page, 'Benachrichtigungen')).toBeVisible();
  });

  test('Erinnerungen: nie beim Laden gefragt, nach Erklärung auf Klick, Gerät an- und beim Abmelden abgemeldet', async ({
    page,
    context,
  }) => {
    await stubPush(page);
    test.skip(
      !(await pushEnabled(page)),
      'Der Server hat keine VAPID-Schlüssel (README, „Web Push“).',
    );

    await signIn(page, max);
    await page.goto('/');
    await expect(bell(page)).toBeVisible();
    // Kein Dialog, keine Abfrage des Browsers beim Laden
    await expect(page.getByRole('dialog')).toHaveCount(0);
    expect((await pushCalls(page)).requestPermission).toBe(0);

    await bell(page).click();
    const dialog = page.getByRole('dialog', { name: 'Benachrichtigungen' });
    const section = dialog.getByRole('region', { name: 'Erinnerungen' });
    await expect(section).toContainText('Wir erinnern dich an den Check-in');
    expect((await pushCalls(page)).requestPermission).toBe(0);
    await waitUntilStill(dialog);
    await expectNoAxeViolations(page, 'Erinnerungen aktivieren');

    await context.grantPermissions(['notifications']);
    const saved = page.waitForRequest(
      (request) =>
        request.url().endsWith('/api/v1/push/subscriptions') && request.method() === 'POST',
    );
    await section.getByRole('button', { name: 'Erinnerungen aktivieren' }).click();
    const request = await saved;
    expect(request.postDataJSON()).toMatchObject({
      endpoint: 'https://fcm.googleapis.com/fcm/send/e2e-1',
      keys: { p256dh: expect.any(String), auth: expect.any(String) },
    });
    expect((await request.response())?.status(), 'Subscription beim Backend gespeichert').toBe(204);
    await expect(section.getByRole('status')).toContainText(
      'Erinnerungen sind auf diesem Gerät an.',
    );
    await expect(section.getByRole('button', { name: 'Erinnerungen ausschalten' })).toBeFocused();
    expect(await pushCalls(page)).toMatchObject({ requestPermission: 1, subscribe: 1 });
    if (fakeApi) {
      const stored = await page.request.get(`${fakeApi}/__fake/push/subscriptions`);
      expect(await stored.json()).toContainEqual(
        expect.objectContaining({ endpoint: 'https://fcm.googleapis.com/fcm/send/e2e-1' }),
      );
    }

    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    const removed = page.waitForRequest(
      (candidate) =>
        candidate.url().endsWith('/api/v1/push/subscriptions') && candidate.method() === 'DELETE',
    );
    // „Abmelden“ steht seit INT-14 auf der Seite „Konto“, nicht mehr im Header
    await signOut(page);
    const deletion = await removed;
    expect(deletion.postDataJSON()).toEqual({
      endpoint: 'https://fcm.googleapis.com/fcm/send/e2e-1',
    });
    // Mit dem Token von vorher, obwohl die App schon abgemeldet ist
    expect(deletion.headers().authorization).toMatch(/^Bearer /);
    expect((await deletion.response())?.status(), 'Subscription beim Backend gelöscht').toBe(204);
    await expect(page.getByRole('heading', { level: 1, name: 'Anmelden' })).toBeVisible();
    await expect.poll(async () => (await pushCalls(page)).unsubscribe).toBe(1);
    if (fakeApi) {
      const stored = await page.request.get(`${fakeApi}/__fake/push/subscriptions`);
      expect(await stored.json()).not.toContainEqual(
        expect.objectContaining({ endpoint: 'https://fcm.googleapis.com/fcm/send/e2e-1' }),
      );
    }
  });
});

test.describe('Installationshinweis auf dem iPhone (INT-34)', () => {
  test.use({ userAgent: IPHONE_SAFARI, viewport: { width: 390, height: 844 }, hasTouch: true });

  const HINT = 'Zum Home-Bildschirm hinzufügen, um Erinnerungen zu erhalten';

  test('nur in Safari ohne installierte App; geschlossen bleibt er auf dem Gerät weg', async ({
    page,
  }) => {
    test.skip(
      !(await pushEnabled(page)),
      'Der Server hat keine VAPID-Schlüssel (README, „Web Push“).',
    );
    await signIn(page, max);
    await page.goto('/');

    await expect(page.getByText(HINT)).toBeVisible();
    await expect(bell(page)).toBeVisible();
    // Glocke und Hinweis passen ins Handy, ohne dass die Seite seitlich scrollt
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      390,
    );
    await expectNoAxeViolations(page, 'Installationshinweis am iPhone');

    // In der Glocke steht dieselbe Anleitung statt „Erinnerungen aktivieren“
    await bell(page).click();
    const dialog = page.getByRole('dialog', { name: 'Benachrichtigungen' });
    await expect(dialog.getByRole('region', { name: 'Erinnerungen' })).toContainText(
      '„Zum Home-Bildschirm“',
    );
    await expect(dialog.getByRole('button', { name: 'Erinnerungen aktivieren' })).toHaveCount(0);
    await page.keyboard.press('Escape');

    await page.getByRole('button', { name: 'Hinweis schließen' }).click();
    await expect(page.getByText(HINT)).toHaveCount(0);
    await expect(page.locator('#main')).toBeFocused();
    await page.reload();
    await expect(page.getByRole('heading', { level: 1, name: 'Räume' })).toBeAttached();
    await expect(bell(page)).toBeVisible();
    await expect(page.getByText(HINT)).toHaveCount(0);
  });

  test('erscheint nicht in der installierten App', async ({ page }) => {
    test.skip(
      !(await pushEnabled(page)),
      'Der Server hat keine VAPID-Schlüssel (README, „Web Push“).',
    );
    await page.addInitScript(() =>
      Object.defineProperty(Navigator.prototype, 'standalone', {
        configurable: true,
        get: () => true,
      }),
    );
    await stubPush(page);
    await signIn(page, max);
    await page.goto('/');

    await expect(bell(page)).toBeVisible();
    await bell(page).click();
    // Installiert gibt es Push auch auf dem iPhone (ab iOS 16.4): Angebot statt Anleitung
    await expect(
      page.getByRole('dialog', { name: 'Benachrichtigungen' }).getByRole('button', {
        name: 'Erinnerungen aktivieren',
      }),
    ).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByText(HINT)).toHaveCount(0);
  });
});
