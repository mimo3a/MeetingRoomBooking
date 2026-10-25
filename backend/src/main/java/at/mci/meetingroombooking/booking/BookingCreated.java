package at.mci.meetingroombooking.booking;

import java.time.Instant;

/**
 * Wird innerhalb der Buchungstransaktion publiziert. Listener, die erst nach dem Commit reagieren sollen
 * (Push, Geräte), verwenden {@code @TransactionalEventListener}.
 */
public record BookingCreated(Long bookingId, Long roomId, Long userId, Instant start, Instant end,
        Instant checkinDeadline) {
}
