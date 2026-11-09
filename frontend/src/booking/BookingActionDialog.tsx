import type { AccessType } from '@/api/rooms';
import { bookingSummary, shownStatus, type BookingTimes } from '@/booking/bookingState';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { Notice } from '@/components/ui/Notice';

/** Was der Dialog über die Buchung wissen muss; eigene und Admin-Buchungen haben das alle. */
export interface ActionBooking extends BookingTimes {
  id: number;
  roomName: string;
  /** Nur bei eigenen Buchungen bekannt: für den Hinweis auf den Schlüssel beim Auschecken. */
  accessType?: AccessType;
  /**
   * Wer gebucht hat, wenn es nicht die angemeldete Person ist (Admin-Liste, fremde Buchung); `null`
   * nach der Anonymisierung.
   */
  owner?: string | null;
}

export type BookingAction = 'cancel' | 'checkout';

export interface BookingRequest {
  action: BookingAction;
  booking: ActionBooking;
}

export interface BookingActionDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Die zuletzt gewählte Buchung; bleibt beim Schließen stehen, damit der Dialog nicht leer ausblendet. */
  request: BookingRequest | null;
  pending: boolean;
  error?: string;
  onConfirm: () => void;
  onCloseAutoFocus: (event: Event) => void;
  now: Date;
}

/** Stornieren ist endgültig (Status CANCELLED); wer es sich anders überlegt, bucht neu. */
const FINAL = 'Das lässt sich nicht rückgängig machen.';

function description({ action, booking }: BookingRequest, now: Date): string {
  const summary = bookingSummary(booking, now);
  if (action === 'checkout') {
    const key =
      booking.accessType === 'KEYBOX' ? ' Leg den Schlüssel danach zurück in die Box.' : '';
    return `${summary}. Deine Buchung endet jetzt, und der Raum ist sofort wieder frei.${key}`;
  }
  // Admin-Liste: fremde Buchung. Anonymisiert (`null`) sind nur Buchungen nach 12 Monaten, die sich
  // ohnehin nicht mehr stornieren lassen. Ist die Person gerade eingecheckt, sitzt sie im Raum: Das
  // muss die Rückfrage sagen, bevor der Raum für andere frei wird
  if (booking.owner) {
    const inRoom =
      shownStatus(booking, now) === 'CHECKED_IN' ? ` ${booking.owner} ist gerade eingecheckt.` : '';
    return `${summary}, gebucht von ${booking.owner}.${inRoom} Der Raum ist danach sofort wieder frei, und ${booking.owner} sieht die Buchung als storniert. ${FINAL}`;
  }
  return `${summary}. Der Raum ist danach sofort wieder für andere frei. ${FINAL}`;
}

// Große Schrift am Handy (INT-46): Die Aktionen brechen um (`wrap`), ihr Innenabstand ist höchstens
// 6,25 % der Fensterbreite wie in `UserStatusDialog` (INT-14). Vorher ragte bei 320 px und 200 %
// „Weiter nutzen“ 40 px und „Auschecken“ 9 px in den rechten Innenabstand und stand schief; ein
// einzelnes Wort bricht nicht um
const ACTION_PADDING = 'px-[min(1.25rem,6.25vw)]!';

/**
 * Rückfrage vor Stornieren und Auschecken: beides lässt sich nicht rückgängig machen, der Raum ist
 * danach frei und kann sofort von jemand anderem gebucht werden. Der Fokus landet auf der harmlosen
 * Aktion („Behalten“ bzw. „Weiter nutzen“), weil sie im Dokument zuerst steht. Läuft die Anfrage,
 * lässt sie sich nicht mehr aufhalten; Fehler, nach denen ein neuer Versuch helfen kann (keine
 * Verbindung, Serverfehler), stehen im Dialog.
 */
export function BookingActionDialog({
  open,
  onOpenChange,
  request,
  pending,
  error,
  onConfirm,
  onCloseAutoFocus,
  now,
}: BookingActionDialogProps) {
  const checkout = request?.action === 'checkout';
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={checkout ? 'Jetzt auschecken?' : 'Buchung stornieren?'}
      description={request ? description(request, now) : undefined}
      onCloseAutoFocus={onCloseAutoFocus}
      actions={
        <>
          <Button
            variant="ghost"
            wrap
            className={ACTION_PADDING}
            disabled={pending}
            onClick={() => onOpenChange(false)}
          >
            {checkout ? 'Weiter nutzen' : 'Behalten'}
          </Button>
          <Button
            variant={checkout ? 'primary' : 'danger'}
            wrap
            className={ACTION_PADDING}
            loading={pending}
            loadingLabel={checkout ? 'Wird ausgecheckt' : 'Buchung wird storniert'}
            onClick={onConfirm}
          >
            {checkout ? 'Auschecken' : 'Stornieren'}
          </Button>
        </>
      }
    >
      {error && (
        <Notice variant="danger" role="alert">
          {error}
        </Notice>
      )}
    </Dialog>
  );
}
