import { useEffect } from 'react';

/**
 * Hält den Bildschirm wach, solange die Seite sichtbar ist (Screen Wake Lock API), damit die
 * Türanzeige nicht nach einer Minute dunkel wird. Nur eine Hilfe: Ältere Browser kennen die API
 * nicht, und sie braucht HTTPS (oder localhost). Darauf verlässt sich niemand; im Manual steht, wie
 * man das Tablet selbst wach hält. Das Betriebssystem gibt die Sperre frei, wenn die Seite in den
 * Hintergrund geht; beim Zurückkommen wird sie neu angefordert.
 */
export function useWakeLock() {
  useEffect(() => {
    if (!('wakeLock' in navigator)) return;
    let sentinel: WakeLockSentinel | null = null;
    let cancelled = false;

    const request = () => {
      if (document.visibilityState !== 'visible' || (sentinel && !sentinel.released)) return;
      navigator.wakeLock.request('screen').then(
        (lock) => {
          if (cancelled) lock.release().catch(() => undefined);
          else sentinel = lock;
        },
        () => {
          // Abgelehnt (Energiesparmodus, keine Berechtigung): die Anzeige läuft trotzdem
        },
      );
    };

    request();
    document.addEventListener('visibilitychange', request);
    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', request);
      sentinel?.release().catch(() => undefined);
    };
  }, []);
}
