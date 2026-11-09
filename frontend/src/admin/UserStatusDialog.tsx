import { useQuery } from '@tanstack/react-query';
import { bookingKeys, fetchAdminBookings } from '@/api/bookings';
import type { AdminUser } from '@/api/users';
import { upcomingBookingsFilter } from '@/admin/users';
import { isActive } from '@/booking/bookingState';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { Notice } from '@/components/ui/Notice';

interface UserStatusDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Das gewählte Konto; bleibt beim Schließen stehen, damit der Dialog nicht leer ausblendet. */
  user: AdminUser | null;
  /** Wann der Dialog aufging: ab da zählen laufende und kommende Buchungen. */
  openedAt: Date;
  pending: boolean;
  error?: string;
  onConfirm: (cancelledBookings: number | undefined) => void;
  onCloseAutoFocus: (event: Event) => void;
}

/** Innenabstand der Aktionen, der am Handy nicht mit der Schrift wächst (siehe `actions`). */
const ACTION_PADDING = 'px-[min(1.25rem,6.25vw)]!';

function bookingWord(count: number): string {
  return count === 1
    ? '1 laufende oder kommende Buchung'
    : `${count} laufende oder kommende Buchungen`;
}

/**
 * Rückfrage vor dem Deaktivieren oder Aktivieren eines Kontos (INT-14), mit dem, was es heißt.
 * Deaktivieren: Anmelden geht nicht mehr, eine laufende Anmeldung endet sofort, laufende und
 * kommende Buchungen werden storniert (wie viele, zählt der Dialog aus „Alle Buchungen“ der
 * Person; fehlt die Zahl, steht der Satz ohne sie da). Aktivieren: Anmelden geht wieder mit dem
 * bisherigen Passwort, stornierte Buchungen kommen nicht zurück. Der Fokus landet auf der
 * harmlosen Aktion, weil sie im Dokument zuerst steht.
 */
export function UserStatusDialog({
  open,
  onOpenChange,
  user,
  openedAt,
  pending,
  error,
  onConfirm,
  onCloseAutoFocus,
}: UserStatusDialogProps) {
  const deactivating = user?.active ?? true;
  const filter = upcomingBookingsFilter(user?.id ?? 0, openedAt);
  const bookings = useQuery({
    queryKey: bookingKeys.admin(filter),
    queryFn: () => fetchAdminBookings(filter),
    enabled: open && user !== null && deactivating,
  });
  const count = bookings.data
    ? bookings.data.content.filter((booking) => isActive(booking, openedAt)).length
    : undefined;
  const more = bookings.data ? bookings.data.totalPages > 1 : false;
  const name = user?.name ?? 'diese Person';

  const bookingText =
    count === undefined
      ? `Laufende und kommende Buchungen von ${name} werden storniert, ihre PINs gelten nicht mehr.`
      : count === 0
        ? `${name} hat keine laufenden oder kommenden Buchungen.`
        : `${more ? 'Mindestens ' : ''}${bookingWord(count)} von ${name} ${count === 1 && !more ? 'wird' : 'werden'} storniert, die PINs dazu gelten nicht mehr.`;

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={deactivating ? `Konto von ${name} deaktivieren?` : `Konto von ${name} aktivieren?`}
      description={
        deactivating
          ? `${name} kann sich danach nicht mehr anmelden, eine laufende Anmeldung endet sofort.`
          : `${name} kann sich danach wieder mit dem bisherigen Passwort anmelden.`
      }
      onCloseAutoFocus={onCloseAutoFocus}
      // Innenabstand der Schaltflächen höchstens 6,25 % der Fensterbreite (wie die Ränder): Bei
      // 320 px und 200 % Schrift lief „Deaktivieren“ (187 px) sonst 21 px in den rechten
      // Innenabstand und stand schief; ein einzelnes Wort bricht nicht um
      actions={
        deactivating ? (
          <>
            {/* Läuft das Deaktivieren, lässt es sich nicht mehr aufhalten */}
            <Button
              variant="secondary"
              wrap
              className={ACTION_PADDING}
              disabled={pending}
              onClick={() => onOpenChange(false)}
            >
              Aktiv lassen
            </Button>
            <Button
              variant="danger"
              wrap
              className={ACTION_PADDING}
              loading={pending}
              loadingLabel="Konto wird deaktiviert"
              onClick={() => onConfirm(count)}
            >
              Deaktivieren
            </Button>
          </>
        ) : (
          <>
            {/* Wie „Aktiv lassen“: die harmlose Aktion sagt, was bleibt */}
            <Button
              variant="secondary"
              wrap
              className={ACTION_PADDING}
              disabled={pending}
              onClick={() => onOpenChange(false)}
            >
              Deaktiviert lassen
            </Button>
            <Button
              wrap
              className={ACTION_PADDING}
              loading={pending}
              loadingLabel="Konto wird aktiviert"
              onClick={() => onConfirm(0)}
            >
              Aktivieren
            </Button>
          </>
        )
      }
    >
      <div className="flex flex-col gap-3 text-base text-ink">
        {deactivating ? (
          <>
            {/* Höflich: die Zahl kommt nach, während der Dialog schon offen ist */}
            <p aria-live="polite">{bookingText}</p>
            <p className="text-ink-2">
              Vergangene Buchungen bleiben für die Statistik erhalten. Du kannst das Konto später
              wieder aktivieren; stornierte Buchungen bleiben storniert.
            </p>
          </>
        ) : (
          <p className="text-ink-2">
            Buchungen, die beim Deaktivieren storniert wurden, kommen nicht zurück.
          </p>
        )}
        {error && (
          <Notice variant="danger" role="alert">
            {error}
          </Notice>
        )}
      </div>
    </Dialog>
  );
}
