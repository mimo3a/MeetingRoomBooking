import { LogOut } from 'lucide-react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '@/auth/useAuth';
import { roleLabel } from '@/auth/types';
import { LocationControl } from '@/booking/LocationControl';
import { Brand, BrandLine } from '@/components/Brand';
import { Clock } from '@/components/Clock';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { TabBar } from '@/components/TabBar';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/cn';
import { areaFor, headerTitleFor, navItemsFor } from '@/navigation';
import { IosInstallHint } from '@/notifications/IosInstallHint';
import { NotificationBell } from '@/notifications/NotificationBell';

/**
 * Grundlayout: Skip-Link, orange Markenlinie, weißer Header, Inhalt, am Handy die Tab-Leiste.
 * Ab 768 px trägt der Header Marke, Navigation, Standort und Abmelden, ab 1024 px auch Name und
 * Rolle. Darunter zeigt er Zeichen, Seitentitel, Uhrzeit, Standort (nur das Zeichen) und Abmelden;
 * die Navigation übernimmt die Tab-Leiste. Der Standort (`LocationControl`, INT-29) fragt nach dem
 * Anmelden, wo man ist.
 */
export function Layout() {
  const { user, logout } = useAuth();
  const { pathname } = useLocation();
  // Auf Unterseiten (Raumdetails) bleibt der Bereich markiert, zu dem sie gehören
  const current = areaFor(pathname);
  const navItems = navItemsFor(user?.role);
  // Admins: vier Einträge in der Navigation; dafür wird es zwischen 1024 und 1279 px eng
  const wideNavigation = navItems.length > 2;

  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-control focus:bg-accent focus:px-4 focus:py-2 focus:font-medium focus:text-on-accent"
      >
        Zum Inhalt springen
      </a>

      <header className="sticky top-0 z-30 border-b border-line bg-surface pt-[var(--safe-top)]">
        <BrandLine />
        {/* `header-row`: 56 px, ab 768 px 64 px; --header-height hält auch Sprungziele frei (index.css).
            Bei Admins bleiben die Abstände bis 1279 px wie am Tablet (24 px) und rechts 12 px statt
            16 px: Sonst wurde bei 1024 px schon „Admin Demo“ gekürzt, seit der Standort dazukam */}
        <div
          className={cn(
            'header-row page-frame flex items-center gap-3 md:gap-6',
            wideNavigation ? 'xl:gap-10' : 'lg:gap-10',
          )}
        >
          {/*
           * Link statt NavLink: sonst trügen auf der Startseite zwei Links aria-current. Der Name
           * steht am Link, weil der Schriftzug je nach Breite ganz oder teilweise ausgeblendet ist.
           */}
          <Link
            to="/"
            aria-label="MCI Raumbuchung"
            className="hit-44 flex shrink-0 items-center rounded-control"
          >
            <Brand responsive />
          </Link>

          {/*
           * Handy: der Seitentitel steht im Header. Nur fürs Auge, die Hauptüberschrift der Seite
           * (PageTitle) trägt denselben Titel für Screenreader. Er wird nie abgeschnitten: Reicht
           * der Platz nicht (320 px, vergrößerte Schrift), bricht er um.
           */}
          <p
            aria-hidden="true"
            className="schild min-w-0 flex-1 text-[1.625rem] wrap-anywhere md:hidden"
          >
            {headerTitleFor(pathname, user?.role)}
          </p>

          {/* Die Navigation behält die Breite ihrer Einträge; wird es eng, gibt der Name rechts nach */}
          <nav aria-label="Hauptnavigation" className="hidden shrink-0 grow self-stretch md:block">
            <ul className="flex h-full gap-2 lg:gap-1">
              {navItems.map(({ to, label, end }) => (
                <li key={to} className="flex">
                  <NavLink
                    to={to}
                    end={end}
                    className={({ isActive }) =>
                      cn(
                        // So hoch wie der Header, deshalb der Fokusrahmen nach innen
                        'pressable relative flex items-center px-3 text-label whitespace-nowrap outline-offset-[-3px] active:bg-surface-2 lg:px-3.5',
                        // Aktiv: kräftigere Schrift und ein Akzentbalken an der Unterkante des
                        // Headers, nicht nur ein Farbton. Als Rahmen eines ::before, denn ein
                        // Rahmen bleibt im Kontrastmodus (forced-colors) sichtbar, ein Schatten nicht
                        isActive || current?.to === to
                          ? 'font-semibold text-ink before:absolute before:inset-x-0 before:bottom-0 before:border-b-[3px] before:border-accent'
                          : 'font-medium text-ink-2 hover:text-ink',
                      )
                    }
                  >
                    {label}
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>

          <div
            className={cn(
              'flex shrink-0 items-center gap-1 md:gap-4 lg:min-w-0 lg:shrink',
              wideNavigation && 'lg:gap-3 xl:gap-4',
            )}
          >
            {/*
             * Am Handy auf jeder Breite ab 320 px. Die Schwelle ist in rem: nur wer die Schrift
             * stark vergrößert, kommt darunter, und dann braucht der Titel den Platz der Uhr.
             */}
            <Clock className="hidden text-xl min-[20rem]:block md:hidden" />
            {user && (
              <>
                {/* Standort (Simulation, INT-29): fragt nach dem Anmelden, danach jederzeit änderbar */}
                <LocationControl wideNavigation={wideNavigation} />
                {/* Ein langer Name wird gekürzt, statt über die Navigation zu laufen; `title` zeigt ihn ganz */}
                <p className="hidden min-w-0 text-right leading-tight lg:block" title={user.name}>
                  <span className="block truncate text-sm font-semibold text-ink">{user.name}</span>
                  <span className="block truncate text-meta text-ink-2">
                    {roleLabel[user.role]}
                  </span>
                </p>
                {/* Benachrichtigungen mit Zahl der ungelesenen, auf jeder Breite (INT-34) */}
                <NotificationBell />
                {/*
                 * Eine Schaltfläche für alle Breiten: ab 768 px umrandet mit Text, darunter nur
                 * das Icon auf 44 × 44 px ohne Rahmen. Der Text bleibt dort für Screenreader.
                 */}
                <Button
                  variant="secondary"
                  onClick={logout}
                  leadingIcon={<LogOut className="size-5 md:hidden" aria-hidden />}
                  className="max-md:-mr-2 max-md:w-11 max-md:border-transparent max-md:px-0 md:px-3.5 md:text-sm md:font-medium"
                >
                  <span className="sr-only md:not-sr-only">Abmelden</span>
                </Button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Ziel des Skip-Links und des Fokus nach einem Seitenwechsel, daher ohne Fokusrahmen */}
      <main
        id="main"
        tabIndex={-1}
        className="page-frame flex-1 pt-4 pb-[calc(var(--tabbar-height)+var(--safe-bottom)+1.5rem)] outline-none md:pt-0 md:pb-16"
      >
        {/* Nur auf iPhone und iPad in Safari ohne installierte App (INT-34) */}
        <IosInstallHint />
        {/* Scheitert eine Seite (Update, Renderfehler), bleiben Header und Navigation bedienbar;
            auf einer anderen Adresse versucht die Grenze es neu */}
        <ErrorBoundary resetKey={pathname}>
          <Outlet />
        </ErrorBoundary>
      </main>

      <TabBar />
    </div>
  );
}
