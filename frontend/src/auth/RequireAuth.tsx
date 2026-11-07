import { ServerOff, WifiOff } from 'lucide-react';
import { useEffect, useRef, type ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { Brand, BrandLine } from '@/components/Brand';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Spinner } from '@/components/ui/Spinner';
import { useAuth } from '@/auth/useAuth';
import type { Role } from '@/auth/types';
import { ForbiddenPage } from '@/pages/ForbiddenPage';

/**
 * Rahmen für die Zustände vor der eigentlichen Seite: Markenlinie und Marke dort, wo später der
 * Header steht. Seitenrahmen und Zeilenhöhe sind dieselben Klassen wie im Grundlayout (`page-frame`,
 * `header-row` in index.css), damit die Marke beim Wechsel zur Seite nicht springt. Bewusst kein
 * `<header>`: die Landmarke „banner“ gehört dem Grundlayout.
 */
function StartFrame({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-canvas pt-[var(--safe-top)] pb-[var(--safe-bottom)]">
      <BrandLine />
      <div className="border-b border-line">
        <div className="header-row page-frame flex items-center">
          <Brand />
        </div>
      </div>
      {children}
    </div>
  );
}

/**
 * Schützt einen Bereich. Nicht angemeldet: weiter zum Login, danach zurück hierher; nach einem
 * selbst ausgelösten Abmelden ohne Rückweg, damit die nächste Person bei den Räumen startet.
 * Mit `roles`: andere Rollen sehen einen klaren Hinweis statt einer leeren Seite.
 */
export function RequireAuth({ roles, children }: { roles?: Role[]; children: ReactNode }) {
  const { status, sessionEnd, hasRole, retry } = useAuth();
  const location = useLocation();
  const retryButton = useRef<HTMLButtonElement>(null);
  const retried = useRef(false);

  // „Erneut versuchen“ verschwindet während der Prüfung und nimmt den Fokus mit. Danach bekommt ihn
  // die Schaltfläche zurück oder, wenn die Seite da ist, deren Inhalt.
  useEffect(() => {
    if (!retried.current || status === 'loading') return;
    retried.current = false;
    if (status === 'error') retryButton.current?.focus();
    else document.getElementById('main')?.focus({ preventScroll: true });
  }, [status]);

  if (status === 'loading') {
    return (
      <StartFrame>
        <div className="page-frame py-10">
          {/* Der Name steht zusätzlich als aria-label: role="status" bezieht ihn nicht aus dem Inhalt */}
          <p
            role="status"
            aria-label="Anmeldung wird geprüft"
            className="flex items-center gap-3 text-ink-2"
          >
            <Spinner size={20} />
            Anmeldung wird geprüft
          </p>
        </div>
      </StartFrame>
    );
  }

  if (status === 'error') {
    // Ohne Netz startet die installierte App aus dem Cache (Service Worker, INT-34) und landet
    // hier: Dann sagt die Seite das, statt dem Server die Schuld zu geben
    const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
    return (
      <StartFrame>
        <main id="main" tabIndex={-1} className="page-frame outline-none">
          <h1 className="sr-only">Server nicht erreichbar</h1>
          <div role="alert">
            <EmptyState
              icon={offline ? <WifiOff className="size-6" /> : <ServerOff className="size-6" />}
              title={offline ? 'Keine Verbindung' : 'Der Server antwortet gerade nicht'}
              description={
                offline
                  ? 'Du bleibst angemeldet. Die Raumbuchung braucht eine Internetverbindung, damit Räume und Buchungen aktuell sind. Versuche es erneut, sobald du wieder online bist.'
                  : 'Du bleibst angemeldet. Versuche es in einem Moment erneut.'
              }
              action={
                <Button
                  ref={retryButton}
                  onClick={() => {
                    retried.current = true;
                    retry();
                  }}
                >
                  Erneut versuchen
                </Button>
              }
            />
          </div>
        </main>
      </StartFrame>
    );
  }

  if (status === 'anonymous') {
    const state = sessionEnd === 'logout' ? null : { from: location };
    return <Navigate to="/login" replace state={state} />;
  }

  if (roles && !hasRole(...roles)) {
    return <ForbiddenPage />;
  }

  return <>{children}</>;
}
