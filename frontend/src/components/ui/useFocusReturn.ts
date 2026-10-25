import { useCallback, useEffect, useLayoutEffect, useRef } from 'react';

/**
 * Fokusrückgabe für Sheet und Dialog, auch während sie hinausgleiten (Bug INT-75).
 *
 * Radix gibt den Fokus erst zurück, wenn das Fenster nicht mehr im Dokument steht, also nach der
 * Animation (rund 0,3 s nach Escape). Bis dahin steht der Fokus noch im schließenden Fenster: Ein
 * Tab in dieser Zeit lief dort weiter, danach sprang der Fokus auf die auslösende Stelle zurück, der
 * Tastendruck war verloren (Escape, sofort Tab: Fokus auf „Jetzt buchen“ statt auf „Zeit wählen“).
 *
 * Drückt jemand Tab, solange das Fenster hinausgleitet und den Fokus noch hat, gibt der Hook den
 * Fokus sofort zurück (`onReturn`); der Tab geht dann von dort aus weiter. Ohne Tastendruck bleibt
 * alles wie bisher: `onCloseAutoFocus` gibt den Fokus am Ende der Animation zurück, einmal.
 *
 * `contentRef` gehört an das Element des Fensters (`Dialog.Content`), `onCloseAutoFocus` an Radix.
 * `onReturn` bekommt ein abbrechbares Ereignis wie `onCloseAutoFocus` von Radix.
 */
export function useFocusReturn(open: boolean, onReturn: (event: Event) => void) {
  const contentRef = useRef<HTMLDivElement | null>(null);
  const returned = useRef(false);
  const latestOnReturn = useRef(onReturn);
  useLayoutEffect(() => {
    latestOnReturn.current = onReturn;
  });

  useEffect(() => {
    if (open) {
      returned.current = false;
      return;
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Tab' || returned.current) return;
      if (!contentRef.current?.contains(document.activeElement)) return;
      returned.current = true;
      // Vor der Standardaktion des Tabs: der Browser geht dann von der auslösenden Stelle weiter
      latestOnReturn.current(new Event('focusreturn', { cancelable: true }));
    };
    document.addEventListener('keydown', onKeyDown, true);
    return () => document.removeEventListener('keydown', onKeyDown, true);
  }, [open]);

  const onCloseAutoFocus = useCallback((event: Event) => {
    if (returned.current) {
      // Schon zurückgegeben; der Fokus steht inzwischen dort, wohin der Tab ging
      event.preventDefault();
      return;
    }
    returned.current = true;
    latestOnReturn.current(event);
  }, []);

  return { contentRef, onCloseAutoFocus };
}
