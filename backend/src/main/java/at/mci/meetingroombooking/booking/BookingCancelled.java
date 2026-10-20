package at.mci.meetingroombooking.booking;

import java.time.Instant;

/**
 * Buchung wurde storniert, der Raum ist wieder frei. {@code cancelledBy} ist die buchende Person selbst oder
 * ein Admin (dann ungleich {@code userId}). Wird innerhalb der Transaktion publiziert, siehe {@link BookingCreated}.
 */
public record BookingCancelled(Long bookingId, Long roomId, Long userId, Instant start, Instant end,
        Long cancelledBy) {
}
