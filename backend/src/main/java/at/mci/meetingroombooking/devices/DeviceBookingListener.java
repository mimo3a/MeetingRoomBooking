package at.mci.meetingroombooking.devices;

import at.mci.meetingroombooking.booking.BookingCancelled;
import at.mci.meetingroombooking.booking.BookingCompleted;
import at.mci.meetingroombooking.booking.CheckedIn;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

/**
 * Reagiert auf Buchungsereignisse, erst nach dem Commit und ohne die Anfrage aufzuhalten ({@link DeviceService}
 * arbeitet auf dem Geräte-Thread). Eine Buchung, die ohne Ereignis endet (Ablauf von {@code end_ts}, Freigabe ohne
 * Check-in), erfasst der Abgleich-Job ({@link DeviceReconcileJob}).
 */
@Component
class DeviceBookingListener {

    private final DeviceService devices;

    DeviceBookingListener(DeviceService devices) {
        this.devices = devices;
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    void on(CheckedIn event) {
        devices.onCheckIn(event.roomId());
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    void on(BookingCompleted event) {
        devices.onBookingChanged(event.roomId());
    }

    /** Auch das Storno einer künftigen Reservierung: der Abgleich prüft, ob der Raum noch in Benutzung ist. */
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    void on(BookingCancelled event) {
        devices.onBookingChanged(event.roomId());
    }
}
