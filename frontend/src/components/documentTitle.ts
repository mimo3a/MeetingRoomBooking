import { useEffect, useSyncExternalStore } from 'react';
import { useLocation } from 'react-router-dom';

/**
 * Eigener Titel einer Seite, den die Titeltabelle (`navigation.ts`) nicht kennen kann, etwa der Name
 * eines Raums. Die Seite meldet ihn mit `useOwnDocumentTitle`; `RouteAnnouncer` setzt ihn statt des
 * allgemeinen, solange die Seite unter diesem Pfad offen ist. Vorher setzten Seiten
 * `document.title` selbst, und der Rahmen überschrieb ihn wieder, sobald sich Rolle oder
 * Serverstatus änderten (Raumseite und Türanzeige zeigten dann nur „Raumdetails“ bzw.
 * „Türanzeige“).
 */
export interface OwnTitle {
  pathname: string;
  title: string;
}

let current: OwnTitle | null = null;
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function set(next: OwnTitle | null) {
  current = next;
  listeners.forEach((listener) => listener());
}

/** Der gemeldete Titel (für `RouteAnnouncer`). */
export function useOwnTitle(): OwnTitle | null {
  return useSyncExternalStore(subscribe, () => current);
}

/**
 * Meldet den Titel dieser Seite, ohne „– MCI Raumbuchung“; `undefined`, solange er nicht bekannt
 * ist (dann gilt der allgemeine). Beim Verlassen der Seite fällt er weg.
 */
export function useOwnDocumentTitle(title: string | undefined) {
  const { pathname } = useLocation();
  useEffect(() => {
    if (!title) return;
    const own = { pathname, title };
    set(own);
    return () => {
      if (current === own) set(null);
    };
  }, [pathname, title]);
}
