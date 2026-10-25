package at.mci.meetingroombooking.booking;

import java.time.Instant;

/**
 * Die buchende Person hat eingecheckt, der Raum ist belegt bis {@code end}. Wird innerhalb der Transaktion
 * publiziert, siehe {@link BookingCreated}; Geräte (Tür, Licht, Lüftung) reagieren darauf.
 */
public record CheckedIn(Long bookingId, Long roomId, Long userId, Instant start, Instant end, Instant checkedInAt,
        CheckinSource source) {
}
