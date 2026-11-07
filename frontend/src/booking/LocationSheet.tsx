import { useQuery } from '@tanstack/react-query';
import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { buildingsQuery } from '@/api/rooms';
import {
  buildingConsequence,
  effectiveNetworkChoice,
  readNetworkChoice,
  remoteConsequence,
  saveNetworkChoice,
  useNetworkChoice,
  type NetworkChoice,
} from '@/booking/network';
import { Button } from '@/components/ui/Button';
import { Notice } from '@/components/ui/Notice';
import { Radio } from '@/components/ui/Radio';
import { Sheet } from '@/components/ui/Sheet';
import { SimulationBadge } from '@/components/ui/SimulationBadge';
import { Skeleton } from '@/components/ui/Skeleton';
import { loadErrorText } from '@/lib/loadError';

/**
 * Standort-Dialog „Wo bist du gerade?“ (INT-29, Netzwerk-Regel als Simulation): „Nicht im
 * MCI-Netz“ oder „Im MCI-Netz von …“ für jedes aktive Gebäude aus `GET /buildings`, je mit der Folge
 * für den Mindestvorlauf. Als Simulation gekennzeichnet (Schild neben dem Titel, Satz in der
 * Beschreibung): Im Betrieb erkennt das MCI-Intranet den Standort. Die Beschreibung sagt auch, wo man
 * ihn später ändert („Konto“, Buchungsdialog): Am Handy hat der Header dafür keine Schaltfläche
 * (INT-14), nach der Frage beim Start gäbe es dort sonst kein „hier“ mehr.
 *
 * Ein `Sheet` (Aufgabe mit Formular, wie der Buchungsdialog): Fokusfalle, Escape, Fokus zurück auf
 * den Auslöser. Vorgewählt ist die gespeicherte Wahl, ohne Wahl „Nicht im MCI-Netz“ (die App nimmt
 * nie an, dass jemand vor Ort ist, Entscheidung 21.10.2026). „Übernehmen“ speichert für den Tab
 * (`booking/network.ts`); Schließen, Escape oder „Abbrechen“ ohne gespeicherte Wahl speichert „nicht
 * im MCI-Netz“, damit der Tab nicht erneut fragt, und lässt eine gespeicherte Wahl, wie sie ist.
 * Wohin der Fokus nach dem Schließen geht, legt mit `onCloseAutoFocus` die aufrufende Stelle fest,
 * wenn der Auslöser nicht zu sehen ist (Standort im Header am Handy, INT-14).
 */
export function LocationSheet({
  open,
  onClose,
  onChosen,
  onClosed,
  onCloseAutoFocus,
  nested = false,
}: {
  open: boolean;
  /** Der Dialog geht zu (nach „Übernehmen“ oder ohne Wahl). */
  onClose: () => void;
  /** Nach „Übernehmen“ mit der neuen Wahl, vor `onClose`. */
  onChosen?: (choice: NetworkChoice) => void;
  /**
   * Der Dialog ist ganz zu und der Fokus zurück. Erst dann sind Live-Regionen der Seite wieder
   * hörbar (solange er offen ist, blendet Radix den Rest für Screenreader aus): Ansagen hierhin.
   */
  onClosed?: () => void;
  /**
   * Eigenes Fokusziel nach dem Schließen (wie bei `Sheet`): `event.preventDefault()` und selbst
   * fokussieren. Ohne Handler geht der Fokus an das Element zurück, das ihn beim Öffnen hatte.
   */
  onCloseAutoFocus?: (event: Event) => void;
  /** Über dem Buchungsdialog geöffnet (`Sheet` eine Ebene höher). */
  nested?: boolean;
}) {
  const formId = useId();
  const name = useId();
  const [stored, setChoice] = useNetworkChoice();
  // Erst wenn der Dialog offen ist (meist schon im Cache, Raumliste und Raumseite laden dieselben)
  const buildings = useQuery({ ...buildingsQuery, enabled: open });
  // Ein gespeichertes Gebäude, das es nicht mehr gibt, zählt wie keine Wahl
  const current = effectiveNetworkChoice(stored, buildings.data) ?? 'none';
  // Auswahl, solange der Dialog offen ist; jedes Öffnen beginnt bei der gespeicherten Wahl
  // (abgeleiteter Zustand aus den Props, ohne Effekt)
  const [draft, setDraft] = useState<NetworkChoice | null>(null);
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setDraft(null);
  }
  const selected = draft ?? current;
  const sorted = [...(buildings.data ?? [])].sort((a, b) => a.name.localeCompare(b.name, 'de'));
  // „Erneut laden“ verschwindet, sobald die Gebäude da sind; der Fokus stünde dann auf dem Dialog
  // selbst, und die neuen Wahlen hörte niemand. Deshalb danach auf die gewählte Wahl
  const checkedRef = useRef<HTMLInputElement>(null);
  const focusAfterReload = useRef(false);
  useEffect(() => {
    if (!focusAfterReload.current || !buildings.data) return;
    focusAfterReload.current = false;
    checkedRef.current?.focus();
  }, [buildings.data]);

  function close() {
    // Ohne Wahl gilt „nicht im MCI-Netz“; gespeichert, damit dieser Tab nicht erneut fragt
    if (readNetworkChoice() === null) saveNetworkChoice('none');
    onClose();
  }

  function apply(event: FormEvent) {
    event.preventDefault();
    // Liegt der Dialog über einem anderen Formular (Buchungsdialog), soll dessen Absenden nicht
    // mitlaufen: React reicht das Ereignis sonst durch das Portal weiter
    event.stopPropagation();
    setChoice(selected);
    onChosen?.(selected);
    onClose();
  }

  return (
    <Sheet
      open={open}
      onOpenChange={(next) => {
        if (!next) close();
      }}
      title="Standort"
      badge={<SimulationBadge />}
      nested={nested}
      description="Im Betrieb erkennt das MCI-Intranet den Standort selbst. In dieser Simulation wählst du ihn hier; er gilt in diesem Tab, bis du dich abmeldest. Ändern kannst du ihn später auf der Seite „Konto“ und beim Buchen."
      className="md:max-w-lg!"
      onCloseAutoFocus={(event) => {
        onCloseAutoFocus?.(event);
        onClosed?.();
      }}
      footer={
        <>
          <Button variant="secondary" onClick={close}>
            Abbrechen
          </Button>
          <Button type="submit" form={formId}>
            Übernehmen
          </Button>
        </>
      }
    >
      <form id={formId} onSubmit={apply} className="flex flex-col gap-3 pb-2">
        <fieldset className="flex min-w-0 flex-col">
          {/* Eine Frage, deshalb in der Lesestimme (Titel von Sheets sind Namen, docs/design) */}
          <legend className="mb-1 text-lg font-semibold text-ink">Wo bist du gerade?</legend>
          <Radio
            ref={selected === 'none' ? checkedRef : undefined}
            name={name}
            value="none"
            checked={selected === 'none'}
            onChange={() => setDraft('none')}
            label="Nicht im MCI-Netz"
            hint={remoteConsequence()}
          />
          {sorted.map((building) => (
            <Radio
              key={building.id}
              ref={selected === building.id ? checkedRef : undefined}
              name={name}
              value={String(building.id)}
              checked={selected === building.id}
              onChange={() => setDraft(building.id)}
              label={
                <>
                  Im MCI-Netz von <bdi>{building.name}</bdi>
                </>
              }
              hint={buildingConsequence(building.name)}
            />
          ))}
          {buildings.isPending && (
            <div className="flex flex-col gap-3 py-2.5">
              <span className="sr-only">Gebäude werden geladen</span>
              <Skeleton aria-hidden="true" className="h-11 w-3/4" />
              <Skeleton aria-hidden="true" className="h-11 w-2/3" />
            </div>
          )}
        </fieldset>
        {buildings.isError && !buildings.data && (
          <div className="flex flex-col items-start gap-2">
            <Notice>
              Die Gebäude lassen sich gerade nicht laden. {loadErrorText(buildings.error)}
            </Notice>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                focusAfterReload.current = true;
                void buildings.refetch();
              }}
            >
              Erneut laden
            </Button>
          </div>
        )}
      </form>
    </Sheet>
  );
}
