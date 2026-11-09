import { useEffect, type RefObject } from 'react';

/**
 * Hält das fokussierte Element in einem offenen Sheet oder Dialog im Bild (WCAG 2.4.7 und 2.4.11,
 * INT-46).
 *
 * Die Fokusfalle von Radix setzt den Fokus beim Umlauf (Tab vom letzten Bedienelement auf das erste,
 * Umschalt+Tab vom ersten auf das letzte) mit `focus({ preventScroll: true })`. Scrollt das Fenster
 * in sich, lag das Ziel danach außerhalb des Bildes: bei 320 × 640 px und 200 % Schrift des Browsers
 * „Schließen“ im Sheet „Raum buchen“ bis 5 768 px darüber (das ganze Sheet scrollt dann, `low:`),
 * in Dialogen, die höher als der Bildschirm sind, die Schaltflächen darunter.
 *
 * Kommt der Fokus per Tastatur von einem anderen Element im Fenster, scrollt der Hook das Ziel im
 * nächsten Frame (nach dem eigenen Scrollen des Browsers) in den sichtbaren Teil jedes
 * Scrollbereichs darin, so wenig wie nötig (wie `block: 'nearest'`), mit dem Fokusrahmen und ohne
 * `scroll-padding` des Bereichs. Die Seite dahinter scrollt nie mit. Unverändert bleiben: der
 * Autofokus beim Öffnen und jeder Fokus, der von außen kommt (Rückgabe aus einem Sheet darüber),
 * Fokus nach Maus oder Finger und alles, was schon ganz zu sehen ist. Bei einem gewöhnlichen Tab
 * scrollt meist schon der Browser weit genug; nur bei Datums- und Zeitfeldern holt Chrome lediglich
 * das Segment (Stunde, Tag) ins Bild, das Feld bleibt am Rand angeschnitten, und der Hook scrollt
 * den Rest nach (bei 320 × 568 px und 100 % „Ende“ in „Raum buchen“ nach Umschalt+Tab 10 px).
 *
 * `contentRef` ist dasselbe Element wie bei `useFocusReturn` (`Dialog.Content`).
 */
export function useRevealFocus(open: boolean, contentRef: RefObject<HTMLElement | null>) {
  useEffect(() => {
    if (!open) return;
    // Nach Maus oder Finger scrollt der Hook nicht, bis wieder eine Taste gedrückt wird
    let pointer = false;
    let frame = 0;
    const onPointerDown = () => {
      pointer = true;
    };
    const onKeyDown = () => {
      pointer = false;
    };
    const onFocusIn = (event: FocusEvent) => {
      const content = contentRef.current;
      const target = event.target;
      const from = event.relatedTarget;
      if (pointer || !content || !(target instanceof HTMLElement)) return;
      if (!content.contains(target) || !(from instanceof Node) || !content.contains(from)) return;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (document.activeElement === target) revealInside(content, target);
      });
    };
    document.addEventListener('pointerdown', onPointerDown, true);
    document.addEventListener('keydown', onKeyDown, true);
    document.addEventListener('focusin', onFocusIn);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true);
      document.removeEventListener('keydown', onKeyDown, true);
      document.removeEventListener('focusin', onFocusIn);
      cancelAnimationFrame(frame);
    };
  }, [open, contentRef]);
}

/** Scrollt `element` in jedem Scrollbereich von innen bis einschließlich `root` ins Bild. */
export function revealInside(root: HTMLElement, element: HTMLElement) {
  for (let node = element.parentElement; node; node = node.parentElement) {
    if (scrollsVertically(node)) showIn(node, element);
    if (node === root) break;
  }
}

function scrollsVertically(node: HTMLElement): boolean {
  const { overflowY } = getComputedStyle(node);
  return (overflowY === 'auto' || overflowY === 'scroll') && node.scrollHeight > node.clientHeight;
}

function showIn(scroller: HTMLElement, element: HTMLElement) {
  const style = getComputedStyle(scroller);
  const frame = scroller.getBoundingClientRect();
  const top = frame.top + scroller.clientTop + (parseFloat(style.scrollPaddingTop) || 0);
  const bottom =
    frame.top +
    scroller.clientTop +
    scroller.clientHeight -
    (parseFloat(style.scrollPaddingBottom) || 0);
  const box = element.getBoundingClientRect();
  // Ganz zu sehen: nichts tun, auch wenn der Fokusrahmen am Rand angeschnitten ist. So weit scrollt
  // auch der Browser bei einem gewöhnlichen Tab; wo er das Element ganz zeigt, bleibt es damit
  // Pixel für Pixel wie vorher (nicht bei Datums- und Zeitfeldern, siehe oben)
  if (box.top >= top - 1 && box.bottom <= bottom + 1) return;
  // Muss gescrollt werden, kommt der Fokusrahmen (3 px, 2 px Abstand) mit ins Bild
  const own = getComputedStyle(element);
  const ring =
    own.outlineStyle === 'none'
      ? 0
      : (parseFloat(own.outlineWidth) || 0) + Math.max(0, parseFloat(own.outlineOffset) || 0);
  const start = box.top - ring;
  const end = box.bottom + ring;
  let delta = 0;
  if (end - start > bottom - top) {
    // Höher als der Bereich: nur, wenn gar nichts davon zu sehen ist, und dann der Anfang
    if (box.bottom <= top || box.top >= bottom) delta = start - top;
  } else if (start < top) {
    delta = start - top;
  } else if (end > bottom) {
    delta = end - bottom;
  }
  if (delta !== 0) scroller.scrollTop += delta;
}
