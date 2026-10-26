package at.mci.meetingroombooking.booking;

import java.time.Instant;

/**
 * Die Check-in-Frist ist ohne Check-in abgelaufen (No-Show), die Buchung ist RELEASED und der Raum frei ab
 * {@code checkinDeadline}. Ausgelöst vom Freigabe-Job oder beim Buchen desselben Zeitraums. Wird innerhalb der
 * Transaktion publiziert, siehe {@link BookingCreated}.
 */
public record BookingReleased(Long bookingId, Long roomId, Long userId, Instant start, Instant end,
        Instant checkinDeadline) {
}
