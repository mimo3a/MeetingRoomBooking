package at.mci.meetingroombooking.roomstate;

import at.mci.meetingroombooking.booking.BookingCancelled;
import at.mci.meetingroombooking.booking.BookingCompleted;
import at.mci.meetingroombooking.booking.BookingReleased;
import at.mci.meetingroombooking.booking.CheckedIn;
import java.time.Clock;
import java.time.Instant;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

/**
 * Schreibt Status-Events, sobald eine Buchungsänderung committet ist, mit dem fachlichen Zeitpunkt des Wechsels
 * (Check-in, Auschecken bzw. Ende, Frist). Ein Fehler hier wird nur geloggt: Die Buchung ist schon gespeichert, und
 * der Abgleich des Freigabe-Jobs ({@link RoomStateService#syncAll}) trägt den Wechsel nach.
 */
@Component
class RoomStateListener {

    private static final Logger log = LoggerFactory.getLogger(RoomStateListener.class);

    private final RoomStateService roomStates;
    private final Clock clock;

    RoomStateListener(RoomStateService roomStates, Clock clock) {
        this.roomStates = roomStates;
        this.clock = clock;
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    void on(CheckedIn event) {
        record(event.roomId(), event.checkedInAt(), RoomStateCause.CHECKED_IN);
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    void on(BookingCompleted event) {
        record(event.roomId(), event.end(),
                event.checkedOut() ? RoomStateCause.CHECKED_OUT : RoomStateCause.BOOKING_ENDED);
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    void on(BookingReleased event) {
        record(event.roomId(), event.checkinDeadline(), RoomStateCause.RELEASED);
    }

    /** Storno einer künftigen Buchung ändert den Status nicht; dann entsteht kein Event. */
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    void on(BookingCancelled event) {
        record(event.roomId(), clock.instant(), RoomStateCause.CANCELLED);
    }

    private void record(Long roomId, Instant at, RoomStateCause cause) {
        try {
            roomStates.record(roomId, at, cause);
        } catch (RuntimeException e) {
            log.error("Status-Event ({}) für Raum {} nicht geschrieben; der Freigabe-Job holt es nach", cause, roomId,
                    e);
        }
    }
}
