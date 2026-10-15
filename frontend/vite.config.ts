import path from 'node:path';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import { configDefaults } from 'vitest/config';

// Backend-Adresse für den Entwicklungs-Proxy (in Docker Compose: http://backend:8080)
const backendUrl = process.env.VITE_BACKEND_URL ?? 'http://localhost:8080';

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'favicon.ico', 'apple-touch-icon-180x180.png'],
      manifest: {
        name: 'MCI Raumbuchung',
        short_name: 'Raumbuchung',
        description: 'Meetingräume am MCI finden, buchen und einchecken',
        lang: 'de',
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
      workbox: {
        // Neben dem Standard (js, css, html) die lateinische Schriftdatei: ohne sie fiele die
        // installierte App offline auf die Systemschrift zurück, und die kennt keine schmale Breite
        globPatterns: ['**/*.{js,css,html}', 'assets/noto-sans-latin-wdth-normal-*.woff2'],
        // API-Antworten nie aus dem Cache: Raumstatus muss aktuell sein
        navigateFallbackDenylist: [/^\/api\//],
      },
    }),
  ],
  resolve: {
    alias: { '@': path.resolve(__dirname, 'src') },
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
    // Zeitzone des MCI für alle Tests: Tagesgrenzen und Uhrzeiten (auch über die Zeitumstellung)
    // rechnen dann auf jedem Rechner gleich, egal wo er steht.
    env: { TZ: 'Europe/Vienna' },
  },
});
