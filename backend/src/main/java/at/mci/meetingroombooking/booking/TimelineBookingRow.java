package at.mci.meetingroombooking.booking;

import java.time.Instant;

/** Projektion der Timeline-Abfrage: nur IDs und Zeiten, es werden keine Nutzer oder Räume geladen. */
public record TimelineBookingRow(Long id, Long roomId, Long userId, Instant start, Instant end,
        BookingStatus status) {
}
