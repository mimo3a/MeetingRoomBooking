import { UserRound } from 'lucide-react';
import { Fragment, useRef } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '@/auth/useAuth';
import { roleLabel } from '@/auth/types';
import { LocationControl } from '@/booking/LocationControl';
import { Brand, BrandLine } from '@/components/Brand';
import { Clock } from '@/components/Clock';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { headerTitleWords } from '@/components/headerTitle';
import { TabBar } from '@/components/TabBar';
import { useHeightProperty } from '@/components/useHeightProperty';
import { cn } from '@/lib/cn';
import { areaFor, headerTitleFor, navItemsFor } from '@/navigation';
import { IosInstallHint } from '@/notifications/IosInstallHint';
import { NotificationBell } from '@/notifications/NotificationBell';

/**
 * Grundlayout: Skip-Link, orange Markenlinie, weißer Header, Inhalt, am Handy die Tab-Leiste.
 * Ab 768 px trägt der Header Marke, Navigation und rechts Standort (INT-29), Glocke (INT-34) und
 * Konto (INT-14), in dieser Reihenfolge auch für die Tastatur; das Konto ab 1024 px mit Name und
 * Rolle. Darunter zeigt er Zeichen, Seitentitel, die Uhrzeit (ab 360 px), Glocke und Konto, also
 * höchstens zwei Zeichen neben dem Titel; die Navigation übernimmt die Tab-Leiste. „Abmelden“ steht
 * auf der Seite „Konto“, nicht im Header (INT-14, Vorschlag; sonst brach der Titel am Handy mitten
 * im Wort um, und bei 768 px lief der Header aus dem Bild). Der Standort (`LocationControl`) bleibt
 * auch am Handy eingebunden, ohne Schaltfläche: Er fragt nach dem Anmelden, wo man ist; ändern lässt
 * er sich dort auf der Seite „Konto“ und im Buchungsdialog. Die tatsächliche Höhe des Headers steht
 * in `--header-block` (bei großer Schrift ist er am Handy zwei Zeilen hoch): Daran richten sich
 * `scroll-padding-top` und die Toasts, damit Fokus, Sprungziele und Hinweise nie darunter liegen.
 */
export function Layout() {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const header = useRef<HTMLElement>(null);
  useHeightProperty(header, '--header-block');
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

      <header
        ref={header}
        className="sticky top-0 z-30 border-b border-line bg-surface pt-[var(--safe-top)]"
      >
        <BrandLine />
        {/*
         * Container `header` für die Schwellen am Handy: Sie messen die Breite des Headers in rem,
         * damit vergrößerte Schrift mitzählt, auch wenn nur die Schrift der Seite wächst (eine
         * Media Query rechnet mit der Schriftgröße des Browsers, nicht mit der der Seite).
         */}
        <div className="@container/header">
          {/*
           * `header-row`: 56 px, ab 768 px 64 px (--header-height); Sprungziele hält die gemessene
           * Höhe des ganzen Headers frei (--header-block, index.css). Bei Admins (vier Einträge in
           * der Navigation) stehen Marke, Navigation und der Block rechts bis 1279 px 24 px statt
           * 40 px auseinander, von 768 bis 1023 px 20 px, und rechts 12 px statt 16 px: Sonst wurde
           * bei 1024 px „Admin Demo“ gekürzt (INT-29), und bei 768 px stand das Konto 10 px im
           * Seitenrand (INT-14, gemessen). Unter 19,25 rem Breite (bei Standardschrift nie, ab
           * 320 px sind es 20 rem; bei 320 px ab 104 % Schrift) steht der Titel in einer eigenen
           * Zeile unter Marke, Glocke und Konto: Bei 150 % Schrift blieben ihm daneben 82 px, und er
           * brach Buchstabe für Buchstabe um.
           */}
          <div
            className={cn(
              'header-row page-frame flex items-center gap-3',
              'max-md:@max-[19.25rem]/header:flex-wrap',
              wideNavigation ? 'md:gap-5 lg:gap-6 xl:gap-10' : 'md:gap-6 lg:gap-10',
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
             * (PageTitle) trägt denselben Titel für Screenreader; die weichen Trennstriche stehen
             * deshalb nur hier. Er wird nie abgeschnitten: Reicht der Platz nicht (320 px,
             * vergrößerte Schrift), bricht er um, zuerst zwischen den Wörtern (jedes Wort ein
             * eigener Kasten), ein Wort, das allein nicht in die Zeile passt, an einer Silbe mit
             * Strich (`headerTitle.ts`); bei stark vergrößerter Schrift steht er in eigener Zeile
             * (siehe oben).
             */}
            <p
              aria-hidden="true"
              className="schild min-w-0 flex-1 text-[1.625rem] wrap-anywhere hyphens-auto md:hidden @max-[19.25rem]/header:order-last @max-[19.25rem]/header:basis-full @max-[19.25rem]/header:pb-2"
            >
              {headerTitleWords(headerTitleFor(pathname, user?.role)).map((word, index) => (
                <Fragment key={index}>
                  {index > 0 && ' '}
                  <span className="inline-block max-w-full">{word}</span>
                </Fragment>
              ))}
            </p>

            {/* Die Navigation behält die Breite ihrer Einträge; wird es eng, gibt der Name rechts nach */}
            <nav
              aria-label="Hauptnavigation"
              className="hidden shrink-0 grow self-stretch md:block"
            >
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
                // `ml-auto` hält Glocke und Konto rechts, wenn der Titel in eigener Zeile steht
                'ml-auto flex shrink-0 items-center gap-1 lg:min-w-0 lg:shrink',
                wideNavigation ? 'md:gap-3 xl:gap-4' : 'md:gap-4',
              )}
            >
              {/*
               * Am Handy ab 360 px (22,5 rem Breite des Headers): Darunter braucht der Titel den
               * Platz neben Glocke und Konto (INT-14); sonst bräche „Buchungen“ mitten im Wort um,
               * wo der Browser Deutsch nicht trennt. In rem, damit vergrößerte Schrift mitzählt.
               */}
              <Clock className="hidden text-xl max-md:@min-[22.5rem]/header:block" />
              {user && (
                <>
                  {/* Standort (Simulation, INT-29): fragt nach dem Anmelden, ab 768 px auch als
                    Schaltfläche; darunter ändert man ihn auf der Seite „Konto“ */}
                  <LocationControl wideNavigation={wideNavigation} />
                  {/* Benachrichtigungen mit Zahl der ungelesenen, auf jeder Breite (INT-34) */}
                  <NotificationBell />
                  {/*
                   * Name und Rolle führen zum eigenen Konto (INT-14), dort steht auch „Abmelden“.
                   * Ab 1024 px als Text mit dem Zeichen der Person davor, damit der Block als Link
                   * erkennbar ist; ein langer Name wird gekürzt, statt über die Navigation zu laufen,
                   * `title` zeigt ihn ganz. Darunter nur das Zeichen auf 44 × 44 px, mit „Konto“ für
                   * Screenreader; am Handy rückt es wie vorher „Abmelden“ 8 px an den Rand. Der Rahmen
                   * ist durchsichtig und erscheint erst im Kontrastmodus. Auf /konto trägt der Link
                   * den Akzentbalken der Navigation (als Rahmen eines ::before, damit er im
                   * Kontrastmodus bleibt), denn dort ist kein Eintrag der Navigation aktiv.
                   */}
                  <NavLink
                    to="/konto"
                    title={user.name}
                    className={({ isActive }) =>
                      cn(
                        'pressable relative flex min-w-0 items-center justify-center gap-2 rounded-control border border-transparent text-ink no-underline max-lg:size-11 max-lg:shrink-0 max-md:-mr-2 lg:justify-end lg:text-right lg:leading-tight',
                        'hover:bg-surface-2 active:bg-surface-2 lg:px-2 lg:py-1',
                        isActive &&
                          'before:absolute before:inset-x-1 before:bottom-0 before:border-b-[3px] before:border-accent',
                      )
                    }
                  >
                    <UserRound className="size-5 shrink-0 lg:text-ink-2" aria-hidden />
                    <span className="sr-only lg:hidden">Konto</span>
                    <span className="hidden min-w-0 lg:block">
                      <span className="sr-only">Konto: </span>
                      <span className="block truncate text-sm font-semibold text-ink">
                        {user.name}
                      </span>
                      <span className="block truncate text-meta text-ink-2">
                        {roleLabel[user.role]}
                      </span>
                    </span>
                  </NavLink>
                </>
              )}
            </div>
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
