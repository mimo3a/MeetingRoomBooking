import { useRef, useState, type ReactNode } from 'react';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { Sheet } from '@/components/ui/Sheet';

/** Was jedes Sheet der Verwaltung von der Seite bekommt. */
export interface SheetControl {
  open: boolean;
  /** Schließen ohne Änderung (Abbrechen, Escape, Schließen, Klick daneben). */
  onCancel: () => void;
  /** Etwas wurde gespeichert, deaktiviert oder gelöscht: schließen, danach Fokus auf `focusId`. */
  onDone: (focusId: string, options?: { expandBuildingId?: number }) => void;
  onCloseAutoFocus: (event: Event) => void;
}

interface FormSheetProps extends Omit<SheetControl, 'onDone'> {
  title: string;
  description?: string;
  formId: string;
  /** Eine Anfrage läuft: Schließen geht nicht, sonst wäre unklar, ob die Änderung gilt. */
  pending: boolean;
  /** Das Speichern selbst läuft (Spinner auf „Speichern“). */
  saving: boolean;
  /**
   * Die Eingaben weichen vom gespeicherten Stand ab: Schließen ohne Speichern (Abbrechen, Escape,
   * Schließen, Klick daneben, am Handy nach unten wischen) fragt dann vorher nach.
   */
  dirty: boolean;
  className?: string;
  children: ReactNode;
}

/**
 * Rahmen der Formulare für Gebäude, Stockwerk und Raum: ein Sheet mit dem Formular als Inhalt und
 * „Abbrechen“ und „Speichern“ unten (am Handy „Speichern“ oben). „Speichern“ sendet das Formular
 * über `form`, weil die Fußzeile außerhalb des scrollenden Formulars liegt.
 *
 * Wer mit Änderungen schließt, bekommt die Rückfrage „Änderungen verwerfen?“ (`ui/Dialog`); der
 * Fokus steht dort auf „Weiter bearbeiten“, damit Enter oder ein versehentliches Escape nichts
 * verliert. „Weiter bearbeiten“ gibt den Fokus dorthin zurück, wo er vor der Rückfrage war.
 */
export function FormSheet({
  open,
  onCancel,
  onCloseAutoFocus,
  title,
  description,
  formId,
  pending,
  saving,
  dirty,
  className,
  children,
}: FormSheetProps) {
  const [confirming, setConfirming] = useState(false);
  const resumeFocus = useRef<HTMLElement | null>(null);
  const discarding = useRef(false);

  function requestClose() {
    if (pending) return;
    if (!dirty) {
      onCancel();
      return;
    }
    const active = document.activeElement;
    resumeFocus.current = active instanceof HTMLElement ? active : null;
    discarding.current = false;
    setConfirming(true);
  }

  function discard() {
    discarding.current = true;
    setConfirming(false);
    onCancel();
  }

  return (
    <Sheet
      open={open}
      onOpenChange={(next) => {
        if (!next) requestClose();
      }}
      title={title}
      description={description}
      className={className}
      onCloseAutoFocus={onCloseAutoFocus}
      footer={
        <>
          <Button variant="secondary" wrap disabled={pending} onClick={requestClose}>
            Abbrechen
          </Button>
          <Button
            type="submit"
            form={formId}
            wrap
            loading={saving}
            loadingLabel="Wird gespeichert"
            disabled={pending && !saving}
          >
            Speichern
          </Button>
        </>
      }
    >
      {children}
      <Dialog
        open={confirming}
        onOpenChange={(next) => {
          if (!next) setConfirming(false);
        }}
        title="Änderungen verwerfen?"
        description="Deine Eingaben in diesem Formular sind noch nicht gespeichert und gehen verloren."
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          // Verworfen: das Sheet schließt mit und setzt den Fokus selbst
          if (!discarding.current && resumeFocus.current?.isConnected) {
            resumeFocus.current.focus();
          }
        }}
        actions={
          // Zuerst im Dokument: Radix legt den Fokus beim Öffnen auf „Weiter bearbeiten“
          <>
            <Button variant="secondary" wrap onClick={() => setConfirming(false)}>
              Weiter bearbeiten
            </Button>
            <Button variant="danger" wrap onClick={discard}>
              Verwerfen
            </Button>
          </>
        }
      />
    </Sheet>
  );
}
