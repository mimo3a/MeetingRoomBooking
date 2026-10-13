import { ServerOff } from 'lucide-react';
import { useEffect, useRef, type ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Spinner } from '@/components/ui/Spinner';
import { useAuth } from '@/auth/useAuth';
import type { Role } from '@/auth/types';
import { ForbiddenPage } from '@/pages/ForbiddenPage';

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
      <div className="grid min-h-dvh place-items-center text-ink-2">
        <Spinner label="Anmeldung wird geprüft" size={24} />
      </div>
    );
  }

  if (status === 'error') {
    return (
      <main id="main" tabIndex={-1} className="grid min-h-dvh place-items-center px-4 outline-none">
        <h1 className="sr-only">Server nicht erreichbar</h1>
        <div role="alert">
          <EmptyState
            icon={<ServerOff className="size-6" />}
            title="Der Server antwortet gerade nicht"
            description="Du bleibst angemeldet. Versuche es in einem Moment erneut."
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
