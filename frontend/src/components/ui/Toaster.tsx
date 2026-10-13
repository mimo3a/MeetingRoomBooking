import { CircleAlert, CircleCheck, Info, TriangleAlert } from 'lucide-react';
import { Toaster as SonnerToaster } from 'sonner';
import { Spinner } from '@/components/ui/Spinner';

/**
 * Toasts (Sonner). Einmal im Baum einhängen, dann überall `toast('…')` aus `sonner` aufrufen.
 * Oben zentriert, weil unten am Handy die Tab-Leiste sitzt. Farben kommen aus den Tokens.
 */
export function Toaster() {
  return (
    <SonnerToaster
      position="top-center"
      theme="system"
      duration={4000}
      offset={{ top: 'calc(var(--safe-top) + 12px)' }}
      mobileOffset={{ top: 'calc(var(--safe-top) + 8px)', left: 12, right: 12 }}
      gap={8}
      icons={{
        success: <CircleCheck className="size-5 text-free-solid" aria-hidden />,
        error: <CircleAlert className="size-5 text-danger" aria-hidden />,
        warning: <TriangleAlert className="size-5 text-reserved-solid" aria-hidden />,
        info: <Info className="size-5 text-accent" aria-hidden />,
        loading: <Spinner size={18} className="text-ink-2" />,
      }}
      toastOptions={{
        classNames: {
          toast: 'font-sans! rounded-card! border-line! shadow-float! text-base!',
          title: 'font-medium!',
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
