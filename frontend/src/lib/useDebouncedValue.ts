import { useEffect, useState } from 'react';

/**
 * `value`, aber erst, wenn er sich `delayMs` lang nicht geändert hat (Entprellen). Für Abfragen,
 * die beim Tippen nicht bei jedem Zeichen hinausgehen sollen, etwa die Alternativvorschläge im
 * Buchungsdialog (INT-25) und die Suche in der Nutzerverwaltung (INT-14). Der erste Wert gilt
 * sofort. Vergleicht mit `Object.is`; für Schlüssel aus mehreren Teilen einen Text übergeben.
 */
export function useDebouncedValue<T>(value: T, delayMs: number): T {
  const [settled, setSettled] = useState(value);

  useEffect(() => {
    if (Object.is(value, settled)) return;
    const timer = window.setTimeout(() => setSettled(value), delayMs);
    return () => window.clearTimeout(timer);
  }, [value, settled, delayMs]);

  return settled;
}
