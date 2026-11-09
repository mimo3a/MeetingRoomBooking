import { NavLink, useLocation } from 'react-router-dom';
import { cn } from '@/lib/cn';
import { useAuth } from '@/auth/useAuth';
import { tabLabelWithBreaks } from '@/components/tabLabel';
import { areaFor, navItemsFor } from '@/navigation';

/**
 * Tab-Leiste am Handy: weiß mit Haarlinie, je Tab ein Icon über dem Text. Den aktiven Bereich
 * zeigen ein Akzentbalken an der Oberkante und kräftigere Schrift, nicht nur die Farbe. Fest am
 * unteren Rand mit Safe-Area, damit sie unter der Home-Geste nicht abgeschnitten wird. Ab 768 px
 * ersetzt sie der Header.
 */
export function TabBar() {
  const { user } = useAuth();
  const navItems = navItemsFor(user?.role);
  // Auf Unterseiten (Raumdetails) bleibt der Bereich markiert, zu dem sie gehören
  const current = areaFor(useLocation().pathname);

  return (
    <nav
      aria-label="Bereiche"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface pb-[var(--safe-bottom)] md:hidden"
    >
      {/* Die Haarlinie zählt zu den 64 px, wie gezeichnet; bei stark vergrößerter Schrift wächst die Leiste */}
      <ul
        className="grid min-h-[calc(var(--tabbar-height)-1px)]"
        style={{ gridTemplateColumns: `repeat(${navItems.length}, minmax(0, 1fr))` }}
      >
        {navItems.map(({ to, label, shortLabel, icon: Icon, end }) => (
          <li key={to} className="flex min-w-0">
            <NavLink
              to={to}
              end={end}
              className={({ isActive }) =>
                cn(
                  // Fokusrahmen nach innen, sonst schneidet ihn der Bildschirmrand ab
                  'pressable relative flex min-w-0 flex-1 flex-col items-center justify-center gap-1 text-xs outline-offset-[-3px] active:bg-surface-2',
                  // Der Balken ist der Rahmen eines ::before: so bleibt der Inhalt in beiden
                  // Zuständen mittig, und im Kontrastmodus (forced-colors) ist er nur am aktiven
                  // Tab zu sehen
                  isActive || current?.to === to
                    ? 'font-semibold text-ink before:absolute before:inset-x-0 before:top-0 before:border-t-[3px] before:border-accent'
                    : 'font-medium text-ink-2',
                )
              }
            >
              <Icon className="size-5 shrink-0" aria-hidden />
              {/* Kein Abschneiden: passt ein Name bei vergrößerter Schrift nicht, bricht er an
                  einer Silbe mit Trennstrich um („Ver-wal-tung“, tabLabel.ts); mitten in einer
                  Silbe erst, wenn auch die nicht mehr passt (über 200 % bei 320 px). Innenabstand
                  nur 2 px je Seite: Mit 4 px passte „chun-“ bei 200 % nicht mehr in ein Viertel von
                  320 px. Vorgelesen wird der Name ohne weiche Trennstriche: Manche Screenreader
                  sagen ihn sonst in Silben */}
              <span
                aria-hidden="true"
                className="max-w-full px-0.5 text-center wrap-anywhere hyphens-auto"
              >
                {tabLabelWithBreaks(shortLabel ?? label)}
              </span>
              <span className="sr-only">{shortLabel ?? label}</span>
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
