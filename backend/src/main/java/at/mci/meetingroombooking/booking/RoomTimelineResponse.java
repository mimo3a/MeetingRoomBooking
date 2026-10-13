package at.mci.meetingroombooking.booking;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

/**
 * Timeline eines Raums für den Zeitraum {@code from} (inklusive) bis {@code to} (exklusive).
 * Alle Zeitpunkte in UTC; das Frontend rechnet in lokale Zeit um.
 */
public record RoomTimelineResponse(Long roomId, String roomName, Instant from, Instant to,
        List<OpeningWindow> openingHours, List<TimelineBooking> bookings) {

    /** Öffnungszeit an einem Kalendertag (MCI-Ortszeit); fehlt ein Tag, ist der Raum geschlossen. */
    public record OpeningWindow(LocalDate date, Instant open, Instant close) {
    }

    /**
     * Belegter Zeitraum. Fremde Buchungen enthalten keine Personendaten und keine ID;
     * bei eigenen ist {@code mine} gesetzt und {@code id} gefüllt.
     */
    public record TimelineBooking(Long id, Instant start, Instant end, BookingStatus status, boolean mine) {
    }
}
