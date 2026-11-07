/*
 * Was der Browser für Web Push kann und hergibt (INT-34): Erkennung, Berechtigung, Registrierung
 * des Service Workers und die Person, für die dieses Gerät Erinnerungen bekommt. Alles hinter
 * einer Schnittstelle, damit `pushController.ts` ohne echten Browser prüfbar ist.
 */

/**
 * - `supported`: Service Worker, Push und Mitteilungen gehen.
 * - `ios-install`: iPhone/iPad in Safari ohne installierte App. Apple liefert Push nur an eine
 *   installierte PWA (ab iOS 16.4); in Safari selbst fehlt `PushManager`.
 * - `unsupported`: alles andere ohne Push (alte Browser, unsichere Adresse, In-App-Browser).
 */
export type PushSupport = 'supported' | 'unsupported' | 'ios-install';

/** Was die Erkennung vom Gerät braucht; in Tests frei wählbar. */
export interface PlatformInfo {
  userAgent: string;
  maxTouchPoints: number;
  /** Als installierte App gestartet (`display-mode: standalone` oder `navigator.standalone`). */
  standalone: boolean;
  secureContext: boolean;
  serviceWorker: boolean;
  pushManager: boolean;
  notification: boolean;
}

/** iPhone, iPod oder iPad; iPadOS meldet sich als Mac, hat aber einen Touchscreen. */
export function isIos({ userAgent, maxTouchPoints }: PlatformInfo): boolean {
  return /iPad|iPhone|iPod/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1);
}

/**
 * Safari auf iOS, nicht Chrome, Firefox, Edge oder ein eingebetteter Browser (die tragen eigene
 * Kennungen oder kein „Safari/“). Nur dort gibt es „Zum Home-Bildschirm“ mit Push.
 */
export function isIosSafari(info: PlatformInfo): boolean {
  return (
    isIos(info) &&
    /Safari\//.test(info.userAgent) &&
    !/CriOS|FxiOS|EdgiOS|OPiOS|OPT\/|GSA\/|YaBrowser|DuckDuckGo|Brave/.test(info.userAgent)
  );
}

export function detectSupport(info: PlatformInfo): PushSupport {
  if (isIosSafari(info) && !info.standalone) return 'ios-install';
  if (!info.secureContext || !info.serviceWorker || !info.pushManager || !info.notification) {
    return 'unsupported';
  }
  return 'supported';
}

/** Ausschnitt aus `PushSubscription`, den die App nutzt. */
export interface DeviceSubscription {
  endpoint: string;
  options?: { applicationServerKey: ArrayBuffer | null };
  toJSON(): { endpoint?: string; keys?: Record<string, string> };
  unsubscribe(): Promise<boolean>;
}

/** Ausschnitt aus `ServiceWorkerRegistration`. */
export interface DeviceRegistration {
  pushManager: {
    getSubscription(): Promise<DeviceSubscription | null>;
    subscribe(options: {
      userVisibleOnly: boolean;
      applicationServerKey: BufferSource;
    }): Promise<DeviceSubscription>;
  };
}

export interface PushBrowser {
  support(): PushSupport;
  permission(): NotificationPermission;
  /** Fragt den Browser; nur aus einer Handlung heraus (Klick), sonst lehnen Safari und Chrome ab. */
  requestPermission(): Promise<NotificationPermission>;
  /**
   * Registrierung des Service Workers. `waitMs` > 0 wartet so lange auf einen aktiven (erster
   * Besuch: er wird erst nach dem Laden der Seite registriert); 0 nimmt, was da ist.
   */
  registration(waitMs: number): Promise<DeviceRegistration | null>;
  /** Für wen dieses Gerät Erinnerungen bestellt hat (Konto-ID), sonst `null`. */
  readOwner(): number | null;
  writeOwner(userId: number): void;
  clearOwner(): void;
}

/** Schlüssel im localStorage: gilt pro Gerät und Browser, nicht pro Tab (anders als das Token). */
const OWNER_KEY = 'mrb.push.owner';

function platform(): PlatformInfo {
  const nav = navigator as Navigator & { standalone?: boolean };
  let standalone = nav.standalone === true;
  try {
    standalone ||= window.matchMedia('(display-mode: standalone)').matches;
  } catch {
    // ohne matchMedia: nur navigator.standalone zählt
  }
  return {
    userAgent: nav.userAgent,
    maxTouchPoints: nav.maxTouchPoints ?? 0,
    standalone,
    secureContext: window.isSecureContext === true,
    serviceWorker: 'serviceWorker' in nav,
    pushManager: 'PushManager' in window,
    notification: 'Notification' in window,
  };
}

function wait(ms: number): Promise<null> {
  return new Promise((resolve) => setTimeout(() => resolve(null), ms));
}

/** Der echte Browser. */
export const browserPush: PushBrowser = {
  support: () => detectSupport(platform()),
  permission: () => ('Notification' in window ? Notification.permission : 'denied'),
  requestPermission: () => Notification.requestPermission(),
  async registration(waitMs) {
    if (!('serviceWorker' in navigator)) return null;
    const existing = await navigator.serviceWorker.getRegistration();
    if (existing?.active || waitMs <= 0) return existing ?? null;
    return Promise.race([navigator.serviceWorker.ready, wait(waitMs)]);
  },
  readOwner() {
    try {
      const value = Number(window.localStorage.getItem(OWNER_KEY));
      return Number.isInteger(value) && value > 0 ? value : null;
    } catch {
      return null;
    }
  },
  writeOwner(userId) {
    try {
      window.localStorage.setItem(OWNER_KEY, String(userId));
    } catch {
      // Ohne Speicher fragt die App nach dem nächsten Anmelden wieder
    }
  },
  clearOwner() {
    try {
      window.localStorage.removeItem(OWNER_KEY);
    } catch {
      // nichts zu tun
    }
  },
};
