import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { notificationKeys } from '@/api/notifications';
import { SW_MESSAGE } from '@/notifications/pushMessage';
import { ServiceWorkerBridge } from '@/notifications/ServiceWorkerBridge';

/** Ersatz für `navigator.serviceWorker`: Nachrichten des Service Workers an die Seite. */
class FakeContainer extends EventTarget {
  started = false;
  startMessages() {
    this.started = true;
  }
  send(data: unknown, ports: MessagePort[] = []) {
    this.dispatchEvent(new MessageEvent('message', { data, ports }));
  }
}

function Where() {
  const location = useLocation();
  return <p data-testid="adresse">{location.pathname + location.search}</p>;
}

function setup() {
  const container = new FakeContainer();
  Object.defineProperty(navigator, 'serviceWorker', { configurable: true, value: container });
  const client = new QueryClient();
  const invalidate = vi.spyOn(client, 'invalidateQueries');
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/']}>
        <ServiceWorkerBridge />
        <main id="main" tabIndex={-1}>
          <Where />
        </main>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return { container, invalidate };
}

describe('Nachrichten des Service Workers (INT-34)', () => {
  afterEach(() => {
    cleanup();
    Reflect.deleteProperty(navigator, 'serviceWorker');
  });

  it('lädt nach einem Push die Glocke und alles mit Buchungen neu', () => {
    const { container, invalidate } = setup();
    expect(container.started).toBe(true);

    act(() => container.send({ type: SW_MESSAGE.push, notificationId: 7 }));

    const keys = invalidate.mock.calls.map(([filters]) => filters?.queryKey);
    expect(keys).toContainEqual(notificationKeys.all);
    expect(keys).toContainEqual(['bookings']);
    expect(keys).toContainEqual(['rooms']);
  });

  it('wechselt nach einem Tipp auf die Mitteilung zur Adresse und bestätigt es', async () => {
    const { container } = setup();
    const channel = new MessageChannel();
    const answer = new Promise((resolve) => {
      channel.port1.onmessage = (event) => resolve(event.data);
    });

    act(() =>
      container.send({ type: SW_MESSAGE.open, url: '/buchungen?ansicht=aktuell' }, [channel.port2]),
    );

    expect(screen.getByTestId('adresse')).toHaveTextContent('/buchungen?ansicht=aktuell');
    await expect(answer).resolves.toBe('ok');
    channel.port1.close();
  });

  it('bleibt bei fremden Adressen in der App und übergeht fremde Nachrichten', () => {
    const { container, invalidate } = setup();

    act(() => container.send({ type: SW_MESSAGE.open, url: 'https://example.org/' }));
    expect(screen.getByTestId('adresse')).toHaveTextContent(/^\/$/);

    act(() => container.send('irgendwas'));
    act(() => container.send({ type: 'workbox-broadcast-update' }));
    expect(invalidate).not.toHaveBeenCalled();
  });
});
