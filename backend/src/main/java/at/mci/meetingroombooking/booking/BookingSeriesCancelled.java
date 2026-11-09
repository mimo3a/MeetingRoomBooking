package at.mci.meetingroombooking.booking;

import java.time.Instant;

/**
 * Termine einer Serie wurden zusammen storniert (INT-93): ab einem Termin oder ganz ({@code DELETE /booking-series})
 * oder vom Freigabe-Job nach zwei verpassten Check-ins (Auto-Storno). Einmal je Stornierung und nur, wenn mindestens
 * ein Termin storniert wurde; die Termine selbst melden dabei {@link BookingCancelled} mit {@code cancelledBy = null},
 * damit es keinen Hinweis je Termin gibt. Wird innerhalb der Transaktion publiziert, siehe {@link BookingCreated}.
 *
 * @param userId      Person der Serie; leer nach der Anonymisierung
 * @param cancelledBy wer storniert hat; {@code null} = Auto-Storno des Freigabe-Jobs
 * @param cancelled   Zahl der stornierten Termine (mindestens 1)
 * @param firstStart  Beginn des ersten stornierten Termins
 */
public record BookingSeriesCancelled(Long seriesId, Long userId, Long cancelledBy, int cancelled,
        Instant firstStart) {
}
