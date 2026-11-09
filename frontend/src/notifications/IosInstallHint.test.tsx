import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { IosInstallHint } from '@/notifications/IosInstallHint';
import { PushContext } from '@/notifications/push';
import { createPushController } from '@/notifications/pushController';
import type { PushSupport } from '@/notifications/pushBrowser';
import { FAKE_PUBLIC_KEY, createFakePushBrowser } from '@/test/fakeNotificationApi';

const TITLE = 'Zum Home-Bildschirm hinzufügen, um Erinnerungen zu erhalten';

async function renderHint(support: PushSupport, enabled = true) {
  const device = createFakePushBrowser({ support });
  const controller = createPushController(device.browser, {
    publicKey: async () =>
      enabled ? { enabled: true, publicKey: FAKE_PUBLIC_KEY } : { enabled: false, publicKey: null },
    save: async () => {},
    remove: async () => {},
  });
  await controller.sync(2);
  render(
    <PushContext.Provider value={controller}>
      <main id="main" tabIndex={-1}>
        <IosInstallHint />
      </main>
    </PushContext.Provider>,
  );
}

describe('Installationshinweis fürs iPhone (INT-34)', () => {
  afterEach(() => {
    cleanup();
    window.localStorage.clear();
  });

  it('erscheint auf iPhone und iPad in Safari ohne installierte App', async () => {
    await renderHint('ios-install');

    expect(screen.getByText(TITLE)).toBeVisible();
    expect(screen.getByText(/Tippe in Safari auf „Teilen“/)).toBeVisible();
  });

  it('erscheint nirgends sonst und nicht, wenn der Server keinen Push verschickt', async () => {
    await renderHint('supported');
    expect(screen.queryByText(TITLE)).not.toBeInTheDocument();
    cleanup();

    await renderHint('unsupported');
    expect(screen.queryByText(TITLE)).not.toBeInTheDocument();
    cleanup();

    await renderHint('ios-install', false);
    expect(screen.queryByText(TITLE)).not.toBeInTheDocument();
  });

  it('lässt sich schließen, bleibt dann auf dem Gerät weg und gibt den Fokus an den Inhalt', async () => {
    const ui = userEvent.setup();
    await renderHint('ios-install');

    await ui.click(screen.getByRole('button', { name: 'Hinweis schließen' }));

    expect(screen.queryByText(TITLE)).not.toBeInTheDocument();
    expect(document.getElementById('main')).toHaveFocus();
    expect(window.localStorage.getItem('mrb.iosInstallHint')).toBe('dismissed');

    cleanup();
    await renderHint('ios-install');
    await waitFor(() => expect(screen.queryByText(TITLE)).not.toBeInTheDocument());
  });
});
