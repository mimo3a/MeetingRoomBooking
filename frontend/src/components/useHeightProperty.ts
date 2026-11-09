import { useLayoutEffect, type RefObject } from 'react';

/**
 * Schreibt die tatsächliche Höhe eines Elements (mit Rahmen und Innenabstand, auf ganze Pixel
 * aufgerundet) als CSS-Variable an `<html>` und hält sie bei jeder Größenänderung nach
 * (`ResizeObserver`). Ohne das Element (abgemeldet, Türanzeige) gilt wieder der Wert aus
 * `index.css`.
 *
 * Für den Header (`--header-block`): Bei großer Schrift steht der Titel am Handy in einer eigenen
 * Zeile, und der Header wird höher als die Tokens (bei 320 px und 200 % Schrift 184 statt 139 px).
 * `scroll-padding-top` und die Toasts rechneten mit den Tokens, also landeten Fokus, Sprungziele
 * („Zeit wählen“) und Toasts teils unter dem Header (WCAG 2.4.11). Gemessen statt gerechnet, weil
 * die Höhe von Titel, Schrift und Safe-Area abhängt.
 *
 * `useLayoutEffect`, damit die Variable steht, bevor Effekte der Seiten fokussieren oder scrollen.
 * jsdom kennt `ResizeObserver` nicht: Dort wird einmal gemessen.
 */
export function useHeightProperty(ref: RefObject<HTMLElement | null>, property: `--${string}`) {
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    const root = document.documentElement;
    const update = () => {
      const height = element.getBoundingClientRect().height;
      // Ausgeblendet (0 px): nicht als Höhe übernehmen, sonst hielte nichts mehr Platz frei
      if (height > 0) root.style.setProperty(property, `${Math.ceil(height)}px`);
      else root.style.removeProperty(property);
    };
    update();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(update);
    observer?.observe(element);
    return () => {
      observer?.disconnect();
      root.style.removeProperty(property);
    };
  }, [ref, property]);
}
