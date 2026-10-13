import { NavLink, Outlet } from 'react-router-dom';
import { TabBar } from '@/components/TabBar';
import { Wordmark } from '@/components/Wordmark';
import { cn } from '@/lib/cn';
import { navItems } from '@/navigation';

/**
 * Grundlayout: Skip-Link, durchscheinender Header (am Desktop mit Navigation), Inhalt,
 * am Handy die Tab-Leiste. Der Inhalt bekommt unten Platz für die Leiste.
 */
export function Layout() {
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

          <nav aria-label="Hauptnavigation" className="hidden md:block">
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
