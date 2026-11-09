import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';

/** So lange ist die Region leer, bevor der neue Satz kommt: zwei Änderungen statt keiner. */
export const LIVE_CLEAR_MS = 100;
/** So oft wartet die Meldung noch, solange ein Dialog die Region ausblendet (je 50 ms, höchstens 2 s). */
const HIDDEN_RETRIES = 40;
const HIDDEN_RETRY_MS = 50;

/** Ob die Region für Screenreader gerade ausgeblendet ist (ein offener Dialog setzt `aria-hidden`). */
function hiddenFromScreenReaders(element: HTMLElement | null): boolean {
  return element?.closest('[aria-hidden="true"], [inert]') != null;
}

/**
 * Text für eine höfliche Live-Region (`role="status"`), der auch dann angesagt wird, wenn er
 * gleich lautet wie zuvor oder gerade ein Dialog schließt (INT-41, Prüfung):
 * - Derselbe Satz noch einmal („Link kopiert …“ beim zweiten Kopieren) ändert das DOM nicht, der
 *   Screenreader sagt nichts. `announce` leert die Region deshalb erst und setzt den Satz kurz
 *   danach.
 * - Ein offener Radix-Dialog setzt `aria-hidden` auf den Rest der Seite, bis er ausgeblendet ist.
 *   Eine Änderung darin hört niemand. `announce` wartet deshalb, bis die Region (`regionRef`)
 *   wieder sichtbar ist, höchstens 2 s, und setzt den Satz erst dann.
 *
 * Gibt den aktuellen Text und `announce(text)` zurück; `clear()` leert die Region ohne Ansage.
 */
export function useLiveMessage(regionRef: RefObject<HTMLElement | null>) {
  const [message, setMessage] = useState('');
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const stop = useCallback(() => {
    if (timer.current !== undefined) clearTimeout(timer.current);
    timer.current = undefined;
  }, []);

  const announce = useCallback(
    (text: string) => {
      stop();
      setMessage('');
      let retries = 0;
      const show = () => {
        if (hiddenFromScreenReaders(regionRef.current) && retries < HIDDEN_RETRIES) {
          retries += 1;
          timer.current = setTimeout(show, HIDDEN_RETRY_MS);
          return;
        }
        timer.current = undefined;
        setMessage(text);
      };
      timer.current = setTimeout(show, LIVE_CLEAR_MS);
    },
    [regionRef, stop],
  );

  const clear = useCallback(() => {
    stop();
    setMessage('');
  }, [stop]);

  useEffect(() => stop, [stop]);

  return { message, announce, clear };
}
