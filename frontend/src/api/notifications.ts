import { apiFetch } from '@/api/client';

/*
 * Benachrichtigungen und Web Push (Backend `notification/NotificationController`,
 * `PushSubscriptionController`; INT-33, Josef). In-App-Liste und Push haben denselben Inhalt;
 * `url` ist ein Pfad der App (`/buchungen?ansicht=aktuell`, `/raeume/12`).
 */

/**
 * Art einer Benachrichtigung (`NotificationKind`); `ACCESS_CHANGED` seit INT-96, `SERIES_CANCELLED`
 * (Auto-Storno einer Serie) seit INT-93.
 */
export type NotificationKind =
  | 'REMINDER_START'
  | 'REMINDER_DEADLINE'
  | 'RELEASED'
  | 'ENDED'
  | 'CANCELLED'
  | 'ACCESS_CHANGED'
  | 'SERIES_CANCELLED';

/** Ein Eintrag der In-App-Liste (`NotificationResponse`). */
export interface AppNotification {
  id: number;
  kind: NotificationKind;
  title: string;
  body: string;
  /** Pfad in der App; kann fehlen. */
  url: string | null;
  bookingId: number | null;
  /** UTC-Zeitpunkt als Text. */
  createdAt: string;
  read: boolean;
}

/** `GET /notifications`: neueste zuerst, höchstens 50; `unreadCount` zählt alle ungelesenen. */
export interface NotificationList {
  unreadCount: number;
  items: AppNotification[];
}

/** `GET /push/public-key`: ohne VAPID-Schlüssel auf dem Server `enabled = false`, dann nur In-App. */
export interface PushPublicKey {
  enabled: boolean;
  publicKey: string | null;
}

/** Subscription im Format von `PushSubscription.toJSON()` (`PushSubscriptionRequest`). */
export interface PushSubscriptionBody {
  endpoint: string;
  keys: { p256dh: string; auth: string };
}

export const notificationKeys = {
  all: ['notifications'] as const,
  list: () => ['notifications', 'list'] as const,
  publicKey: ['push', 'public-key'] as const,
};

/** Polling der Glocke: wie die übrigen Live-Daten im Takt von 10–30 s (CLAUDE.md, ADR-007). */
export const NOTIFICATION_POLL_MS = 30_000;

export function fetchNotifications(): Promise<NotificationList> {
  return apiFetch<NotificationList>('/notifications');
}

/** Markiert alle eigenen Einträge als gelesen (204). Einzelne Einträge kennt die API nicht. */
export function markNotificationsRead(): Promise<void> {
  return apiFetch<void>('/notifications/read', { method: 'POST' });
}

export function fetchPushPublicKey(): Promise<PushPublicKey> {
  return apiFetch<PushPublicKey>('/push/public-key');
}

/** Speichert die Subscription dieses Geräts für die angemeldete Person (204, erneut erlaubt). */
export function savePushSubscription(subscription: PushSubscriptionBody): Promise<void> {
  return apiFetch<void>('/push/subscriptions', {
    method: 'POST',
    body: JSON.stringify(subscription),
  });
}

/**
 * Löscht die Subscription dieses Geräts (204, auch ohne Treffer). Beim Abmelden ist das Token
 * schon weg, wenn die Anfrage losgeht; deshalb kann es mitgegeben werden. Ein 401 meldet dann
 * niemanden ab (`auth: false`).
 */
export function deletePushSubscription(endpoint: string, token?: string | null): Promise<void> {
  const init: RequestInit = { method: 'DELETE', body: JSON.stringify({ endpoint }) };
  if (token === undefined) return apiFetch<void>('/push/subscriptions', init);
  return apiFetch<void>(
    '/push/subscriptions',
    { ...init, headers: token ? { Authorization: `Bearer ${token}` } : {} },
    { auth: false },
  );
}
