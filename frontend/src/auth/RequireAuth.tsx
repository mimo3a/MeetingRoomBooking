import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { Spinner } from '@/components/ui/Spinner';
import { useAuth } from '@/auth/useAuth';
import type { Role } from '@/auth/types';
import { ForbiddenPage } from '@/pages/ForbiddenPage';

/**
 * Schützt einen Bereich. Nicht angemeldet: weiter zum Login, danach zurück hierher.
 * Mit `roles`: andere Rollen sehen einen klaren Hinweis statt einer leeren Seite.
 */
export function RequireAuth({ roles, children }: { roles?: Role[]; children: ReactNode }) {
  const { status, hasRole } = useAuth();
  const location = useLocation();

  if (status === 'loading') {
    return (
      <div className="grid min-h-dvh place-items-center text-ink-2">
        <Spinner label="Anmeldung wird geprüft" size={24} />
      </div>
    );
  }

  if (status === 'anonymous') {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  if (roles && !hasRole(...roles)) {
    return <ForbiddenPage />;
  }

  return <>{children}</>;
}
