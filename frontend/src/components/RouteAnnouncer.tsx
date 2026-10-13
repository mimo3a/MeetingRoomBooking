import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { useAuth } from '@/auth/useAuth';
import { documentTitleFor } from '@/navigation';

/**
 * Macht Seitenwechsel für alle Routen wahrnehmbar: setzt den Dokumenttitel, scrollt nach oben und
 * legt den Fokus auf den Inhalt (`#main`), damit Tastatur und Screenreader am Anfang der neuen
 * Seite stehen. Reagiert nur auf den Pfad: der Skip-Link (`#main`) und das erste Laden bleiben
 * unberührt.
 */
export function RouteAnnouncer() {
  const { pathname } = useLocation();
  const { user, status } = useAuth();
  const role = user?.role;
  // Scheitert die Prüfung beim Start, zeigt RequireAuth statt der Seite „Server nicht erreichbar“
  const serverDown = status === 'error';
  const previousPathname = useRef(pathname);

  useEffect(() => {
    document.title = documentTitleFor(pathname, role, serverDown);
  }, [pathname, role, serverDown]);

  useEffect(() => {
    if (previousPathname.current === pathname) return;
    previousPathname.current = pathname;
    window.scrollTo(0, 0);
    document.getElementById('main')?.focus({ preventScroll: true });
  }, [pathname]);

  return null;
}
