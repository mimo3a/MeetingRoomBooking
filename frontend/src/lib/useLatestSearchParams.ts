import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useSearchParams, type NavigateOptions } from 'react-router-dom';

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
 *
 * Zurückgegeben wird außerdem sofort die zuletzt gesetzte Adresse, nicht erst, wenn der Router sie
 * übernommen hat: Ein Feld, dessen Wert aus der Adresse kommt (Sitzplätze, Datum, Uhrzeit), setzt
 * React nach jedem Tastendruck auf den Wert des letzten Renders zurück. Kam die Adresse erst mit
 * der Transition, war das der alte Wert: Aus schnell getipptem „12“ wurde „2“, ein Datum ließ sich
 * nicht eintippen (Bug INT-68). Der gesetzte Stand gilt, bis der Router zu einem neuen Eintrag
 * wechselt (eigener oder fremder, erkennbar am Schlüssel des Eintrags).
 */
export function useLatestSearchParams() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { key: locationKey } = useLocation();
  // Selbst gesetzt, aber noch nicht gerendert; die älteste zuerst
  const pending = useRef<string[]>([]);
  // Zuletzt selbst gesetzt, zum Eintrag, auf dem die Änderung begann
  const [latest, setLatest] = useState<{ locationKey: string; search: string } | null>(null);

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
      // Sofort (dringend) zeigen; die Adresse selbst kommt mit der Transition nach
      setLatest({ locationKey, search: next.toString() });
      setSearchParams(next, options);
    },
    [searchParams, setSearchParams, locationKey],
  );

  // Der Router ist auf einem anderen Eintrag: Der gesetzte Stand ist eingeholt oder überholt und
  // wird vergessen. Sonst gälte er wieder, wenn Zurück im Browser auf den alten Eintrag führt.
  if (latest !== null && latest.locationKey !== locationKey) setLatest(null);
  const latestSearch = latest?.locationKey === locationKey ? latest.search : null;
  const shown = useMemo(
    () => (latestSearch === null ? searchParams : new URLSearchParams(latestSearch)),
    [latestSearch, searchParams],
  );

  return [shown, update] as const;
}
