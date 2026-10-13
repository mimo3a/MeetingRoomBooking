import { NavLink } from 'react-router-dom';
import { cn } from '@/lib/cn';
import { useAuth } from '@/auth/useAuth';
import { navItemsFor } from '@/navigation';

/**
 * Tab-Leiste am Handy: Icon und Text, aktiver Bereich als getönte Pille. Fest am unteren Rand mit
 * Safe-Area, damit sie unter der Home-Geste nicht abgeschnitten wird. Am Desktop ersetzt sie der Header.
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
                  'pressable flex flex-1 flex-col items-center justify-center gap-0.5 text-xs font-medium',
                  isActive ? 'text-accent' : 'text-ink-2',
                )
              }
            >
              {({ isActive }) => (
                <>
                  <span
                    className={cn(
                      'grid h-7 w-12 place-items-center rounded-full transition-colors duration-base ease-out-strong',
                      isActive && 'bg-accent-soft',
                    )}
                  >
                    <Icon className="size-5" strokeWidth={isActive ? 2.25 : 2} aria-hidden />
                  </span>
                  {shortLabel ?? label}
                </>
              )}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
