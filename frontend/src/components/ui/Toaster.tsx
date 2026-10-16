import { CircleAlert, CircleCheck, Info, TriangleAlert } from 'lucide-react';
import { Toaster as SonnerToaster } from 'sonner';
import { Spinner } from '@/components/ui/Spinner';

/**
 * Toasts (Sonner). Einmal im Baum einhängen, dann überall `toast('…')` aus `sonner` aufrufen.
 * Oben zentriert, weil unten am Handy die Tab-Leiste sitzt. Farben kommen aus den Tokens; das
 * Thema steht fest auf hell, weil die App dem Betriebssystem nicht in den Dunkelmodus folgt.
 */
export function Toaster() {
  return (
    <SonnerToaster
      position="top-center"
      theme="light"
      duration={4000}
      offset={{ top: 'calc(var(--safe-top) + 12px)' }}
      mobileOffset={{ top: 'calc(var(--safe-top) + 8px)', left: 12, right: 12 }}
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
  );
}
