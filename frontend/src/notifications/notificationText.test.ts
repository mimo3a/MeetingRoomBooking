import { viennaTime } from '@/lib/zone';
import {
  arrivalText,
  badgeText,
  bellLabel,
  notificationTime,
} from '@/notifications/notificationText';
import { fakeNotification } from '@/test/fakeNotificationApi';

describe('Texte der Glocke', () => {
  // Mittwoch, 28. Oktober 2026, 10:00 in Wien; das Gerät steht je Testlauf woanders (vite.config.ts)
  const now = viennaTime(2026, 10, 28, 10, 0);

  it('nennt die Zeit in Wiener Zeit: heute, gestern, sonst mit Tag', () => {
    expect(notificationTime(viennaTime(2026, 10, 28, 9, 55).toISOString(), now)).toBe(
      'heute, 09:55',
    );
    // Kurz nach Mitternacht in Wien ist in Los Angeles noch der Vortag: zählt trotzdem als heute
    expect(notificationTime(viennaTime(2026, 10, 28, 0, 5).toISOString(), now)).toBe(
      'heute, 00:05',
    );
    expect(notificationTime(viennaTime(2026, 10, 27, 23, 50).toISOString(), now)).toBe(
      'gestern, 23:50',
    );
    expect(notificationTime(viennaTime(2026, 10, 26, 17, 2).toISOString(), now)).toBe(
      'Mo., 26. Okt., 17:02',
    );
    expect(notificationTime('kein Datum', now)).toBe('');
  });

  it('nennt die Zahl der ungelesenen im Namen der Glocke und kürzt das Schild ab zehn', () => {
    expect(bellLabel(0)).toBe('Benachrichtigungen');
    expect(bellLabel(1)).toBe('Benachrichtigungen, 1 ungelesen');
    expect(bellLabel(12)).toBe('Benachrichtigungen, 12 ungelesen');
    expect(badgeText(9)).toBe('9');
    expect(badgeText(10)).toBe('9+');
  });

  it('sagt neue ungelesene beim Polling an, beim ersten Laden nichts', () => {
    const old = fakeNotification({ id: 100, read: true });
    const first = { unreadCount: 0, items: [old] };
    const one = fakeNotification({ id: 101, title: 'Check-in nur noch bis 10:05' });
    const two = fakeNotification({ id: 102 });

    expect(arrivalText(undefined, first)).toBe('');
    expect(arrivalText(first, first)).toBe('');
    expect(arrivalText(first, { unreadCount: 1, items: [one, old] })).toBe(
      'Neue Benachrichtigung: Check-in nur noch bis 10:05',
    );
    expect(arrivalText(first, { unreadCount: 2, items: [two, one, old] })).toBe(
      '2 neue Benachrichtigungen',
    );
    // Neu, aber schon gelesen (auf einem anderen Gerät): nichts zu sagen
    expect(arrivalText(first, { unreadCount: 0, items: [{ ...one, read: true }, old] })).toBe('');
  });
});
