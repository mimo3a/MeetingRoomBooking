package at.mci.meetingroombooking.booking;

import java.time.Instant;

/**
 * Buchung ist abgeschlossen, der Raum ist ab {@code end} frei. {@code checkedOut}: vorzeitig ausgecheckt, dann ist
 * {@code end} der Zeitpunkt des Auscheckens; sonst reguläres Ende, erkannt vom Freigabe-Job. Wird innerhalb der
 * Transaktion publiziert, siehe {@link BookingCreated}.
 */
public record BookingCompleted(Long bookingId, Long roomId, Long userId, Instant start, Instant end,
        boolean checkedOut) {
}
