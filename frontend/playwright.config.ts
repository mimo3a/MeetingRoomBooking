import { defineConfig } from '@playwright/test';

/**
 * E2E-Tests mit Playwright und axe-core (INT-45). Sie laufen gegen eine laufende App, standardmäßig
 * das Frontend aus Docker Compose (http://localhost:5173, `/api` geht dort per nginx ans Backend).
 * Die Testdaten kommen aus dem Seed des Backends (Profil `dev`), siehe e2e/support/seed.ts.
 *
 * Umgebungsvariablen:
 * - E2E_BASE_URL: Adresse des Frontends (Default http://localhost:5173)
 * - E2E_BROWSER_CHANNEL: Browser-Kanal; lokal ist der Default das installierte Chrome (`chrome`),
 *   in der CI (CI=true) das von Playwright mitgebrachte Chromium. `chromium` (oder leer) wählt das
 *   mitgebrachte Chromium auch lokal (vorher `npx playwright install chromium`), `msedge` Edge.
 * - E2E_PASSWORD, E2E_ADMIN_EMAIL, E2E_USER_EMAIL, E2E_STUDENT_EMAIL: Zugangsdaten (Defaults wie
 *   im README unter „Testnutzer und Demo-Daten“)
 */
const baseURL = process.env.E2E_BASE_URL ?? 'http://localhost:5173';
const isCi = Boolean(process.env.CI);
const requested = process.env.E2E_BROWSER_CHANNEL ?? (isCi ? 'chromium' : 'chrome');
const channel = requested === '' || requested === 'chromium' ? undefined : requested;

export default defineConfig({
  testDir: './e2e',
  // Die Bilder fürs Benutzer-Manual sind kein Test: eigene Konfiguration playwright.manual.config.ts
  testIgnore: '**/manual/**',
  // Die Tests ändern bis auf einen eigenen Raum (wird am Ende deaktiviert), Tags `E2E…` (werden
  // am Ende gelöscht) und Buchungen am nächsten Werktag (werden am Ende storniert) keine Daten
  fullyParallel: true,
  forbidOnly: isCi,
  retries: isCi ? 1 : 0,
  workers: isCi ? 1 : undefined,
  timeout: 45_000,
  expect: { timeout: 10_000 },
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'playwright-report' }]],
  use: {
    baseURL,
    channel,
    locale: 'de-AT',
    viewport: { width: 1280, height: 800 },
    // Der Service Worker der PWA (im Compose-Frontend aktiv) soll keine Antworten aus dem Cache liefern
    serviceWorkers: 'block',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  // Die App rechnet fest in Wiener Zeit (src/lib/zone.ts), egal wo das Gerät steht. Alle Tests
  // laufen mit einem Gerät in Wien wie am MCI; der Suchablauf (Datum, Uhrzeit, Öffnungszeiten,
  // „Jetzt buchen“) zusätzlich mit einem Gerät in Los Angeles. Die Uhr hält e2e/support/clock.ts
  // in beiden Fällen auf 09:50 Wiener Zeit an.
  projects: [
    { name: 'wien', use: { timezoneId: 'Europe/Vienna' } },
    {
      name: 'los-angeles',
      use: { timezoneId: 'America/Los_Angeles' },
      testMatch: 'room-booking.spec.ts',
      grep: /Raum suchen und buchen/,
    },
  ],
});
