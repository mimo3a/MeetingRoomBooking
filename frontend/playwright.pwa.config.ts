import { defineConfig } from '@playwright/test';
import base from './playwright.config';

/**
 * PWA-Prüfung gegen den gebauten Stand (INT-34): `npm run e2e:pwa`. Baut die App (`vite build`),
 * startet `vite preview` und prüft mit Chrome und dem DevTools-Protokoll, was früher die Kategorie
 * „PWA“ von Lighthouse prüfte (die gibt es in aktuellen Versionen nicht mehr): Manifest,
 * Installierbarkeit, Service Worker mit Cache, App-Hülle und Ersatzseite ohne Netz, Anzeige einer
 * Push-Nachricht und Tipp darauf. Läuft nicht mit den E2E-Tests (`*.pwa.ts`, eigener Ordner).
 *
 * Ohne Backend: Anfragen an `/api` beantworten die Tests selbst (`page.route`). Port über
 * E2E_PWA_PORT (Standard 5211); Browser wie bei den E2E-Tests (E2E_BROWSER_CHANNEL).
 */
const port = Number(process.env.E2E_PWA_PORT ?? 5211);
const baseURL = `http://127.0.0.1:${port}`;
const vite = 'node node_modules/vite/bin/vite.js';

export default defineConfig({
  ...base,
  testDir: './e2e/pwa',
  testMatch: '**/*.pwa.ts',
  testIgnore: [],
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [['list']],
  webServer: {
    command: `${vite} build && ${vite} preview --port ${port} --strictPort --host 127.0.0.1`,
    url: baseURL,
    reuseExistingServer: false,
    timeout: 180_000,
  },
  use: {
    ...base.use,
    baseURL,
    // Hier geht es gerade um den Service Worker (die E2E-Tests sperren ihn)
    serviceWorkers: 'allow',
    timezoneId: 'Europe/Vienna',
  },
  projects: [{ name: 'pwa' }],
});
