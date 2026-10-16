import { defineConfig } from '@playwright/test';
import base from './playwright.config';

/**
 * Bilder für das Benutzer-Manual (INT-53): `npm run manual:screenshots`. Gleiche Anmeldung,
 * Adresse und Browserwahl wie die E2E-Tests (E2E_BASE_URL, E2E_BROWSER_CHANNEL, E2E_PASSWORD usw.,
 * siehe playwright.config.ts), aber nur e2e/manual/ und einer nach dem anderen. Die normalen
 * E2E-Tests lassen e2e/manual/ aus.
 *
 * Gleiche Bilder bei jedem Lauf: Browser in Wien und auf Deutsch, Faktor 1 (kleine Dateien),
 * reduzierte Bewegung (Sheets blenden nur ein), Uhr angehalten in den Tests selbst
 * (e2e/support/clock.ts).
 */
export default defineConfig({
  ...base,
  testDir: './e2e/manual',
  testIgnore: [],
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [['list']],
  use: {
    ...base.use,
    timezoneId: 'Europe/Vienna',
    // Datums- und Zeitfelder nehmen ihr Format von der Sprache des Browsers, nicht von der Seite
    // („tt.mm.jjjj“ und „10:00“ statt „mm/dd/yyyy“ und „10:00 AM“)
    launchOptions: { args: ['--lang=de-AT'] },
    deviceScaleFactor: 1,
    reducedMotion: 'reduce',
    trace: 'off',
    screenshot: 'off',
  },
  projects: [{ name: 'manual' }],
});
