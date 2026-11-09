import path from 'node:path';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import { configDefaults } from 'vitest/config';

// Backend-Adresse für den Entwicklungs-Proxy (in Docker Compose: http://backend:8080)
const backendUrl = process.env.VITE_BACKEND_URL ?? 'http://localhost:8080';

type ModuleInfoOf = (
  id: string,
) => { importers: readonly string[]; dynamicImporters: readonly string[] } | null;

const RECHARTS = /[\\/]node_modules[\\/]recharts[\\/]/;

/**
 * Ob ein Paket aus node_modules nur für die Diagramme der Statistik geladen wird: Recharts selbst
 * oder ein Modul, das ausschließlich über Recharts erreicht wird (d3 über victory-vendor, Redux,
 * immer, es-toolkit, react-is …). Statt einer Liste von Paketen zählen die Importe: Kommt ein
 * Paket später auch aus der App (wie clsx), bleibt es im Paket „vendor“ und landet nicht im Chunk
 * der Diagramme, den sonst schon der Start laden müsste.
 */
function onlyForCharts(id: string, moduleInfo: ModuleInfoOf, seen = new Set<string>()): boolean {
  if (RECHARTS.test(id)) return true;
  if (!id.includes('node_modules')) return false;
  // Ein Kreis zurück zu einem Modul auf dem Weg entscheidet nichts, die anderen Importe zählen
  if (seen.has(id)) return true;
  seen.add(id);
  const info = moduleInfo(id);
  const importers = [...(info?.importers ?? []), ...(info?.dynamicImporters ?? [])];
  return (
    importers.length > 0 && importers.every((importer) => onlyForCharts(importer, moduleInfo, seen))
  );
}

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      // Eigener Service Worker (src/sw.ts) statt des erzeugten: Web Push braucht eigenen Code
      // (INT-34). Cachen, Ersatz für Navigationen und Updates wie vorher, siehe dort
      strategies: 'injectManifest',
      srcDir: 'src',
      filename: 'sw.ts',
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'favicon.ico', 'apple-touch-icon-180x180.png'],
      manifest: {
        name: 'MCI Raumbuchung',
        short_name: 'Raumbuchung',
        description: 'Meetingräume am MCI finden, buchen und einchecken',
        lang: 'de',
        // Feste Kennung der installierten App, auch wenn sich start_url einmal ändert
        id: '/',
        start_url: '/',
        display: 'standalone',
        background_color: '#ffffff',
        theme_color: '#ffffff',
        icons: [
          { src: 'pwa-64x64.png', sizes: '64x64', type: 'image/png' },
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          {
            src: 'maskable-icon-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      injectManifest: {
        // Neben dem Standard (js, css, html, darunter offline.html) die lateinische Schriftdatei:
        // ohne sie fiele die installierte App offline auf die Systemschrift zurück, und die kennt
        // keine schmale Breite. API-Antworten cached der Service Worker nicht; das muss so
        // bleiben (der Raumstatus muss aktuell sein). Navigationen nach /api bekommen nie die
        // App-Hülle (src/sw.ts)
        globPatterns: ['**/*.{js,css,html}', 'assets/noto-sans-latin-wdth-normal-*.woff2'],
      },
    }),
  ],
  resolve: {
    alias: { '@': path.resolve(__dirname, 'src') },
  },
  build: {
    rollupOptions: {
      output: {
        // Bibliotheken in ein eigenes Paket: Sie ändern sich selten und bleiben nach einem Update
        // der App im Cache des Browsers; geladen wird nur der neue App-Code. Recharts und was nur
        // Recharts braucht, liegen in einem eigenen Paket „charts“, das erst die Statistik lädt
        // (INT-40): Es ist größer als die übrigen Bibliotheken zusammen.
        manualChunks(id, { getModuleInfo }) {
          if (!id.includes('node_modules')) return;
          return onlyForCharts(id, getModuleInfo) ? 'charts' : 'vendor';
        },
      },
    },
  },
  server: {
    port: 5173,
    host: true,
    proxy: {
      '/api': { target: backendUrl, changeOrigin: true },
    },
  },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    // e2e/ gehört Playwright (npm run e2e), nicht Vitest
    exclude: [...configDefaults.exclude, 'e2e/**'],
    css: false,
    // Lange Abläufe mit userEvent (Raum anlegen: zwölf Felder) brauchen allein rund 2 s; seit jede
    // Datei in zwei Zonen läuft, kamen sie unter voller Last manchmal über die 5 s des Standards
    testTimeout: 15_000,
    // Die App rechnet fest in Wiener Zeit (src/lib/zone.ts), egal in welcher Zone das Gerät läuft.
    // Damit die Tests das beweisen, läuft jede Testdatei zweimal mit einem Gerät außerhalb Wiens:
    // hinter Wien mit anderen Umstellungstagen (Los Angeles) und vor Wien ohne Sommerzeit (Tokio).
    // In Wien selbst fiele Rechnen in Ortszeit des Geräts nicht auf. zone.test.ts prüft, dass die
    // Zone im Test wirklich gilt.
    projects: [
      { name: 'Gerät in Los Angeles', zone: 'America/Los_Angeles' },
      { name: 'Gerät in Tokio', zone: 'Asia/Tokyo' },
    ].map(({ name, zone }) => ({ extends: true, test: { name, env: { TZ: zone } } })),
  },
});
