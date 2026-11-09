import { useId, useRef, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { usePushController, usePushStatus } from '@/notifications/push';
import type { PushStatus } from '@/notifications/pushController';

/**
 * Die Erklärung vor der Abfrage des Browsers (Linear INT-34: „Wir erinnern dich an den Check-in“).
 * Erst nach dem Lesen fragt ein Klick den Browser, nie beim Laden der Seite.
 */
export const PUSH_EXPLANATION =
  'Wir erinnern dich an den Check-in: kurz vor Beginn deiner Buchung und bevor die Frist abläuft, auch wenn die App geschlossen ist.';

/** Satz je Zustand; `null`: nichts zeigen (Server ohne Push, Prüfung läuft, abgemeldet). */
function statusText(status: PushStatus): string | null {
  switch (status) {
    case 'prompt':
    case 'enabling':
      return PUSH_EXPLANATION;
    case 'failed':
      return 'Das hat gerade nicht geklappt. Prüfe deine Verbindung und versuch es noch einmal.';
    case 'on':
    case 'disabling':
      // Schließen der App beendet zwar die Sitzung, die Erinnerungen bleiben aber (pushController)
      return 'Erinnerungen sind auf diesem Gerät an. Du bekommst sie auch bei geschlossener App, bis du dich hier abmeldest.';
    case 'denied':
      return 'Dein Browser blockiert Mitteilungen dieser Seite. Erlaube sie in den Einstellungen der Website, dann kannst du die Erinnerungen hier aktivieren.';
    case 'ios-install':
      return 'Auf dem iPhone und iPad kommen Erinnerungen nur in der installierten App. Tippe in Safari auf „Teilen“ und dann auf „Zum Home-Bildschirm“. Öffne die App von dort und aktiviere die Erinnerungen hier.';
    case 'unsupported':
      return 'Dieser Browser kann keine Erinnerungen anzeigen. Neue Hinweise zu deinen Buchungen stehen trotzdem hier.';
    default:
      return null;
  }
}

/**
 * Abschnitt „Erinnerungen“ oben in der Glocke: Erklärung und „Erinnerungen aktivieren“, danach
 * „Ausschalten“; sonst ein Satz, warum es hier nicht geht (blockiert, iPhone ohne Installation,
 * Browser ohne Push). Die Schaltfläche ist in allen Zuständen dasselbe Element, damit der Fokus beim
 * Wechsel stehen bleibt; verschwindet sie (blockiert), geht er auf die Überschrift.
 */
export function PushSettings() {
  const controller = usePushController();
  const status = usePushStatus();
  const headingId = useId();
  const heading = useRef<HTMLHeadingElement>(null);
  const text = statusText(status);
  if (text === null) return null;

  const switchedOn = status === 'on' || status === 'disabling';
  const hasButton = switchedOn || ['prompt', 'enabling', 'failed'].includes(status);
  const run = async () => {
    const next = await (switchedOn ? controller.disable() : controller.enable());
    if (!['prompt', 'failed', 'on'].includes(next)) heading.current?.focus();
  };

  return (
    <section aria-labelledby={headingId} className="flex flex-col items-start gap-3 pt-1 pb-5">
      <h3 id={headingId} ref={heading} tabIndex={-1} className="schild text-xl">
        Erinnerungen
      </h3>
      {/* Höflich, damit „an“ oder „blockiert“ nach dem Klick vorgelesen wird */}
      <p role="status" className="max-w-prose">
        {text}
      </p>
      {hasButton && (
        <Button
          variant="secondary"
          wrap
          loading={status === 'enabling' || status === 'disabling'}
          loadingLabel={
            switchedOn ? 'Erinnerungen werden ausgeschaltet' : 'Erinnerungen werden aktiviert'
          }
          onClick={() => void run()}
        >
          {switchedOn ? 'Erinnerungen ausschalten' : 'Erinnerungen aktivieren'}
        </Button>
      )}
      {(status === 'prompt' || status === 'failed') && (
        <p className="text-meta text-ink-2">
          Danach fragt dein Browser, ob er Mitteilungen zeigen darf.
        </p>
      )}
    </section>
  );
}

/**
 * Angebot nach dem Buchen (Bestätigung im Buchungsdialog): der Moment, in dem die Erinnerung zählt.
 * Nur, solange man Erinnerungen einschalten kann; ist es hier geschehen, bleibt die Bestätigung
 * stehen. Wer sie schon an hat oder blockiert, sieht nichts.
 */
export function PushOffer() {
  const controller = usePushController();
  const status = usePushStatus();
  const headingId = useId();
  const heading = useRef<HTMLHeadingElement>(null);
  // Hier gefragt: Die Antwort bleibt stehen, auch wenn es danach nichts mehr anzubieten gibt
  const [asked, setAsked] = useState(false);

  const offer = status === 'prompt' || status === 'enabling' || status === 'failed';
  const answered = asked && (status === 'on' || status === 'denied');
  if (!offer && !answered) return null;

  const text =
    status === 'on'
      ? 'Erinnerungen sind auf diesem Gerät an.'
      : status === 'denied'
        ? 'Dein Browser blockiert Mitteilungen dieser Seite. Du kannst sie in seinen Einstellungen erlauben.'
        : status === 'failed'
          ? 'Das hat gerade nicht geklappt. Prüfe deine Verbindung und versuch es noch einmal.'
          : PUSH_EXPLANATION;

  return (
    <section aria-labelledby={headingId} className="flex flex-col items-start gap-2">
      <h3 id={headingId} ref={heading} tabIndex={-1} className="schild text-xl">
        Erinnerung
      </h3>
      <p role="status">{text}</p>
      {offer && (
        <Button
          variant="secondary"
          wrap
          className="mt-1"
          loading={status === 'enabling'}
          loadingLabel="Erinnerungen werden aktiviert"
          onClick={async () => {
            setAsked(true);
            const next = await controller.enable();
            // Die Schaltfläche ist weg: Fokus auf die Überschrift, nicht auf die Seite
            if (next === 'on' || next === 'denied') heading.current?.focus();
          }}
        >
          Erinnerungen aktivieren
        </Button>
      )}
    </section>
  );
}
