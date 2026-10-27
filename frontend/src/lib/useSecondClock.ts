import { useEffect, useState } from 'react';

/**
 * Aktuelle Zeit, sekundengenau, aber nur solange `enabled`: für den Countdown bis zur Check-in-Frist.
 * Sonst bleibt der Wert stehen und nichts rendert neu (die App rechnet sonst mit `useMinuteClock`).
 * Stellt sich auf den nächsten Sekundenwechsel, damit die Anzeige nicht zwischen zwei Werten
 * springt, und holt beim Zurückkommen aus dem Hintergrund sofort auf.
 */
export function useSecondClock(enabled: boolean): Date {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    if (!enabled) return;
    let timer = 0;
    const tick = () => {
      setNow(new Date());
      timer = window.setTimeout(tick, 1000 - (Date.now() % 1000));
    };
    const onVisible = () => {
      if (document.visibilityState !== 'visible') return;
      window.clearTimeout(timer);
      tick();
    };

    tick();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [enabled]);

  return now;
}
