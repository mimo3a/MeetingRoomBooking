import type { PushPublicKey, PushSubscriptionBody } from '@/api/notifications';
import { createPushController, keyBytes, type PushApi } from '@/notifications/pushController';
import {
  FAKE_PUBLIC_KEY,
  createFakePushBrowser,
  fakeSubscription,
} from '@/test/fakeNotificationApi';

const LENA = 2;
const MAX = 3;

function fakeApi(publicKey: PushPublicKey = { enabled: true, publicKey: FAKE_PUBLIC_KEY }) {
  const state = {
    publicKey,
    keyFails: false,
    saveFails: false,
    saved: [] as PushSubscriptionBody[],
    removed: [] as { endpoint: string; token: string | null | undefined }[],
  };
  const api: PushApi = {
    publicKey: async () => {
      if (state.keyFails) throw new TypeError('Failed to fetch');
      return state.publicKey;
    },
    save: async (subscription) => {
      if (state.saveFails) throw new TypeError('Failed to fetch');
      state.saved.push(subscription);
    },
    remove: async (endpoint, token) => {
      state.removed.push({ endpoint, token });
    },
  };
  return Object.assign(state, { api });
}

function setup(
  browserOptions: Parameters<typeof createFakePushBrowser>[0] = {},
  key?: PushPublicKey,
) {
  const device = createFakePushBrowser(browserOptions);
  const server = fakeApi(key);
  const controller = createPushController(device.browser, server.api);
  return { device, server, controller };
}

describe('Erinnerungen per Web Push (pushController)', () => {
  it('fragt den Browser beim Anmelden nie von selbst, sondern bietet das Einschalten an', async () => {
    const { device, server, controller } = setup();

    await controller.sync(LENA);

    expect(controller.getStatus()).toBe('prompt');
    expect(device.requests).toBe(0);
    expect(device.subscribes).toBe(0);
    expect(server.saved).toEqual([]);
  });

  it('fragt erst auf Klick, bestellt mit dem Schlüssel des Servers und meldet beim Backend an', async () => {
    const { device, server, controller } = setup();
    await controller.sync(LENA);

    await expect(controller.enable()).resolves.toBe('on');

    expect(device.requests).toBe(1);
    expect(device.subscribes).toBe(1);
    expect(server.saved).toEqual([device.subscription!.toJSON()]);
    expect(device.owner).toBe(LENA);
  });

  it('gibt den Schlüssel als Bytes weiter (65 Byte, unkomprimierter P-256-Punkt)', () => {
    const bytes = keyBytes(FAKE_PUBLIC_KEY);
    expect(bytes).toHaveLength(65);
    expect(bytes[0]).toBe(0x04);
  });

  it('bleibt ohne Erlaubnis beim Angebot bzw. meldet die Sperre', async () => {
    const dismissed = setup({ answer: 'default' });
    await dismissed.controller.sync(LENA);
    await expect(dismissed.controller.enable()).resolves.toBe('prompt');
    expect(dismissed.device.subscribes).toBe(0);

    const blocked = setup({ answer: 'denied' });
    await blocked.controller.sync(LENA);
    await expect(blocked.controller.enable()).resolves.toBe('denied');
    expect(blocked.server.saved).toEqual([]);
  });

  it('meldet einen Fehler beim Bestellen oder Anmelden, und ein zweiter Versuch geht', async () => {
    const { device, server, controller } = setup({ subscribeFails: true });
    await controller.sync(LENA);
    await expect(controller.enable()).resolves.toBe('failed');
    expect(device.owner).toBeNull();

    device.subscribeFails = false;
    server.saveFails = true;
    await expect(controller.enable()).resolves.toBe('failed');
    expect(device.owner).toBeNull();

    server.saveFails = false;
    await expect(controller.enable()).resolves.toBe('on');
    expect(device.owner).toBe(LENA);
  });

  it('zeigt im Browser blockierte Mitteilungen als gesperrt', async () => {
    const { controller } = setup({ permission: 'denied' });
    await controller.sync(LENA);
    expect(controller.getStatus()).toBe('denied');
  });

  it('bietet nichts an, wenn der Server keine VAPID-Schlüssel hat oder nicht antwortet', async () => {
    const { controller, device } = setup({}, { enabled: false, publicKey: null });
    await controller.sync(LENA);
    expect(controller.getStatus()).toBe('unavailable');
    await controller.enable();
    expect(device.requests).toBe(0);

    const offline = setup();
    offline.server.keyFails = true;
    await offline.controller.sync(LENA);
    expect(offline.controller.getStatus()).toBe('unavailable');
    // Beim Öffnen der Glocke prüft er erneut
    offline.server.keyFails = false;
    await offline.controller.retry();
    expect(offline.controller.getStatus()).toBe('prompt');
  });

  it('verlangt auf dem iPhone in Safari erst die Installation und kennt Browser ohne Push', async () => {
    const ios = setup({ support: 'ios-install' });
    await ios.controller.sync(LENA);
    expect(ios.controller.getStatus()).toBe('ios-install');

    // Ohne VAPID-Schlüssel auch kein Installationshinweis „um Erinnerungen zu erhalten“
    const iosWithout = setup({ support: 'ios-install' }, { enabled: false, publicKey: null });
    await iosWithout.controller.sync(LENA);
    expect(iosWithout.controller.getStatus()).toBe('unavailable');

    const old = setup({ support: 'unsupported' });
    await old.controller.sync(LENA);
    expect(old.controller.getStatus()).toBe('unsupported');
    expect(old.server.saved).toEqual([]);

    // Ohne VAPID-Schlüssel verschickt der Server nichts: dann auch kein „Dieser Browser kann keine
    // Erinnerungen anzeigen“, der Abschnitt fehlt wie in jedem anderen Browser
    const oldWithout = setup({ support: 'unsupported' }, { enabled: false, publicKey: null });
    await oldWithout.controller.sync(LENA);
    expect(oldWithout.controller.getStatus()).toBe('unavailable');
  });

  it('frischt die eigene Subscription beim nächsten Anmelden auf, ohne erneut zu fragen', async () => {
    const subscription = fakeSubscription();
    const { device, server, controller } = setup({
      permission: 'granted',
      subscription,
      owner: LENA,
    });

    await controller.sync(LENA);

    expect(controller.getStatus()).toBe('on');
    expect(server.saved).toEqual([subscription.toJSON()]);
    expect(device.requests).toBe(0);
    expect(device.subscribes).toBe(0);
  });

  it('bestellt neu, wenn der Browser die eigene Subscription verworfen hat', async () => {
    const { device, server, controller } = setup({ permission: 'granted', owner: LENA });

    await controller.sync(LENA);

    expect(controller.getStatus()).toBe('on');
    expect(device.requests).toBe(0);
    expect(device.subscribes).toBe(1);
    expect(server.saved).toHaveLength(1);
  });

  it('bestellt neu, wenn der Server einen anderen VAPID-Schlüssel hat', async () => {
    const subscription = fakeSubscription();
    subscription.options.applicationServerKey = new Uint8Array(65).fill(9).buffer;
    const { device, controller } = setup({ permission: 'granted', subscription, owner: LENA });

    await controller.sync(LENA);

    expect(subscription.unsubscribed).toBe(true);
    expect(device.subscribes).toBe(1);
    expect(controller.getStatus()).toBe('on');
  });

  it('verwirft die Subscription einer anderen Person, statt ihre Erinnerungen weiterzuleiten', async () => {
    const subscription = fakeSubscription();
    const { device, server, controller } = setup({
      permission: 'granted',
      subscription,
      owner: LENA,
    });

    await controller.sync(MAX);

    expect(subscription.unsubscribed).toBe(true);
    expect(server.saved).toEqual([]);
    expect(device.owner).toBeNull();
    // Max entscheidet selbst; die Erlaubnis des Browsers gilt schon, gefragt wird trotzdem auf Klick
    expect(controller.getStatus()).toBe('prompt');
    await expect(controller.enable()).resolves.toBe('on');
    expect(device.owner).toBe(MAX);
  });

  it('übernimmt keine fremde Einwilligung ohne Subscription', async () => {
    const { device, controller } = setup({ permission: 'granted', owner: LENA });

    await controller.sync(MAX);

    expect(controller.getStatus()).toBe('prompt');
    expect(device.subscribes).toBe(0);
    expect(device.owner).toBeNull();
  });

  it('entfernt beim Abmelden die Subscription beim Backend (mit dem Token) und im Browser', async () => {
    const subscription = fakeSubscription();
    const { device, server, controller } = setup({
      permission: 'granted',
      subscription,
      owner: LENA,
    });
    await controller.sync(LENA);

    await controller.releaseOnLogout('token-2');

    expect(server.removed).toEqual([{ endpoint: subscription.endpoint, token: 'token-2' }]);
    expect(subscription.unsubscribed).toBe(true);
    expect(device.owner).toBeNull();
    expect(controller.getStatus()).toBe('idle');
  });

  it('lässt die Subscription, wenn nur die Sitzung abläuft', async () => {
    const subscription = fakeSubscription();
    const { device, server, controller } = setup({
      permission: 'granted',
      subscription,
      owner: LENA,
    });
    await controller.sync(LENA);

    controller.reset();

    expect(controller.getStatus()).toBe('idle');
    expect(server.removed).toEqual([]);
    expect(subscription.unsubscribed).toBe(false);
    expect(device.owner).toBe(LENA);
  });

  it('schaltet auf Wunsch aus: beim Backend und im Browser', async () => {
    const subscription = fakeSubscription();
    const { device, server, controller } = setup({
      permission: 'granted',
      subscription,
      owner: LENA,
    });
    await controller.sync(LENA);

    await expect(controller.disable()).resolves.toBe('prompt');

    expect(server.removed).toEqual([{ endpoint: subscription.endpoint, token: undefined }]);
    expect(subscription.unsubscribed).toBe(true);
    expect(device.owner).toBeNull();
  });

  it('verwirft ein spätes Ergebnis, wenn inzwischen abgemeldet wurde', async () => {
    const { device, server, controller } = setup();
    let answer: (permission: NotificationPermission) => void = () => {};
    device.browser.requestPermission = () =>
      new Promise((resolve) => {
        answer = resolve;
      });
    await controller.sync(LENA);

    const pending = controller.enable();
    await controller.releaseOnLogout('token-2');
    answer('granted');
    await pending;

    expect(controller.getStatus()).toBe('idle');
    expect(server.saved).toEqual([]);
    expect(device.owner).toBeNull();
  });

  it('meldet Änderungen an alle, die zuhören', async () => {
    const { controller } = setup();
    const seen: string[] = [];
    const stop = controller.subscribe(() => seen.push(controller.getStatus()));

    await controller.sync(LENA);
    await controller.enable();
    stop();
    controller.reset();

    expect(seen).toEqual(['checking', 'prompt', 'enabling', 'on']);
  });
});
