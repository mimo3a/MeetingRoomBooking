import { useEffect, useState } from 'react';

/**
 * Der Wert, sobald er sich `delayMs` lang nicht geändert hat. Für Suchfelder: Die Anfrage geht erst
 * nach einer Pause beim Tippen raus, nicht nach jedem Buchstaben. Der erste Wert gilt sofort.
 */
export function useDebouncedValue<T>(value: T, delayMs: number): T {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);
  return settled;
}
