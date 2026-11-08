package at.mci.meetingroombooking.booking;

/**
 * Status einer Serie (INT-93, docs/serienbuchungen.md 2.7). Von {@link #ACTIVE} geht es nur weiter, nie zurück. Eine
 * {@link #ACTIVE}-Serie ohne aktive Termine ist einfach zu Ende; dafür gibt es keinen eigenen Status.
 */
public enum SeriesStatus {

    /** Angelegt; die gebuchten Termine laufen wie normale Buchungen. */
    ACTIVE,
    /** Von der Person oder der Verwaltung storniert ({@code DELETE /booking-series/{id}}), kein Termin mehr aktiv. */
    CANCELLED,
    /** Vom Freigabe-Job storniert: zweimal hintereinander kein Check-in (Ghost-Schutz). */
    AUTO_CANCELLED
}
