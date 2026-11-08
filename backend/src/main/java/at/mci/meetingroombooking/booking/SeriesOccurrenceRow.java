package at.mci.meetingroombooking.booking;

import java.time.Instant;

/**
 * Projektion eines gebuchten Termins einer Serie (INT-93): nur ID, Beginn, Status und Check-in, ohne die Buchung in den
 * Persistenzkontext zu laden. Wer einen Termin ändert, sperrt ihn danach mit {@link BookingRepository#findByIdForUpdate}
 * und liest ihn so frisch.
 *
 * @param checkedInAt Zeitpunkt des Check-ins, auch wenn der Termin danach storniert wurde; {@code null} = nie
 *                    eingecheckt
 */
public record SeriesOccurrenceRow(Long bookingId, Instant start, BookingStatus status, Instant checkedInAt) {
}
