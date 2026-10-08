import * as Dialog from '@radix-ui/react-dialog';
import { useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';

const navItems = [
  { to: '/', label: 'Räume' },
  { to: '/buchungen', label: 'Meine Buchungen' },
];

function NavItems({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <ul className="flex flex-col gap-1 md:flex-row md:gap-2">
      {navItems.map((item) => (
        <li key={item.to}>
          <NavLink
            to={item.to}
            end
            onClick={onNavigate}
            className={({ isActive }) =>
              `block rounded-md px-3 py-2 text-base font-medium ${
                isActive ? 'bg-white/15 underline underline-offset-4' : 'hover:bg-white/10'
              }`
            }
          >
            {item.label}
          </NavLink>
        </li>
      ))}
    </ul>
  );
}

/** Grundlayout: Skip-Link, Header mit Navigation (mobil als Dialog), Seiteninhalt. */
export function Layout() {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded focus:bg-white focus:px-4 focus:py-2 focus:text-brand"
      >
        Zum Inhalt springen
      </a>

      <header className="bg-brand text-brand-contrast">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3">
          <NavLink to="/" className="text-lg font-semibold">
            MCI Raumbuchung
          </NavLink>

          <nav aria-label="Hauptnavigation" className="hidden md:block">
            <NavItems />
          </nav>

          <Dialog.Root open={menuOpen} onOpenChange={setMenuOpen}>
            <Dialog.Trigger className="rounded-md px-3 py-2 text-base font-medium hover:bg-white/10 md:hidden">
              Menü
            </Dialog.Trigger>
            <Dialog.Portal>
              <Dialog.Overlay className="fixed inset-0 bg-black/50" />
              <Dialog.Content className="fixed inset-y-0 right-0 w-72 max-w-full bg-brand p-4 text-brand-contrast">
                <div className="mb-4 flex items-center justify-between">
                  <Dialog.Title className="text-lg font-semibold">Menü</Dialog.Title>
                  <Dialog.Close className="rounded-md px-3 py-2 hover:bg-white/10">
                    Schließen
                  </Dialog.Close>
                </div>
                <Dialog.Description className="sr-only">
                  Navigation der Anwendung
                </Dialog.Description>
                <nav aria-label="Hauptnavigation mobil">
                  <NavItems onNavigate={() => setMenuOpen(false)} />
                </nav>
              </Dialog.Content>
            </Dialog.Portal>
          </Dialog.Root>
        </div>
      </header>

      <main id="main" tabIndex={-1} className="mx-auto w-full max-w-5xl flex-1 px-4 py-6">
        <Outlet />
      </main>
    </div>
  );
}
