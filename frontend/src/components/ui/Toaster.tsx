import { CircleAlert, CircleCheck, Info, TriangleAlert } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { Toaster as SonnerToaster } from 'sonner';
import { Spinner } from '@/components/ui/Spinner';

/**
 * Nimmt Toasts aus der Tab-Reihenfolge. Sonner gibt jedem Toast `tabIndex={0}` und holt den Fokus
 * beim Verlassen der Liste auf das Element zurück, das ihn vorher hatte. Zusammen lief Tab am Ende
 * der Seite im Kreis: letzte Schaltfläche, Toast, wieder die Schaltfläche (ohne sichtbaren
 * Fokusrahmen), bis der Toast nach 4 s verschwand (Bug INT-70). Erreichbar bleiben die Hinweise
 * mit Alt+T (Sonner fokussiert dann die Liste); vorgelesen werden sie ohnehin über `aria-live`.
 */
function useToastsOutOfTabOrder() {
  const container = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = container.current;
    if (!root) return;
    const update = () => {
      for (const toast of root.querySelectorAll('[data-sonner-toast][tabindex="0"]')) {
        toast.setAttribute('tabindex', '-1');
      }
    };
    update();
    const observer = new MutationObserver(update);
    observer.observe(root, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, []);
  return container;
}

/**
 * Toasts (Sonner). Einmal im Baum einhängen, dann überall `toast('…')` aus `sonner` aufrufen.
 * Oben zentriert unter dem Header, weil unten am Handy die Tab-Leiste sitzt. Farben kommen aus den Tokens; das
 * Thema steht fest auf hell, weil die App dem Betriebssystem nicht in den Dunkelmodus folgt.
 * Toasts stehen nicht in der Tab-Reihenfolge (`useToastsOutOfTabOrder`); Alt+T fokussiert die
 * Liste, ihr Fokusrahmen steht in `index.css`.
 */
export function Toaster() {
  const container = useToastsOutOfTabOrder();
  return (
    // `contents`: der Behälter selbst erzeugt keine Box, Sonner positioniert die Liste fest
    <div ref={container} className="contents">
      <SonnerToaster
        position="top-center"
        theme="light"
        duration={4000}
        // Unter dem Header statt darüber: sonst verdeckte jeder Toast Navigation und Uhr. Mit der
        // gemessenen Höhe (`--header-block`, `Layout`), denn bei großer Schrift hat der Header am
        // Handy zwei Zeilen; mit der gerechneten lag der Toast dann über dem Titel
        offset={{ top: 'calc(var(--header-block) + 8px)' }}
        mobileOffset={{
          top: 'calc(var(--header-block) + 8px)',
          left: 12,
          right: 12,
        }}
        gap={8}
        // Name der Landmarke, die Sonner anlegt (Standard englisch „Notifications alt+T“)
        containerAriaLabel="Hinweise"
        icons={{
          success: <CircleCheck className="size-5 text-free" aria-hidden />,
          error: <CircleAlert className="size-5 text-danger" aria-hidden />,
          warning: <TriangleAlert className="size-5 text-reserved" aria-hidden />,
          info: <Info className="size-5 text-accent" aria-hidden />,
          loading: <Spinner size={18} className="text-ink-2" />,
        }}
        toastOptions={{
          classNames: {
            // Toasts nennen Namen („Raum „…“ angelegt“): lange ohne Leerzeichen brechen um
            toast: 'font-sans! rounded-card! border-line! shadow-float! text-base! wrap-anywhere',
            title: 'font-semibold!',
            description: 'text-ink-2!',
          },
        }}
        style={
          {
            '--normal-bg': 'var(--surface)',
            '--normal-text': 'var(--ink)',
            '--normal-border': 'var(--line)',
            '--border-radius': 'var(--radius-card)',
          } as React.CSSProperties
        }
      />
    </div>
  );
}
