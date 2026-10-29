package at.mci.meetingroombooking.devices;

import at.mci.meetingroombooking.booking.BookingAccessChanged;
import at.mci.meetingroombooking.booking.BookingCancelled;
import at.mci.meetingroombooking.booking.BookingCompleted;
import at.mci.meetingroombooking.booking.BookingCreated;
import at.mci.meetingroombooking.booking.BookingReleased;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

/**
 * Zieht das Türsystem nach Buchungsereignissen nach, erst nach dem Commit und auf dem Geräte-Thread (dieselbe
 * Reihenfolge wie die Ereignisse). Nur Buchungen mit Tür-PIN (DIGITAL) lösen einen Aufruf aus.
 */
@Component
class DoorPinListener {

    private final DoorPinService doorPins;
    private final DeviceTaskRunner runner;

    DoorPinListener(DoorPinService doorPins, DeviceTaskRunner runner) {
        this.doorPins = doorPins;
        this.runner = runner;
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    void on(BookingCreated event) {
        runner.submit(() -> doorPins.provision(event.bookingId()));
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    void on(BookingCancelled event) {
        runner.submit(() -> doorPins.revoke(event.bookingId()));
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    void on(BookingReleased event) {
        runner.submit(() -> doorPins.revoke(event.bookingId()));
    }

    /** Auschecken und reguläres Ende (Freigabe-Job). */
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    void on(BookingCompleted event) {
        runner.submit(() -> doorPins.revoke(event.bookingId()));
    }

    /** Zugangsart des Raums geändert (INT-96): alten PIN löschen bzw. neuen übergeben. */
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    void on(BookingAccessChanged event) {
        if (event.pinInvalidated()) {
            runner.submit(() -> doorPins.revokeAfterAccessChange(event.bookingId()));
        }
        if (event.pinAssigned()) {
            runner.submit(() -> doorPins.provision(event.bookingId()));
        }
    }
}
