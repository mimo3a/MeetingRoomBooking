package at.mci.meetingroombooking.booking;

import java.time.Instant;

/**
 * Buchung ist abgeschlossen, der Raum ist ab {@code end} frei. Beim vorzeitigen Auschecken ist {@code end} der
 * Zeitpunkt des Auscheckens. Wird innerhalb der Transaktion publiziert, siehe {@link BookingCreated}.
 */
public record BookingCompleted(Long bookingId, Long roomId, Long userId, Instant start, Instant end) {
}
