import { CalendarPlus } from 'lucide-react';
import { useState } from 'react';
import { fetchBookingIcs } from '@/api/calendar';
import { ApiError } from '@/api/client';
import { icsFilename, saveCalendarFile } from '@/booking/calendarExport';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/cn';
import { loadErrorText } from '@/lib/loadError';

type Result = { kind: 'loading' | 'handed' | 'failed'; text: string } | null;

/** Nach dem Laden: der Browser hat die Datei, ob er sie speichert, sieht die App nicht. */
const HANDED_TEXT =
  'Kalenderdatei geladen. Öffne sie aus deinen Downloads, um den Termin in deinen Kalender zu übernehmen.';
/** Während des Ladens, auch für Screenreader: der Name der Schaltfläche bleibt dabei gleich. */
const LOADING_TEXT = 'Kalenderdatei wird geladen …';

/** Warum die Datei fehlt, in einem Satz mit dem nächsten Schritt. */
function failureText(error: unknown): string {
  if (error instanceof ApiError && error.status === 404) {
    return 'Diese Buchung gibt es nicht mehr. Lade die Seite neu.';
  }
  return `Die Kalenderdatei konnte nicht geladen werden. ${loadErrorText(error)}`;
}

/**
 * „Zum Kalender hinzufügen“ (INT-41): lädt die Buchung als `.ics` mit Token aus der API und gibt
 * sie dem Browser zum Speichern; Outlook und Apple Kalender öffnen die Datei direkt. Darunter steht
 * in einer höflichen Live-Region, was gerade passiert („wird geladen …“, dann „geladen“ oder warum
 * nicht), auch für Screenreader im offenen Buchungsdialog, der den Rest der Seite (und Toasts)
 * ausblendet. Die Region steht von Anfang an da, damit die Änderung angesagt wird. Ob der Browser
 * die Datei wirklich speichert (Download blockiert, „Speichern unter“ abgebrochen), kann die Seite
 * nicht wissen; der Text behauptet es deshalb nicht.
 *
 * `label` ist der Name für Screenreader mit der Buchung („Zum Kalender hinzufügen: I-0.15
 * Projektraum am Mo., 9. Nov. von 10:00 bis 11:00“): In der Liste stehen mehrere Buchungen, alle
 * mit derselben Schaltfläche. Er beginnt mit dem sichtbaren Text (Sprachsteuerung). Weil er beim
 * Laden gleich bleibt (der Spinner in der Schaltfläche zählt dann nicht), sagt die Live-Region
 * „Kalenderdatei wird geladen …“. Die Beschriftung darf umbrechen (`wrap`), etwa bei 150 % Schrift
 * am Handy.
 */
export function AddToCalendarButton({
  booking,
  label,
  className,
}: {
  booking: { id: number; roomName: string; start: string };
  label?: string;
  className?: string;
}) {
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<Result>(null);

  async function download() {
    setPending(true);
    setResult({ kind: 'loading', text: LOADING_TEXT });
    try {
      const text = await fetchBookingIcs(booking.id);
      saveCalendarFile(text, icsFilename(booking));
      setResult({ kind: 'handed', text: HANDED_TEXT });
    } catch (error) {
      setResult({ kind: 'failed', text: failureText(error) });
    } finally {
      setPending(false);
    }
  }

  return (
    <div className={cn('flex flex-col items-start', className)}>
      <Button
        variant="secondary"
        size="sm"
        wrap
        leadingIcon={<CalendarPlus className="size-4" aria-hidden="true" />}
        loading={pending}
        loadingLabel="Kalenderdatei wird geladen"
        aria-label={label}
        onClick={download}
      >
        Zum Kalender hinzufügen
      </Button>
      <p
        role="status"
        className={cn(
          // Leer ohne Höhe, aber im Dokument: sonst sagt der Screenreader die erste Meldung nicht an
          'max-w-prose text-meta [&:not(:empty)]:mt-1.5',
          result?.kind === 'failed' ? 'text-danger' : 'text-ink-2',
        )}
      >
        {result?.text}
      </p>
    </div>
  );
}
