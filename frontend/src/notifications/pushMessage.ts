/*
 * Gemeinsam für Service Worker (`src/sw.ts`) und App: Inhalt einer Push-Nachricht, was die
 * Mitteilung auf dem Gerät zeigt und wohin ein Tipp darauf führt (INT-34). Ohne React und ohne
 * Browserobjekte, damit es im Service Worker läuft und sich in Vitest prüfen lässt.
 */

/** Nachrichten zwischen Service Worker und den offenen Fenstern der App (`postMessage`). */
export const SW_MESSAGE = {
  /** Eine Push-Nachricht ist angekommen: Glocke und Buchungen neu laden. */
  push: 'mrb:push',
  /** Tipp auf eine Mitteilung: Die App wechselt selbst zur Adresse und bestätigt über den Port. */
  open: 'mrb:open',
} as const;

export type SwMessage =
  | { type: typeof SW_MESSAGE.push; notificationId?: number }
  | { type: typeof SW_MESSAGE.open; url: string };

/** Inhalt einer Push-Nachricht wie `NotificationService.payload` im Backend. */
export interface PushPayload {
  title: string;
  body: string;
  /** Pfad in der App, geprüft mit `appPath`. */
  url: string;
  /** `booking-<id>`: Mitteilungen zur selben Buchung ersetzen einander auf dem Gerät. */
  tag?: string;
  notificationId?: number;
}

const FALLBACK_TITLE = 'MCI Raumbuchung';

/** Platzhalter-Ursprung, gegen den `appPath` auflöst (geht nie ins Netz). */
const PATH_BASE = 'https://app.invalid';

/**
 * Nur Pfade dieser App: beginnt mit `/` und bleibt beim Auflösen wie im Browser auf demselben
 * Ursprung. Alles andere (fremde Adressen, `//host`, `javascript:`, Backslashes, die der Browser wie
 * `/` liest, Tabulator und Zeilenumbruch, die er still entfernt: aus `/⇥/host` wird `//host`) wird
 * zur Startseite, damit eine Nachricht nie aus der App hinausführt. Zurück kommt der Pfad so, wie
 * der Browser ihn auflöst, mit Suche und Anker.
 */
export function appPath(url: unknown): string {
  if (typeof url !== 'string' || !url.startsWith('/')) return '/';
  let resolved: URL;
  try {
    resolved = new URL(url, PATH_BASE);
  } catch {
    return '/';
  }
  if (resolved.origin !== PATH_BASE) return '/';
  return `${resolved.pathname}${resolved.search}${resolved.hash}`;
}

function text(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() !== '' ? value : undefined;
}

/**
 * Liest den Inhalt einer Push-Nachricht. Kein JSON (oder leer): Titel der App und der Text als
 * Inhalt. Eine Mitteilung muss trotzdem erscheinen (`userVisibleOnly`), sonst zeigt Chrome selbst
 * „Diese Website wurde im Hintergrund aktualisiert“.
 */
export function readPushPayload(raw: string | null | undefined): PushPayload {
  let data: unknown = null;
  if (raw) {
    try {
      data = JSON.parse(raw);
    } catch {
      data = null;
    }
  }
  if (data !== null && typeof data === 'object' && !Array.isArray(data)) {
    const value = data as Record<string, unknown>;
    const notificationId = value.notificationId;
    return {
      title: text(value.title) ?? FALLBACK_TITLE,
      body: text(value.body) ?? '',
      url: appPath(value.url),
      tag: text(value.tag),
      notificationId: typeof notificationId === 'number' ? notificationId : undefined,
    };
  }
  return { title: FALLBACK_TITLE, body: raw?.trim() ?? '', url: '/' };
}

/** `NotificationOptions` mit `renotify`, das die Typen von TypeScript nicht mehr kennen. */
export type ShownNotificationOptions = NotificationOptions & { renotify?: boolean };

/** Was `showNotification` bekommt; `data.url` ist das Ziel beim Antippen. */
export function notificationFor(payload: PushPayload): {
  title: string;
  options: ShownNotificationOptions;
} {
  return {
    title: payload.title,
    options: {
      body: payload.body,
      lang: 'de',
      icon: '/pwa-192x192.png',
      data: { url: payload.url, notificationId: payload.notificationId ?? null },
      // Gleiches Tag ersetzt die frühere Mitteilung zur Buchung („Check-in nur noch bis …“ statt
      // „Deine Buchung beginnt …“); `renotify` lässt das Gerät dabei trotzdem wieder melden
      ...(payload.tag ? { tag: payload.tag, renotify: true } : {}),
    },
  };
}

/** Das Nötige eines Fensters (`WindowClient`) für die Wahl, wohin ein Tipp führt. */
export interface WindowLike {
  url: string;
  focused: boolean;
  visibilityState: string;
}

/**
 * Welches offene Fenster der App den Tipp auf eine Mitteilung bekommt: das mit dem Fokus, sonst
 * ein sichtbares, sonst das erste. Nie eine Türanzeige (`/display`): das Tablet an der Tür gehört
 * niemandem und soll nicht die Buchungen einer Person zeigen.
 */
export function pickWindow<T extends WindowLike>(windows: readonly T[], origin: string): T | null {
  const own = windows.filter((candidate) => {
    try {
      const url = new URL(candidate.url);
      return url.origin === origin && !url.pathname.startsWith('/display');
    } catch {
      return false;
    }
  });
  return (
    own.find((candidate) => candidate.focused) ??
    own.find((candidate) => candidate.visibilityState === 'visible') ??
    own[0] ??
    null
  );
}

/** Was der Service Worker zum Öffnen braucht; in Tests ersetzbar. */
export interface OpenSteps<T> {
  origin: string;
  windows(): Promise<readonly T[]>;
  focus(client: T): Promise<unknown>;
  /** Bittet die App im Fenster, selbst zu wechseln; `true`, wenn sie es bestätigt. */
  ask(client: T, path: string): Promise<boolean>;
  /** Lädt das Fenster mit der Adresse neu; `false`, wenn das nicht geht. */
  navigate(client: T, href: string): Promise<boolean>;
  openWindow(href: string): Promise<unknown>;
}

/**
 * Tipp auf eine Mitteilung: ein offenes Fenster der App nach vorn holen und dort die Adresse
 * zeigen, ohne die App neu zu laden (die App wechselt selbst, `SW_MESSAGE.open`). Antwortet sie
 * nicht (ältere Version, noch nicht geladen), lädt das Fenster die Adresse; ohne offenes Fenster
 * öffnet sich ein neues. Ist niemand angemeldet, führt die Anmeldung danach zur Adresse zurück.
 */
export async function openFromNotification<T extends WindowLike>(
  path: string,
  steps: OpenSteps<T>,
): Promise<void> {
  const target = appPath(path);
  const href = new URL(target, steps.origin).href;
  const client = pickWindow(await steps.windows(), steps.origin);
  if (client) {
    // Zuerst nach vorn holen: Das geht nur, solange der Tipp „frisch“ ist
    await steps.focus(client).catch(() => undefined);
    if (await steps.ask(client, target)) return;
    if (await steps.navigate(client, href).catch(() => false)) return;
  }
  await steps.openWindow(href);
}
