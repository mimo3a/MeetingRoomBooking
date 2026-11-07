import { Share, X } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { usePushStatus } from '@/notifications/push';

/** Weggeklickt gilt pro Gerät und Browser (localStorage), nicht nur für den Tab. */
const DISMISSED_KEY = 'mrb.iosInstallHint';

function readDismissed(): boolean {
  try {
    return window.localStorage.getItem(DISMISSED_KEY) === 'dismissed';
  } catch {
    return false;
  }
}

/**
 * Hinweis oben auf jeder Seite, nur auf iPhone und iPad in Safari ohne installierte App
 * (`push.ts`, Zustand `ios-install`) und nur, wenn der Server Push verschickt: Apple liefert Push
 * nur an eine App auf dem Home-Bildschirm (ab iOS 16.4). Lässt sich schließen und bleibt dann auf
 * diesem Gerät weg; in der Glocke steht dieselbe Anleitung weiterhin.
 */
export function IosInstallHint() {
  const status = usePushStatus();
  const [dismissed, setDismissed] = useState(readDismissed);
  if (status !== 'ios-install' || dismissed) return null;

  const dismiss = () => {
    try {
      window.localStorage.setItem(DISMISSED_KEY, 'dismissed');
    } catch {
      // ohne Speicher: weg bis zum nächsten Laden
    }
    setDismissed(true);
    // Die Schaltfläche verschwindet; der Fokus geht an den Anfang des Inhalts statt auf die Seite
    document.getElementById('main')?.focus({ preventScroll: true });
  };

  return (
    // Kein Abschnitt mit Namen: das wäre eine Landmarke, die zur Seite gehört (docs/design/README.md)
    <div className="mb-4 flex items-start gap-3 rounded-card bg-surface-2 p-3.5 md:mt-6">
      <Share className="mt-0.5 size-5 shrink-0 text-ink-2" aria-hidden />
      <div className="min-w-0 flex-1">
        <p className="font-semibold text-ink">
          Zum Home-Bildschirm hinzufügen, um Erinnerungen zu erhalten
        </p>
        <p className="mt-1 text-sm text-ink-2">
          Auf dem iPhone und iPad kommen Erinnerungen an den Check-in nur in der installierten App.
          Tippe in Safari auf „Teilen“ und dann auf „Zum Home-Bildschirm“.
        </p>
      </div>
      <Button
        variant="ghost"
        size="sm"
        iconOnly
        aria-label="Hinweis schließen"
        onClick={dismiss}
        className="-mt-1 -mr-1.5"
      >
        <X className="size-5" aria-hidden />
      </Button>
    </div>
  );
}
