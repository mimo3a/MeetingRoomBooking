import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { expect, test as base, type BrowserContext, type Page } from '@playwright/test';

/**
 * PWA gegen den Build (`npm run e2e:pwa`, playwright.pwa.config.ts; INT-34). Die Kategorie „PWA“
 * von Lighthouse gibt es nicht mehr; geprüft wird deshalb direkt mit Chrome (DevTools-Protokoll):
 * - Manifest ohne Fehler und mit allem, was Chrome und iOS brauchen (Name, Kennung, Start,
 *   eigenständiges Fenster, Icons 192/512 und maskierbar), `Page.getInstallabilityErrors` leer
 * - Service Worker übernimmt die Seite sofort (autoUpdate), App-Hülle und Code im Cache, keine
 *   Antworten von `/api` im Cache
 * - eine neue Version übernimmt einen offenen Tab, ohne auf das Schließen zu warten (skipWaiting)
 * - ohne Netz: App-Hülle aus dem Cache, Ersatzseite `offline.html` für eine Seite, die nicht aus
 *   dem Cache kommt
 * - Push: Mitteilung mit Titel, Text, Tag (Mitteilungen zur selben Buchung ersetzen einander) und
 *   Ziel; offene Fenster laden neu; Tipp darauf führt die App zur Buchung, ohne sie neu zu laden
 */

/**
 * Chrome mit eigenem Profil statt der üblichen Kontexte von Playwright: Die sind wie ein
 * Inkognito-Fenster, und dort ist eine App nie installierbar („in-incognito“) und Push abgeschaltet.
 * Je Test ein frisches Profil, also auch ein frischer Service Worker. Das Profil liegt im
 * Temp-Ordner: unter test-results/ wurden die Pfade des Caches für Windows zu lang (260 Zeichen),
 * und der Service Worker startete nie.
 */
const test = base.extend<{ app: BrowserContext; tab: Page }>({
  // `provide` statt des üblichen `use`: sonst hält die Regel für React-Hooks es für einen Hook
  app: async ({ playwright, channel, headless, baseURL, locale, timezoneId }, provide) => {
    const profile = mkdtempSync(path.join(tmpdir(), 'mrb-pwa-'));
    const context = await playwright.chromium.launchPersistentContext(profile, {
      channel,
      headless,
      baseURL,
      locale,
      timezoneId,
      serviceWorkers: 'allow',
      viewport: { width: 1280, height: 800 },
    });
    await provide(context);
    await context.close();
    rmSync(profile, { recursive: true, force: true });
  },
  tab: async ({ app }, provide) => {
    await provide(app.pages()[0] ?? (await app.newPage()));
  },
});

const USER = { id: 3, name: 'Max Mitarbeiter', email: 'max@demo.mci.local', role: 'USER' };

/** Antworten statt Backend: angemeldet als Max, leere Listen, sonst 404. */
async function fakeBackend(context: BrowserContext): Promise<void> {
  await context.route('**/api/v1/**', (route) => {
    const path = new URL(route.request().url()).pathname.replace('/api/v1', '');
    const body =
      path === '/me'
        ? USER
        : path === '/notifications'
          ? { unreadCount: 0, items: [] }
          : path === '/push/public-key'
            ? { enabled: false, publicKey: null }
            : path === '/bookings/me' || path === '/buildings' || path === '/tags'
              ? []
              : path === '/rooms'
                ? { content: [], page: 0, size: 100, totalElements: 0, totalPages: 0 }
                : null;
    return body === null
      ? route.fulfill({ status: 404, contentType: 'application/json', body: '{}' })
      : route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
  });
}

/** Lädt die App und wartet, bis der Service Worker aktiv ist und die Seite übernommen hat. */
async function openControlled(page: Page, path = '/login'): Promise<void> {
  await page.goto(path);
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller) {
      await new Promise((resolve) =>
        navigator.serviceWorker.addEventListener('controllerchange', resolve, { once: true }),
      );
    }
  });
}

test('Manifest ohne Fehler, App installierbar', async ({ tab: page, app: context }) => {
  await openControlled(page);
  const cdp = await context.newCDPSession(page);

  const manifest = (await cdp.send('Page.getAppManifest')) as {
    url: string;
    errors: { message: string }[];
    data?: string;
  };
  expect(manifest.errors, 'Fehler im Manifest').toEqual([]);
  expect(manifest.url).toMatch(/\/manifest\.webmanifest$/);
  const data = JSON.parse(manifest.data ?? '{}') as {
    name: string;
    short_name: string;
    id: string;
    start_url: string;
    scope: string;
    display: string;
    lang: string;
    icons: { src: string; sizes: string; purpose?: string }[];
  };
  expect(data).toMatchObject({
    name: 'MCI Raumbuchung',
    short_name: 'Raumbuchung',
    id: '/',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    lang: 'de',
  });
  const icon = (sizes: string, purpose?: string) =>
    data.icons.some((entry) => entry.sizes === sizes && entry.purpose === purpose);
  expect(icon('192x192'), 'Icon 192 px').toBe(true);
  expect(icon('512x512'), 'Icon 512 px').toBe(true);
  expect(icon('512x512', 'maskable'), 'maskierbares Icon 512 px').toBe(true);
  for (const { src } of data.icons) {
    const response = await page.request.get(`/${src}`);
    expect(response.status(), src).toBe(200);
    expect(response.headers()['content-type']).toContain('image/png');
  }
  // Fürs iPhone (kein Manifest-Icon): Icon für den Home-Bildschirm
  await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveAttribute(
    'href',
    '/apple-touch-icon-180x180.png',
  );

  const { installabilityErrors } = (await cdp.send('Page.getInstallabilityErrors')) as {
    installabilityErrors: { errorId: string }[];
  };
  expect(installabilityErrors, 'Chrome hält die App für installierbar').toEqual([]);
});

test('Service Worker übernimmt sofort und hält App-Hülle und Code, nie die API', async ({
  tab: page,
  app: context,
}) => {
  await fakeBackend(context);
  await openControlled(page);

  // autoUpdate: Schon beim ersten Besuch steuert er die Seite, ohne Neuladen (clientsClaim)
  expect(await page.evaluate(() => navigator.serviceWorker.controller?.scriptURL)).toMatch(
    /\/sw\.js$/,
  );

  // Eine Anfrage an die API geht durch, landet aber nicht im Cache
  await page.evaluate(() => fetch('/api/v1/me'));
  const cached = await page.evaluate(async () => {
    const urls: string[] = [];
    for (const name of await caches.keys()) {
      const cache = await caches.open(name);
      urls.push(...(await cache.keys()).map((request) => new URL(request.url).pathname));
    }
    return urls;
  });
  expect(cached).toContain('/index.html');
  expect(cached).toContain('/offline.html');
  expect(cached.some((url) => /^\/assets\/index-.*\.js$/.test(url))).toBe(true);
  expect(cached.some((url) => /^\/assets\/noto-sans-latin-wdth-normal-.*\.woff2$/.test(url))).toBe(
    true,
  );
  expect(cached.filter((url) => url.startsWith('/api/'))).toEqual([]);
});

test('Neue Version übernimmt sofort, auch mit offenem Tab (autoUpdate)', async ({
  tab: page,
}, testInfo) => {
  await openControlled(page);
  const before = await page.evaluate(() => navigator.serviceWorker.controller?.scriptURL);
  expect(before).toMatch(/\/sw\.js$/);

  // Nächster Build: derselbe Service Worker mit anderem Inhalt. `vite preview` liest die Datei bei
  // jeder Anfrage neu (page.route erreicht die Update-Prüfung des Browsers nicht); danach zurück
  const file = path.join(path.dirname(testInfo.config.configFile ?? '.'), 'dist', 'sw.js');
  const original = readFileSync(file, 'utf8');
  writeFileSync(file, `${original}\n// nächste Version\n`);
  let switched: boolean;
  try {
    // Ohne skipWaiting bliebe die neue Version „waiting“, bis alle Tabs zu sind
    switched = await page.evaluate(async () => {
      const registration = await navigator.serviceWorker.getRegistration();
      const changed = new Promise<boolean>((resolve) =>
        navigator.serviceWorker.addEventListener('controllerchange', () => resolve(true), {
          once: true,
        }),
      );
      await registration?.update();
      return Promise.race([
        changed,
        new Promise<boolean>((resolve) => setTimeout(() => resolve(false), 10_000)),
      ]);
    });
  } finally {
    writeFileSync(file, original);
  }
  expect(switched, 'neue Version steuert den offenen Tab').toBe(true);
  await expect
    .poll(() =>
      page.evaluate(async () => {
        const current = await navigator.serviceWorker.getRegistration();
        return { waiting: current?.waiting !== null, active: current?.active?.state };
      }),
    )
    .toEqual({ waiting: false, active: 'activated' });
  // Die App läuft im selben Tab weiter, die App-Hülle bleibt im Cache (Workbox hängt die Revision
  // als Suche an, daher ignoreSearch)
  await expect(page.getByRole('heading', { level: 1, name: 'Anmelden' })).toBeVisible();
  expect(
    await page.evaluate(
      async () => (await caches.match('/index.html', { ignoreSearch: true })) !== undefined,
    ),
  ).toBe(true);
});

test('Ohne Netz: App-Hülle aus dem Cache, sonst die Ersatzseite', async ({
  tab: page,
  app: context,
}) => {
  await openControlled(page);

  await context.setOffline(true);
  try {
    // Jede Adresse der App startet aus dem Cache (hier ohne Anmeldung: die Anmeldung)
    await page.goto('/buchungen');
    await expect(page.getByRole('heading', { level: 1, name: 'Anmelden' })).toBeVisible();

    // Was nicht zur App gehört (Navigation nach /api), bekommt ohne Netz die Ersatzseite
    await page.goto('/api/v1/admin/stats/export.csv');
    await expect(page.getByRole('heading', { level: 1, name: 'Keine Verbindung' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Neu laden' })).toHaveAttribute('href', '/');
    await expect(page).toHaveTitle('Keine Verbindung – MCI Raumbuchung');
  } finally {
    await context.setOffline(false);
  }
});

test('Push: Mitteilung mit Titel und Text, Tipp öffnet die Buchung in der App', async ({
  tab: page,
  app: context,
}) => {
  await fakeBackend(context);
  await context.grantPermissions(['notifications']);
  await context.addInitScript(() => window.sessionStorage.setItem('mrb.token', 'pwa-test'));
  await openControlled(page, '/');
  await expect(page.getByRole('heading', { level: 1, name: 'Räume' })).toBeAttached();

  // Was die offenen Fenster vom Service Worker hören
  await page.evaluate(() => {
    const seen: unknown[] = [];
    (window as unknown as { __sw: unknown[] }).__sw = seen;
    navigator.serviceWorker.addEventListener('message', (event) => seen.push(event.data));
  });

  // Chrome ohne Fenster (headless) behält keine Mitteilungen (`getNotifications` bleibt leer).
  // Deshalb hält der Test im Service Worker fest, was er anzeigen lässt; angezeigt wird trotzdem.
  const worker = context.serviceWorkers().find((candidate) => candidate.url().endsWith('/sw.js'));
  expect(worker, 'Service Worker für evaluate').toBeDefined();
  await worker!.evaluate(() => {
    const shown: { title: string; options: NotificationOptions }[] = [];
    Reflect.set(globalThis, '__shown', shown);
    const show = ServiceWorkerRegistration.prototype.showNotification;
    ServiceWorkerRegistration.prototype.showNotification = function (title, options = {}) {
      shown.push({ title, options });
      return show.call(this, title, options);
    };
  });

  // Push zustellen wie der Push-Dienst (DevTools-Protokoll, Domain ServiceWorker)
  const cdp = await context.newCDPSession(page);
  const registrations: { registrationId: string; scopeURL: string }[] = [];
  cdp.on('ServiceWorker.workerRegistrationUpdated', ({ registrations: updated }) =>
    registrations.push(...updated),
  );
  await cdp.send('ServiceWorker.enable');
  const origin = new URL(page.url()).origin;
  await expect.poll(() => registrations.some((r) => r.scopeURL === `${origin}/`)).toBe(true);
  const { registrationId } = registrations.find((r) => r.scopeURL === `${origin}/`)!;
  await cdp.send('ServiceWorker.deliverPushMessage', {
    origin,
    registrationId,
    // Inhalt wie NotificationService.payload im Backend
    data: JSON.stringify({
      title: 'Check-in nur noch bis 10:05',
      body: 'I-0.15 Projektraum, 10:00–12:00. Ohne Check-in wird der Raum um 10:05 freigegeben.',
      url: '/buchungen?ansicht=aktuell',
      tag: 'booking-12',
      notificationId: 42,
    }),
  });

  await expect
    .poll(() => worker!.evaluate(() => Reflect.get(globalThis, '__shown') as unknown))
    .toEqual([
      {
        title: 'Check-in nur noch bis 10:05',
        options: {
          body: 'I-0.15 Projektraum, 10:00–12:00. Ohne Check-in wird der Raum um 10:05 freigegeben.',
          lang: 'de',
          icon: '/pwa-192x192.png',
          data: { url: '/buchungen?ansicht=aktuell', notificationId: 42 },
          tag: 'booking-12',
          renotify: true,
        },
      },
    ]);
  // Offene Fenster laden Glocke und Buchungen neu
  await expect
    .poll(() => page.evaluate(() => (window as unknown as { __sw: unknown[] }).__sw))
    .toContainEqual({ type: 'mrb:push', notificationId: 42 });

  // Tipp auf die Mitteilung: Das Betriebssystem lässt sich nicht fernsteuern, und ohne Fenster gibt
  // es keine Mitteilung zum Antippen. Der Test löst das Ereignis deshalb im Service Worker selbst
  // aus, mit dem Ziel aus der Mitteilung. Die App wechselt selbst, ohne neu zu laden.
  await page.evaluate(() => {
    (window as unknown as { __loaded: boolean }).__loaded = true;
  });
  const closed = await worker!.evaluate(() => {
    const click = new Event('notificationclick');
    let closed = false;
    Object.defineProperties(click, {
      notification: {
        value: { data: { url: '/buchungen?ansicht=aktuell' }, close: () => (closed = true) },
      },
      waitUntil: {
        value: (promise: Promise<unknown>) => Reflect.set(globalThis, '__click', promise),
      },
    });
    self.dispatchEvent(click);
    return closed;
  });
  expect(closed, 'Mitteilung nach dem Tipp geschlossen').toBe(true);
  await expect(page).toHaveURL(/\/buchungen\?ansicht=aktuell$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Meine Buchungen' })).toBeAttached();
  // Dieselbe Seite, nicht neu geladen
  expect(await page.evaluate(() => (window as unknown as { __loaded?: boolean }).__loaded)).toBe(
    true,
  );
});
