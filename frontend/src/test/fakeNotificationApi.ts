import type {
  AppNotification,
  NotificationKind,
  NotificationList,
  PushPublicKey,
  PushSubscriptionBody,
} from '@/api/notifications';
import type { PushBrowser, PushSupport } from '@/notifications/pushBrowser';

/*
 * Ersatz für Vitest (INT-34): Benachrichtigungen und Web Push wie `notification/…` im Backend und
 * wie e2e/fake-api/push.cjs, dazu ein Ersatz-Browser für `createPushController`.
 */

/** Gültiger öffentlicher P-256-Punkt (wie im Ersatz-Backend), Base64url. */
export const FAKE_PUBLIC_KEY =
  'BExeKp_1qVxdjppRBQfLhCcpjNmA3bcWkHBx_j91u4li2kgbjaKAJEw7OwhDJLjITKm079EdmImsIHe7kgrDe1k';

function json(status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

let nextId = 1;

/** Eintrag der In-App-Liste; ohne Angabe ungelesen, gerade eben. */
export function fakeNotification(
  overrides: Partial<AppNotification> & { kind?: NotificationKind } = {},
): AppNotification {
  return {
    id: nextId++,
    kind: 'REMINDER_START',
    title: 'Deine Buchung beginnt um 10:00',
    body: 'I-1.04 Meeting, 10:00–11:00. Check-in bis 10:05, sonst wird der Raum freigegeben.',
    url: '/buchungen',
    bookingId: 1,
    createdAt: new Date().toISOString(),
    read: false,
    ...overrides,
  };
}

type Request = { url: URL; init?: RequestInit };

/**
 * Stand und Antworten: `GET /notifications`, `POST /notifications/read`, `GET /push/public-key`,
 * `POST`/`DELETE /push/subscriptions`. `handle` gibt `undefined` für alle anderen Pfade.
 */
export function createFakeNotificationApi({
  items = [] as AppNotification[],
  publicKey = { enabled: true, publicKey: FAKE_PUBLIC_KEY } as PushPublicKey,
} = {}) {
  const state = {
    items: [...items],
    publicKey,
    subscriptions: [] as PushSubscriptionBody[],
    readCalls: 0,
  };

  const list = (): NotificationList => ({
    unreadCount: state.items.filter((item) => !item.read).length,
    items: [...state.items].sort(
      (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt) || b.id - a.id,
    ),
  });

  function handle({ url, init }: Request): Response | undefined {
    const method = init?.method ?? 'GET';
    const path = url.pathname.replace(/^\/api\/v1/, '');
    if (path === '/notifications' && method === 'GET') return json(200, list());
    if (path === '/notifications/read' && method === 'POST') {
      state.readCalls += 1;
      state.items = state.items.map((item) => ({ ...item, read: true }));
      return new Response(null, { status: 204 });
    }
    if (path === '/push/public-key' && method === 'GET') return json(200, state.publicKey);
    if (path === '/push/subscriptions') {
      const body = JSON.parse(String(init?.body ?? '{}')) as PushSubscriptionBody;
      state.subscriptions = state.subscriptions.filter((s) => s.endpoint !== body.endpoint);
      if (method === 'POST') state.subscriptions.push(body);
      return new Response(null, { status: 204 });
    }
    return undefined;
  }

  return Object.assign(state, { handle, list });
}

/** Ersatz für eine Subscription im Browser. */
export function fakeSubscription(endpoint = 'https://push.example.test/geraet-1') {
  const subscription = {
    endpoint,
    options: { applicationServerKey: null as ArrayBuffer | null },
    unsubscribed: false,
    toJSON: () => ({
      endpoint,
      keys: {
        p256dh:
          'BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtUbVlUls0VJXg7A8u-Ts1XbjhazAkj7I99e8QcYP7DkM',
        auth: 'tBHItJI5svbpez7KI4CCXg',
      },
    }),
    unsubscribe: async () => {
      subscription.unsubscribed = true;
      return true;
    },
  };
  return subscription;
}

export type FakeSubscription = ReturnType<typeof fakeSubscription>;

/**
 * Ersatz-Browser für `createPushController`: Unterstützung, Berechtigung, Antwort auf die
 * Abfrage, vorhandene Subscription und gespeicherte Person frei wählbar; zählt Abfragen und
 * Bestellungen.
 */
export function createFakePushBrowser({
  support = 'supported' as PushSupport,
  permission = 'default' as NotificationPermission,
  answer = 'granted' as NotificationPermission,
  subscription = null as FakeSubscription | null,
  owner = null as number | null,
  registered = true,
  subscribeFails = false,
} = {}) {
  const state = {
    support,
    permission,
    answer,
    subscription,
    owner,
    registered,
    subscribeFails,
    requests: 0,
    subscribes: 0,
  };
  const registration = {
    pushManager: {
      // Abbestellt heißt im Browser: keine Subscription mehr
      getSubscription: async () =>
        state.subscription && !state.subscription.unsubscribed ? state.subscription : null,
      subscribe: async () => {
        state.subscribes += 1;
        if (state.subscribeFails) throw new Error('Push-Dienst nicht erreichbar');
        state.subscription = fakeSubscription(`https://push.example.test/neu-${state.subscribes}`);
        return state.subscription;
      },
    },
  };
  const browser: PushBrowser = {
    support: () => state.support,
    permission: () => state.permission,
    requestPermission: async () => {
      state.requests += 1;
      state.permission = state.answer;
      return state.answer;
    },
    registration: async () => (state.registered ? registration : null),
    readOwner: () => state.owner,
    writeOwner: (id) => {
      state.owner = id;
    },
    clearOwner: () => {
      state.owner = null;
    },
  };
  return Object.assign(state, { browser });
}
