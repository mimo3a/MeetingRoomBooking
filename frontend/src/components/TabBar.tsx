import { NavLink } from 'react-router-dom';
import { cn } from '@/lib/cn';
import { useAuth } from '@/auth/useAuth';
import { navItemsFor } from '@/navigation';

/**
 * Tab-Leiste am Handy: Icon und Text. Den aktiven Bereich zeigen ein Akzentbalken an der Oberkante
 * und kräftigere Schrift, nicht nur die Farbe. Fest am unteren Rand mit Safe-Area, damit sie unter
 * der Home-Geste nicht abgeschnitten wird. Am Desktop ersetzt sie der Header.
 */
export function TabBar() {
  const { user } = useAuth();
  const navItems = navItemsFor(user?.role);

  return (
    <nav
      aria-label="Bereiche"
      className="material fixed inset-x-0 bottom-0 z-30 border-t border-line pb-[var(--safe-bottom)] md:hidden"
    >
      <ul
        className="grid h-[var(--tabbar-height)]"
        style={{ gridTemplateColumns: `repeat(${navItems.length}, 1fr)` }}
      >
        {navItems.map(({ to, label, shortLabel, icon: Icon, end }) => (
          <li key={to} className="flex">
            <NavLink
              to={to}
              end={end}
              className={({ isActive }) =>
                cn(
                  // Fokusrahmen nach innen, sonst schneidet ihn der Bildschirmrand ab
                  'pressable flex flex-1 flex-col items-center justify-center gap-0.5 text-xs outline-offset-[-3px] active:bg-surface-2',
                  // Inaktiv gleich viel Innenabstand, damit nichts springt; kein durchsichtiger Rahmen,
                  // der wäre im Kontrastmodus (forced-colors) an jedem Tab sichtbar
                  isActive
                    ? 'border-t-[3px] border-accent font-semibold text-ink'
                    : 'pt-[3px] font-medium text-ink-2',
                )
              }
            >
              <Icon className="size-5" aria-hidden />
              {shortLabel ?? label}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
