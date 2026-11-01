import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { refreshAfterBookingChange } from '@/api/bookings';
import { notificationKeys } from '@/api/notifications';
import { SW_MESSAGE, appPath } from '@/notifications/pushMessage';

/**
 * Hört auf den Service Worker (`src/sw.ts`, INT-34):
 * - Push angekommen: Glocke und alles mit Buchungen neu laden (ADR-007: Neuladen auch nach Push).
 * - Tipp auf eine Mitteilung: zur Adresse wechseln, ohne die App neu zu laden, und es über den
 *   mitgeschickten Port bestätigen (sonst lädt der Service Worker das Fenster neu). Der Fokus
 *   geht an den Anfang des Inhalts wie bei jedem Seitenwechsel.
 */
export function ServiceWorkerBridge() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  useEffect(() => {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
    const container = navigator.serviceWorker;
    const onMessage = (event: MessageEvent) => {
      const data: unknown = event.data;
      if (data === null || typeof data !== 'object') return;
      const message = data as { type?: unknown; url?: unknown };
      if (message.type === SW_MESSAGE.push) {
        void queryClient.invalidateQueries({ queryKey: notificationKeys.all });
        refreshAfterBookingChange(queryClient);
      } else if (message.type === SW_MESSAGE.open) {
        void navigate(appPath(message.url));
        event.ports[0]?.postMessage('ok');
        window.requestAnimationFrame(() =>
          document.getElementById('main')?.focus({ preventScroll: true }),
        );
      }
    };
    container.addEventListener('message', onMessage);
    // Nachrichten, die vor dem Laden kamen, erst jetzt zustellen (ältere Browser ohne: sofort)
    container.startMessages?.();
    return () => container.removeEventListener('message', onMessage);
  }, [navigate, queryClient]);

  return null;
}
