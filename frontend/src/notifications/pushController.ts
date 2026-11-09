import type { PushPublicKey, PushSubscriptionBody } from '@/api/notifications';
import type {
  DeviceRegistration,
  DeviceSubscription,
  PushBrowser,
} from '@/notifications/pushBrowser';

/*
 * Erinnerungen per Web Push auf diesem Gerät (INT-34): ob es sie gibt, sie einschalten (nur auf
 * Klick, mit Erklärung davor), beim Backend anmelden und beim Abmelden wieder entfernen. Ohne
 * React; die Oberfläche liest den Zustand über `usePush` (push.ts).
 *
 * Regeln:
 * - Die Abfrage des Browsers kommt nie von selbst, nur auf „Erinnerungen aktivieren“.
 * - Eine Subscription gehört einer Person. Wer sie bestellt hat, steht auf dem Gerät
 *   (`PushBrowser.readOwner`). Meldet sich dieselbe Person wieder an, wird sie beim Backend
 *   aufgefrischt (oder neu angelegt, wenn der Browser sie verworfen hat). Meldet sich jemand
 *   anderes an, wird sie verworfen: Erinnerungen der einen Person landen nie bei einer anderen,
 *   und die neue Person entscheidet selbst.
 * - Abmelden löscht sie beim Backend (`DELETE /push/subscriptions`) und im Browser. Läuft nur die
 *   Sitzung ab, bleibt sie: Erinnerungen sollen auch kommen, wenn die App zu ist.
 */

export type PushStatus =
  /** Niemand angemeldet bzw. noch nicht geprüft. */
  | 'idle'
  /** Prüfung läuft. */
  | 'checking'
  /** Der Server hat keine VAPID-Schlüssel (oder war nicht erreichbar): nichts anbieten. */
  | 'unavailable'
  | 'unsupported'
  /** iPhone/iPad in Safari: erst zum Home-Bildschirm hinzufügen. */
  | 'ios-install'
  /** Im Browser blockiert; nur in dessen Einstellungen zu ändern. */
  | 'denied'
  /** Kann eingeschaltet werden. */
  | 'prompt'
  | 'enabling'
  | 'on'
  | 'disabling'
  /** Einschalten oder Ausschalten ging schief; erneut versuchen geht. */
  | 'failed';

export interface PushApi {
  publicKey(): Promise<PushPublicKey>;
  save(subscription: PushSubscriptionBody): Promise<void>;
  /** `token` beim Abmelden, weil es dann im Speicher schon fehlt. */
  remove(endpoint: string, token?: string | null): Promise<void>;
}

/** So lange wartet „aktivieren“ höchstens auf den Service Worker (erster Besuch: er lädt noch). */
const REGISTRATION_WAIT_MS = 10_000;

/** VAPID-Schlüssel (Base64url) als Bytes für `applicationServerKey`. */
export function keyBytes(base64url: string): Uint8Array<ArrayBuffer> {
  const base64 = base64url.replace(/-/g, '+').replace(/_/g, '/');
  const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(new ArrayBuffer(binary.length));
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return bytes;
}

/** Ob eine Subscription mit diesem Schlüssel bestellt ist; unbekannt zählt als ja (kein Wechsel). */
function sameKey(subscription: DeviceSubscription, key: string): boolean {
  const current = subscription.options?.applicationServerKey;
  if (!current) return true;
  const expected = keyBytes(key);
  const actual = new Uint8Array(current);
  return (
    actual.length === expected.length && actual.every((byte, index) => byte === expected[index])
  );
}

function body(subscription: DeviceSubscription): PushSubscriptionBody {
  const json = subscription.toJSON();
  return {
    endpoint: json.endpoint ?? subscription.endpoint,
    keys: { p256dh: json.keys?.p256dh ?? '', auth: json.keys?.auth ?? '' },
  };
}

async function currentSubscription(
  registration: DeviceRegistration | null,
): Promise<DeviceSubscription | null> {
  return registration ? registration.pushManager.getSubscription() : null;
}

export interface PushController {
  getStatus(): PushStatus;
  subscribe(listener: () => void): () => void;
  /** Nach dem Anmelden bzw. Start mit gültiger Sitzung: Zustand prüfen, eigene auffrischen. */
  sync(userId: number): Promise<void>;
  /** Prüft erneut, wenn die letzte Prüfung am Netz scheiterte (z. B. beim Öffnen der Glocke). */
  retry(): Promise<void>;
  /** Auf Klick: Browser fragen, bestellen, beim Backend anmelden. Liefert den neuen Zustand. */
  enable(): Promise<PushStatus>;
  /** Auf Klick: beim Backend und im Browser abbestellen. */
  disable(): Promise<PushStatus>;
  /** Selbst abgemeldet: Subscription dieses Geräts entfernen (mit dem Token von vorher). */
  releaseOnLogout(token: string | null): Promise<void>;
  /** Sitzung abgelaufen: nur den Zustand vergessen, die Subscription bleibt. */
  reset(): void;
}

export function createPushController(browser: PushBrowser, api: PushApi): PushController {
  let status: PushStatus = 'idle';
  let userId: number | null = null;
  let key: string | null = null;
  let keyFailed = false;
  // Jede Anmeldung, Abmeldung und Prüfung zählt hoch; ein späteres Ergebnis einer älteren
  // Runde ändert nichts mehr (z. B. Abmelden, während die Prüfung noch läuft)
  let round = 0;
  const listeners = new Set<() => void>();

  function set(next: PushStatus): PushStatus {
    if (status !== next) {
      status = next;
      for (const listener of listeners) listener();
    }
    return status;
  }

  /** Vorhandene nehmen, wenn sie zum Schlüssel passt; sonst (neu) bestellen. */
  async function ensureSubscription(
    registration: DeviceRegistration | null,
    existing: DeviceSubscription | null,
    serverKey: string,
  ): Promise<DeviceSubscription> {
    if (existing && sameKey(existing, serverKey)) return existing;
    if (!registration) throw new Error('Kein Service Worker');
    // Neuer VAPID-Schlüssel auf dem Server: Die alte Subscription bekäme nichts mehr
    if (existing) await existing.unsubscribe().catch(() => false);
    return registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: keyBytes(serverKey),
    });
  }

  async function sync(id: number): Promise<void> {
    const run = ++round;
    const current = () => run === round;
    userId = id;
    const support = browser.support();
    // Erst der Server: Ohne VAPID-Schlüssel gibt es nichts anzubieten und nichts zu erklären,
    // auch nicht, dass dieser Browser es nicht könnte
    set('checking');
    let serverKey: PushPublicKey;
    try {
      serverKey = await api.publicKey();
      keyFailed = false;
    } catch {
      keyFailed = true;
      if (current()) set('unavailable');
      return;
    }
    if (!current()) return;
    if (!serverKey.enabled || !serverKey.publicKey) {
      key = null;
      set('unavailable');
      return;
    }
    key = serverKey.publicKey;
    if (support !== 'supported') {
      set(support);
      return;
    }

    const permission = browser.permission();
    let registration: DeviceRegistration | null = null;
    let subscription: DeviceSubscription | null = null;
    try {
      registration = await browser.registration(0);
      subscription = await currentSubscription(registration);
    } catch {
      // ohne Registrierung: wie keine Subscription
    }
    if (!current()) return;
    const owner = browser.readOwner();

    if (permission === 'denied') {
      if (subscription) await subscription.unsubscribe().catch(() => false);
      browser.clearOwner();
      if (current()) set('denied');
      return;
    }
    if (subscription && (owner !== id || permission !== 'granted')) {
      // Gehört jemand anderem (oder niemandem, den das Gerät kennt): nicht weiterverwenden.
      // Der Eintrag beim Backend verschwindet, sobald der Push-Dienst ihn ablehnt (404/410)
      await subscription.unsubscribe().catch(() => false);
      browser.clearOwner();
      if (current()) set('prompt');
      return;
    }
    if (owner === id && permission === 'granted') {
      // Dieselbe Person wie beim Bestellen: auffrischen. Hat der Browser die Subscription
      // verworfen, ohne Rückfrage neu bestellen; die Erlaubnis gilt ja noch
      try {
        const registered = registration ?? (await browser.registration(REGISTRATION_WAIT_MS));
        const fresh = await ensureSubscription(registered, subscription, key);
        if (!current()) return;
        await api.save(body(fresh));
        if (current()) set('on');
      } catch {
        if (current()) set(subscription ? 'on' : 'prompt');
      }
      return;
    }
    if (owner !== null) browser.clearOwner();
    set('prompt');
  }

  async function enable(): Promise<PushStatus> {
    const id = userId;
    const serverKey = key;
    if (id === null || serverKey === null) return status;
    const run = round;
    const current = () => run === round;
    set('enabling');
    // Die Abfrage muss im Klick passieren: kein `await` davor
    let permission: NotificationPermission;
    try {
      permission = await browser.requestPermission();
    } catch {
      permission = browser.permission();
    }
    if (!current()) return status;
    if (permission !== 'granted') return set(permission === 'denied' ? 'denied' : 'prompt');
    try {
      const registration = await browser.registration(REGISTRATION_WAIT_MS);
      const subscription = await ensureSubscription(
        registration,
        await currentSubscription(registration),
        serverKey,
      );
      await api.save(body(subscription));
      if (!current()) {
        // Inzwischen abgemeldet: Diese Subscription gehört niemandem mehr
        await subscription.unsubscribe().catch(() => false);
        return status;
      }
      browser.writeOwner(id);
      return set('on');
    } catch {
      return current() ? set('failed') : status;
    }
  }

  async function disable(): Promise<PushStatus> {
    const run = round;
    const current = () => run === round;
    set('disabling');
    try {
      const subscription = await currentSubscription(await browser.registration(0));
      if (subscription) {
        // Scheitert das Löschen beim Backend, verschwindet der Eintrag dort spätestens, wenn der
        // Push-Dienst ihn nach dem Abbestellen im Browser ablehnt
        await api.remove(subscription.endpoint).catch(() => undefined);
        await subscription.unsubscribe();
      }
      browser.clearOwner();
      return current() ? set('prompt') : status;
    } catch {
      return current() ? set('failed') : status;
    }
  }

  async function releaseOnLogout(token: string | null): Promise<void> {
    round += 1;
    userId = null;
    key = null;
    set('idle');
    if (browser.support() !== 'supported') return;
    try {
      const subscription = await currentSubscription(await browser.registration(0));
      if (subscription) {
        await api.remove(subscription.endpoint, token).catch(() => undefined);
        await subscription.unsubscribe().catch(() => false);
      }
    } catch {
      // Ohne Service Worker gibt es nichts abzumelden
    } finally {
      browser.clearOwner();
    }
  }

  return {
    getStatus: () => status,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    sync,
    retry: () => (keyFailed && userId !== null ? sync(userId) : Promise.resolve()),
    enable,
    disable,
    releaseOnLogout,
    reset() {
      round += 1;
      userId = null;
      key = null;
      set('idle');
    },
  };
}
