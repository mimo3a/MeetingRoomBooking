import {
  appPath,
  notificationFor,
  openFromNotification,
  pickWindow,
  readPushPayload,
  type OpenSteps,
  type WindowLike,
} from '@/notifications/pushMessage';

const ORIGIN = 'https://raum.mci.at';

describe('Inhalt einer Push-Nachricht', () => {
  it('liest den Inhalt des Backends (NotificationService.payload)', () => {
    const payload = readPushPayload(
      JSON.stringify({
        title: 'Check-in nur noch bis 10:05',
        body: 'I-1.04 Meeting, 10:00–11:00. Ohne Check-in wird der Raum um 10:05 freigegeben.',
        url: '/buchungen?ansicht=aktuell',
        tag: 'booking-12',
        notificationId: 7,
      }),
    );

    expect(payload).toEqual({
      title: 'Check-in nur noch bis 10:05',
      body: 'I-1.04 Meeting, 10:00–11:00. Ohne Check-in wird der Raum um 10:05 freigegeben.',
      url: '/buchungen?ansicht=aktuell',
      tag: 'booking-12',
      notificationId: 7,
    });
  });

  it('zeigt ohne JSON den Namen der App und den Text', () => {
    expect(readPushPayload('Testnachricht')).toEqual({
      title: 'MCI Raumbuchung',
      body: 'Testnachricht',
      url: '/',
    });
    expect(readPushPayload(null)).toEqual({ title: 'MCI Raumbuchung', body: '', url: '/' });
    expect(readPushPayload('[1, 2]')).toMatchObject({ title: 'MCI Raumbuchung', url: '/' });
    expect(readPushPayload('{"body": "ohne Titel"}')).toMatchObject({
      title: 'MCI Raumbuchung',
      body: 'ohne Titel',
    });
  });

  it('lässt nur Pfade dieser App als Ziel zu', () => {
    expect(appPath('/raeume/12')).toBe('/raeume/12');
    expect(appPath('/buchungen?ansicht=vergangen')).toBe('/buchungen?ansicht=vergangen');
    for (const foreign of [
      'https://example.org/',
      '//example.org/x',
      'javascript:alert(1)',
      '/\\example.org',
      // Tabulator und Zeilenumbruch entfernt der Browser beim Auflösen: daraus würde „//example.org“
      '/\t/example.org',
      '/\n/example.org',
      '/\r\n/example.org/x',
      'raeume/12',
      '',
      null,
      42,
    ]) {
      expect(appPath(foreign)).toBe('/');
    }
    expect(readPushPayload('{"title": "x", "url": "https://example.org"}').url).toBe('/');
    expect(readPushPayload('{"title": "x", "url": "/\\t/example.org"}').url).toBe('/');
  });

  it('ersetzt Mitteilungen zur selben Buchung über das Tag und meldet sich dabei wieder', () => {
    const { title, options } = notificationFor({
      title: 'Check-in nur noch bis 10:05',
      body: 'Text',
      url: '/buchungen?ansicht=aktuell',
      tag: 'booking-12',
      notificationId: 7,
    });

    expect(title).toBe('Check-in nur noch bis 10:05');
    expect(options).toMatchObject({
      body: 'Text',
      lang: 'de',
      tag: 'booking-12',
      renotify: true,
      icon: '/pwa-192x192.png',
      data: { url: '/buchungen?ansicht=aktuell', notificationId: 7 },
    });
    // Ohne Tag kein renotify (das verlangt ein Tag)
    const untagged = notificationFor({ title: 'x', body: '', url: '/' }).options;
    expect(untagged).not.toHaveProperty('tag');
    expect(untagged).not.toHaveProperty('renotify');
  });
});

const tab = (url: string, overrides: Partial<WindowLike> = {}): WindowLike => ({
  url,
  focused: false,
  visibilityState: 'hidden',
  ...overrides,
});

describe('Wohin ein Tipp auf die Mitteilung führt', () => {
  it('nimmt das Fenster mit Fokus, sonst ein sichtbares, sonst das erste, nie die Türanzeige', () => {
    const display = tab(`${ORIGIN}/display/3`, { focused: true });
    const hidden = tab(`${ORIGIN}/raeume`);
    const visible = tab(`${ORIGIN}/buchungen`, { visibilityState: 'visible' });
    const foreign = tab('https://example.org/', { focused: true });

    expect(pickWindow([display, hidden, visible, foreign], ORIGIN)).toBe(visible);
    expect(pickWindow([hidden, display], ORIGIN)).toBe(hidden);
    expect(pickWindow([display, foreign, tab('kaputt')], ORIGIN)).toBeNull();
  });

  function steps(windows: WindowLike[], { asks = true, navigates = true } = {}) {
    const calls: string[] = [];
    const result: OpenSteps<WindowLike> = {
      origin: ORIGIN,
      windows: async () => windows,
      focus: async (client) => calls.push(`focus ${client.url}`),
      ask: async (client, path) => {
        calls.push(`ask ${client.url} ${path}`);
        return asks;
      },
      navigate: async (client, href) => {
        calls.push(`navigate ${client.url} ${href}`);
        return navigates;
      },
      openWindow: async (href) => calls.push(`open ${href}`),
    };
    return { calls, steps: result };
  }

  it('holt ein offenes Fenster nach vorn und lässt die App selbst wechseln', async () => {
    const { calls, steps: open } = steps([tab(`${ORIGIN}/`, { focused: true })]);

    await openFromNotification('/buchungen?ansicht=aktuell', open);

    expect(calls).toEqual([`focus ${ORIGIN}/`, `ask ${ORIGIN}/ /buchungen?ansicht=aktuell`]);
  });

  it('lädt das Fenster neu, wenn die App nicht antwortet, und öffnet sonst ein neues', async () => {
    const silent = steps([tab(`${ORIGIN}/`)], { asks: false });
    await openFromNotification('/raeume/12', silent.steps);
    expect(silent.calls).toEqual([
      `focus ${ORIGIN}/`,
      `ask ${ORIGIN}/ /raeume/12`,
      `navigate ${ORIGIN}/ ${ORIGIN}/raeume/12`,
    ]);

    const stuck = steps([tab(`${ORIGIN}/`)], { asks: false, navigates: false });
    await openFromNotification('/raeume/12', stuck.steps);
    expect(stuck.calls.at(-1)).toBe(`open ${ORIGIN}/raeume/12`);

    const none = steps([tab(`${ORIGIN}/display/1`)]);
    await openFromNotification('/raeume/12', none.steps);
    expect(none.calls).toEqual([`open ${ORIGIN}/raeume/12`]);
  });

  it('öffnet nie eine fremde Adresse', async () => {
    const { calls, steps: open } = steps([]);

    await openFromNotification('https://example.org/phishing', open);
    await openFromNotification('/\t/example.org/phishing', open);

    expect(calls).toEqual([`open ${ORIGIN}/`, `open ${ORIGIN}/`]);
  });
});
