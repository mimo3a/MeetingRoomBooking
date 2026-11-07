import { setUnauthorizedHandler } from '@/api/client';
import {
  deletePushSubscription,
  fetchNotifications,
  markNotificationsRead,
  savePushSubscription,
} from '@/api/notifications';
import { tokenStore } from '@/auth/tokenStore';

function stubFetch(status = 204, body: unknown = undefined) {
  // Die Parameter stehen da, damit mock.calls ihren Typ kennt
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    void input;
    void init;
    return new Response(body === undefined ? null : JSON.stringify(body), { status });
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

function call(fetchMock: ReturnType<typeof stubFetch>) {
  const [input, init] = fetchMock.mock.calls[0]!;
  return {
    url: String(input),
    method: init?.method ?? 'GET',
    headers: new Headers(init?.headers),
    body: init?.body ? JSON.parse(String(init.body)) : undefined,
  };
}

describe('API der Benachrichtigungen (INT-33, INT-34)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    tokenStore.clear();
    setUnauthorizedHandler(null);
  });

  it('liest die Liste und markiert alles als gelesen', async () => {
    tokenStore.set('token-2');
    const list = stubFetch(200, { unreadCount: 0, items: [] });
    await expect(fetchNotifications()).resolves.toEqual({ unreadCount: 0, items: [] });
    expect(call(list)).toMatchObject({ url: '/api/v1/notifications', method: 'GET' });

    const read = stubFetch();
    await markNotificationsRead();
    expect(call(read)).toMatchObject({ url: '/api/v1/notifications/read', method: 'POST' });
  });

  it('meldet die Subscription im Format von toJSON() an', async () => {
    tokenStore.set('token-2');
    const fetchMock = stubFetch();
    const subscription = {
      endpoint: 'https://push.example.test/1',
      keys: { p256dh: 'p', auth: 'a' },
    };

    await savePushSubscription(subscription);

    const sent = call(fetchMock);
    expect(sent).toMatchObject({ url: '/api/v1/push/subscriptions', method: 'POST' });
    expect(sent.body).toEqual(subscription);
    expect(sent.headers.get('Authorization')).toBe('Bearer token-2');
  });

  it('löscht beim Abmelden mit dem mitgegebenen Token, den Endpoint im Body', async () => {
    const fetchMock = stubFetch();

    await deletePushSubscription('https://push.example.test/1', 'token-2');

    const sent = call(fetchMock);
    expect(sent).toMatchObject({ url: '/api/v1/push/subscriptions', method: 'DELETE' });
    expect(sent.body).toEqual({ endpoint: 'https://push.example.test/1' });
    expect(sent.headers.get('Authorization')).toBe('Bearer token-2');
  });

  it('meldet niemanden ab, wenn das Löschen nach dem Abmelden ein 401 bekommt', async () => {
    stubFetch(401);
    const onUnauthorized = vi.fn();
    setUnauthorizedHandler(onUnauthorized);
    tokenStore.set('token-neu');

    await expect(
      deletePushSubscription('https://push.example.test/1', 'token-alt'),
    ).rejects.toMatchObject({ status: 401 });

    expect(onUnauthorized).not.toHaveBeenCalled();
  });
});
