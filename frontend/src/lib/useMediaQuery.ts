import { useSyncExternalStore } from 'react';

/** Liefert, ob eine Media Query zutrifft, und aktualisiert sich bei Änderungen (z. B. Drehen des Geräts). */
export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const mql = window.matchMedia(query);
      mql.addEventListener('change', onChange);
      return () => mql.removeEventListener('change', onChange);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}
