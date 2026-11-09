import { detectSupport, isIosSafari, type PlatformInfo } from '@/notifications/pushBrowser';

const IPHONE_SAFARI =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1';
const IPHONE_CHROME =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0.6778.73 Mobile/15E148 Safari/604.1';
const IPHONE_IN_APP =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 360.0';
const IPAD_AS_MAC =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15';
const ANDROID_CHROME =
  'Mozilla/5.0 (Linux; Android 15; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';

/** Ein Gerät, das alles kann; einzelne Angaben überschreiben. */
function device(overrides: Partial<PlatformInfo> = {}): PlatformInfo {
  return {
    userAgent: ANDROID_CHROME,
    maxTouchPoints: 5,
    standalone: false,
    secureContext: true,
    serviceWorker: true,
    pushManager: true,
    notification: true,
    ...overrides,
  };
}

describe('Erkennung von Web Push', () => {
  it('kennt Safari auf iPhone und iPad, aber nicht Chrome oder eingebettete Browser auf iOS', () => {
    expect(isIosSafari(device({ userAgent: IPHONE_SAFARI }))).toBe(true);
    // iPadOS meldet sich als Mac, hat aber einen Touchscreen
    expect(isIosSafari(device({ userAgent: IPAD_AS_MAC, maxTouchPoints: 5 }))).toBe(true);
    expect(isIosSafari(device({ userAgent: IPAD_AS_MAC, maxTouchPoints: 0 }))).toBe(false);
    expect(isIosSafari(device({ userAgent: IPHONE_CHROME }))).toBe(false);
    expect(isIosSafari(device({ userAgent: IPHONE_IN_APP }))).toBe(false);
    expect(isIosSafari(device({ userAgent: ANDROID_CHROME }))).toBe(false);
  });

  it('verlangt auf iPhone und iPad in Safari erst die Installation, auch wenn Push fehlt', () => {
    expect(
      detectSupport(device({ userAgent: IPHONE_SAFARI, pushManager: false, standalone: false })),
    ).toBe('ios-install');
  });

  it('bietet Push in der installierten App auf dem iPhone an (ab iOS 16.4)', () => {
    expect(detectSupport(device({ userAgent: IPHONE_SAFARI, standalone: true }))).toBe('supported');
    // Ältere iOS-Versionen haben auch installiert kein PushManager
    expect(
      detectSupport(device({ userAgent: IPHONE_SAFARI, standalone: true, pushManager: false })),
    ).toBe('unsupported');
  });

  it('zeigt Chrome auf dem iPhone keinen Installationshinweis', () => {
    expect(detectSupport(device({ userAgent: IPHONE_CHROME, pushManager: false }))).toBe(
      'unsupported',
    );
  });

  it('braucht sichere Adresse, Service Worker, PushManager und Mitteilungen', () => {
    expect(detectSupport(device())).toBe('supported');
    expect(detectSupport(device({ secureContext: false }))).toBe('unsupported');
    expect(detectSupport(device({ serviceWorker: false }))).toBe('unsupported');
    expect(detectSupport(device({ pushManager: false }))).toBe('unsupported');
    expect(detectSupport(device({ notification: false }))).toBe('unsupported');
  });
});
