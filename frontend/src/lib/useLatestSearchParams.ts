import { useCallback, useLayoutEffect, useRef } from 'react';
import { useSearchParams, type NavigateOptions } from 'react-router-dom';

/**
 * Baut aus der zuletzt gesetzten Adresse die nächste; `null` heißt „nichts ändern“.
 */
export type SearchParamsUpdate = (current: URLSearchParams) => URLSearchParams | null;

/**
 * Wie `useSearchParams`, aber jede Änderung baut auf der zuletzt gesetzten Adresse auf, nicht auf
 * dem letzten Render. Der Router (react-router 7) übernimmt eine neue Adresse als Transition: zwei
 * Änderungen kurz hintereinander (Tag anhaken, dann Gebäude wählen) sähen sonst beide den alten
 * Stand, und die zweite überschriebe die erste. Auch die Funktionsform von `setSearchParams` hilft
 * nicht, sie bekommt ebenfalls den Stand des letzten Renders.
 *
 * Gemerkt werden die selbst gesetzten Adressen, bis React sie gezeigt hat. Zeigt React eine andere
 * (Zurück im Browser, ein Link), gilt ab da wieder die Adresse.
 */
export function useLatestSearchParams() {
  const [searchParams, setSearchParams] = useSearchParams();
  // Selbst gesetzt, aber noch nicht gerendert; die älteste zuerst
  const pending = useRef<string[]>([]);

  useLayoutEffect(() => {
    // Bis hierher eingeholt (die letzte gleiche zählt: an, aus, an ergibt zweimal dieselbe);
    // steht die Adresse gar nicht in der Liste, kam sie von außen
    const shown = pending.current.lastIndexOf(searchParams.toString());
    pending.current = shown === -1 ? [] : pending.current.slice(shown + 1);
  }, [searchParams]);

  const update = useCallback(
    (build: SearchParamsUpdate, options?: NavigateOptions) => {
      const current = pending.current.at(-1) ?? searchParams.toString();
      const next = build(new URLSearchParams(current));
      if (!next || next.toString() === current) return;
      pending.current.push(next.toString());
      setSearchParams(next, options);
    },
    [searchParams, setSearchParams],
  );

  return [searchParams, update] as const;
}
