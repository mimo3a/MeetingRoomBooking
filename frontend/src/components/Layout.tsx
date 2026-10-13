import { LogOut } from 'lucide-react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '@/auth/useAuth';
import { roleLabel } from '@/auth/types';
import { TabBar } from '@/components/TabBar';
import { Wordmark } from '@/components/Wordmark';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/cn';
import { navItemsFor } from '@/navigation';

/**
 * Grundlayout: Skip-Link, durchscheinender Header (am Desktop mit Navigation), Inhalt,
 * am Handy die Tab-Leiste. Rechts im Header: wer angemeldet ist und Abmelden.
 */
export function Layout() {
  const { user, logout } = useAuth();
  const navItems = navItemsFor(user?.role);

  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-control focus:bg-accent focus:px-4 focus:py-2 focus:font-medium focus:text-on-accent"
      >
        Zum Inhalt springen
      </a>

      <header className="material sticky top-0 z-30 border-b border-line pt-[var(--safe-top)]">
        <div className="mx-auto flex h-[var(--header-height)] max-w-6xl items-center justify-between gap-6 px-4">
          {/* Link statt NavLink: sonst trügen auf der Startseite zwei Links aria-current */}
          <Link
            to="/"
            className="hit-44 flex items-center gap-2.5 rounded-control text-base font-semibold text-ink"
          >
            <Wordmark />
            MCI Raumbuchung
          </Link>

          <nav aria-label="Hauptnavigation" className="hidden flex-1 md:block">
            <ul className="flex items-center gap-1">
              {navItems.map(({ to, label, end }) => (
                <li key={to}>
                  <NavLink
                    to={to}
                    end={end}
                    className={({ isActive }) =>
                      cn(
                        // Die Links sind breiter als 44 px: `hit-44` wächst nur nach oben und unten
                        'pressable hit-44 block rounded-control px-3 py-2 text-sm font-medium',
                        // Aktiv: Akzentbalken an der Unterkante des Headers, nicht nur ein Farbton.
                        // Als Rahmen eines ::before: ::after gehört der Trefferfläche, und ein
                        // Rahmen bleibt im Kontrastmodus (forced-colors) sichtbar
                        isActive
                          ? 'text-ink before:absolute before:inset-x-3 before:-bottom-2.5 before:border-b-2 before:border-accent'
                          : 'text-ink-2 hover:bg-surface-2/70 hover:text-ink active:bg-surface-2 active:text-ink',
                      )
                    }
                  >
                    {label}
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>

          {user && (
            <div className="flex items-center gap-3">
              <p className="hidden text-right leading-tight lg:block">
                <span className="block text-sm font-medium text-ink">{user.name}</span>
                <span className="block text-xs text-ink-2">{roleLabel[user.role]}</span>
              </p>
              <Button
                variant="ghost"
                size="sm"
                onClick={logout}
                leadingIcon={<LogOut className="size-4" aria-hidden />}
              >
                Abmelden
              </Button>
            </div>
          )}
        </div>
      </header>

      {/* Ziel des Skip-Links und des Fokus nach einem Seitenwechsel, daher ohne Fokusrahmen */}
      <main
        id="main"
        tabIndex={-1}
        className="mx-auto w-full max-w-6xl flex-1 px-4 pt-6 pb-[calc(var(--tabbar-height)+var(--safe-bottom)+1.5rem)] outline-none md:pb-10"
      >
        <Outlet />
      </main>

      <TabBar />
    </div>
  );
}
