import { LogOut } from 'lucide-react';
import { NavLink, Outlet } from 'react-router-dom';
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
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-6 px-4">
          <NavLink
            to="/"
            className="flex items-center gap-2.5 rounded-control text-base font-semibold text-ink"
          >
            <Wordmark />
            MCI Raumbuchung
          </NavLink>

          <nav aria-label="Hauptnavigation" className="hidden flex-1 md:block">
            <ul className="flex items-center gap-1">
              {navItems.map(({ to, label, end }) => (
                <li key={to}>
                  <NavLink
                    to={to}
                    end={end}
                    className={({ isActive }) =>
                      cn(
                        'pressable block rounded-control px-3 py-2 text-sm font-medium',
                        isActive
                          ? 'bg-surface-2 text-ink'
                          : 'text-ink-2 hover:bg-surface-2/70 hover:text-ink',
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
