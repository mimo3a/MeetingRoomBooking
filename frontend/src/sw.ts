import { clientsClaim } from 'workbox-core';
import {
  cleanupOutdatedCaches,
  createHandlerBoundToURL,
  matchPrecache,
  precacheAndRoute,
  type PrecacheEntry,
} from 'workbox-precaching';
import { NavigationRoute, registerRoute, setCatchHandler } from 'workbox-routing';
import {
  SW_MESSAGE,
  appPath,
  notificationFor,
  openFromNotification,
  readPushPayload,
  type SwMessage,
} from '@/notifications/pushMessage';

/*
 * Service Worker der PWA (vite-plugin-pwa, Strategie `injectManifest`; INT-8, INT-34). Bis INT-34
 * erzeugte das Plugin ihn selbst (`generateSW`); für Web Push braucht es eigenen Code. Das Cachen
 * ist dasselbe wie vorher: App-Hülle, Code, Styles und die lateinische Schrift im Cache, eine neue
 * Version übernimmt sofort, API-Antworten nie aus dem Cache (der Raumstatus muss aktuell sein).
 * Neu: Push-Nachrichten anzeigen, Tipp darauf öffnet die App an der richtigen Stelle, und eine
 * Ersatzseite (`offline.html`), wenn eine Seite ohne Netz nicht zu laden ist.
 */

declare let self: ServiceWorkerGlobalScope & {
  /** Liste der Dateien, die das Plugin beim Build einsetzt (`injectManifest.globPatterns`). */
  __WB_MANIFEST: (PrecacheEntry | string)[];
};

/** Ersatzseite ohne Netz; liegt in `public/` und ist im Cache. */
const OFFLINE_PAGE = 'offline.html';

// Wie bisher mit `registerType: 'autoUpdate'`: Die neue Version wartet nicht, bis alle Tabs zu
// sind, und übernimmt offene Seiten sofort. Lädt eine offene Seite danach ein Stück Code nach, das
// es nicht mehr gibt, sagt die Fehlergrenze „Neue Version verfügbar“ (components/chunkError.ts).
void self.skipWaiting();
clientsClaim();

precacheAndRoute(self.__WB_MANIFEST);
cleanupOutdatedCaches();

// Jede Adresse der App bekommt die App-Hülle aus dem Cache, auch ohne Netz. Navigationen nach
// /api gehören dem Backend (Swagger, Downloads) und gehen ans Netz.
registerRoute(
  new NavigationRoute(createHandlerBoundToURL('index.html'), { denylist: [/^\/api\//] }),
);
registerRoute(
  ({ request, url }) => request.mode === 'navigate' && url.pathname.startsWith('/api/'),
  ({ request }) => fetch(request),
);

// Scheitert eine Navigation (ohne Netz, Hülle fehlt im Cache), kommt die Ersatzseite statt der
// Fehlerseite des Browsers. Alles andere scheitert wie ohne Service Worker.
setCatchHandler(async ({ request }) => {
  if (request.mode === 'navigate') {
    const page = await matchPrecache(OFFLINE_PAGE);
    if (page) return page;
  }
  return Response.error();
});

/** Allen offenen Fenstern der App etwas mitteilen. */
async function tellWindows(message: SwMessage): Promise<void> {
  const windows = await self.clients.matchAll({ type: 'window' });
  for (const client of windows) client.postMessage(message);
}

// Push vom Backend (`NotificationService`): Mitteilung zeigen und offene Fenster neu laden lassen
// (Glocke, Buchungen). Gezeigt wird immer, auch bei offener App: Die Erinnerung zum Check-in soll
// auffallen, und ohne Mitteilung beschwert sich Chrome (`userVisibleOnly`).
self.addEventListener('push', (event) => {
  const payload = readPushPayload(event.data?.text());
  const { title, options } = notificationFor(payload);
  event.waitUntil(
    Promise.all([
      self.registration.showNotification(title, options),
      tellWindows({ type: SW_MESSAGE.push, notificationId: payload.notificationId }),
    ]),
  );
});

/** Bittet die App im Fenster, selbst zur Adresse zu wechseln; wartet höchstens 1 s auf ein Ja. */
function askWindow(client: WindowClient, path: string): Promise<boolean> {
  return new Promise((resolve) => {
    const channel = new MessageChannel();
    const timer = setTimeout(() => resolve(false), 1_000);
    channel.port1.onmessage = () => {
      clearTimeout(timer);
      resolve(true);
    };
    const message: SwMessage = { type: SW_MESSAGE.open, url: path };
    client.postMessage(message, [channel.port2]);
  });
}

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const data = event.notification.data as { url?: unknown } | null;
  event.waitUntil(
    openFromNotification(appPath(data?.url), {
      origin: self.location.origin,
      windows: () => self.clients.matchAll({ type: 'window', includeUncontrolled: true }),
      focus: (client) => client.focus(),
      ask: askWindow,
      navigate: async (client, href) => (await client.navigate(href)) !== null,
      openWindow: (href) => self.clients.openWindow(href),
    }),
  );
});

// Ändert der Push-Dienst die Subscription, kann der Service Worker sie nicht selbst melden (das
// Token liegt nur im Tab). Die App bestellt sie beim nächsten Anmelden neu (pushController.ts).
