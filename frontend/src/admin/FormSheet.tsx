import type { ReactNode } from 'react';
import { Button } from '@/components/ui/Button';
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
  className?: string;
  children: ReactNode;
}

/**
 * Rahmen der Formulare für Gebäude, Stockwerk und Raum: ein Sheet mit dem Formular als Inhalt und
 * „Abbrechen“ und „Speichern“ unten (am Handy „Speichern“ oben). „Speichern“ sendet das Formular
 * über `form`, weil die Fußzeile außerhalb des scrollenden Formulars liegt.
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
  className,
  children,
}: FormSheetProps) {
  return (
    <Sheet
      open={open}
      onOpenChange={(next) => {
        if (!next && !pending) onCancel();
      }}
      title={title}
      description={description}
      className={className}
      onCloseAutoFocus={onCloseAutoFocus}
      footer={
        <>
          <Button variant="secondary" disabled={pending} onClick={onCancel}>
            Abbrechen
          </Button>
          <Button
            type="submit"
            form={formId}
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
    </Sheet>
  );
}
