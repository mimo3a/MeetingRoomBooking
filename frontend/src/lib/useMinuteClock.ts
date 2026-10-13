import { useEffect, useState } from 'react';

/**
 * Aktuelle Zeit, minutengenau: stellt sich auf den nächsten Minutenwechsel und läuft dann mit.
 * Die eine Uhr der App: Header, Titelblock, Datum der Kontextzeile und Anmeldung fragen hier nach,
 * damit Uhrzeit und Datum nie auseinanderlaufen (auch nicht über Mitternacht).
 */
export function useMinuteClock(): Date {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    let timer = 0;
    const schedule = () => {
      timer = window.setTimeout(
        () => {
          setNow(new Date());
          schedule();
        },
        60_000 - (Date.now() % 60_000),
      );
    };
    // Im Hintergrund und im Standby laufen Timer nach: beim Zurückkommen sofort neu stellen
    const onVisible = () => {
      if (document.visibilityState !== 'visible') return;
      window.clearTimeout(timer);
      setNow(new Date());
      schedule();
    };

    schedule();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, []);

  return now;
}
