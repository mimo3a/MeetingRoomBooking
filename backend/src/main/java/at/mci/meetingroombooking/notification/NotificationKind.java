package at.mci.meetingroombooking.notification;

/**
 * Art einer Benachrichtigung zu einer Buchung. Jede Art mit Marker ({@link #markerColumn}, Migration V4) geht pro
 * Buchung höchstens einmal raus; {@link #ACCESS_CHANGED} hat keinen, weil die Zugangsart mehrmals wechseln kann.
 * {@link #SERIES_CANCELLED} gehört zu einer Serie statt zu einer Buchung (INT-93).
 */
public enum NotificationKind {

    /** {@code booking.reminder-before-start-minutes} vor Beginn, nur RESERVED. */
    REMINDER_START("reminder_start_sent_at"),
    /** {@code booking.reminder-before-deadline-minutes} vor Ablauf des Check-ins, nur ohne Check-in. */
    REMINDER_DEADLINE("reminder_deadline_sent_at"),
    /** Kein Check-in bis zur Frist, Buchung freigegeben (No-Show). */
    RELEASED("released_notice_sent_at"),
    /** Buchung zu Ende; bei KEYBOX „Schlüssel zurücklegen“, beim vorzeitigen Auschecken nur bei KEYBOX. */
    ENDED("ended_notice_sent_at"),
    /** Ein Admin hat die Buchung storniert (nicht die Person selbst). */
    CANCELLED("cancelled_notice_sent_at"),
    /**
     * Ein Admin hat die Zugangsart des Raums geändert, während die Buchung aktiv ist (INT-96). Ohne Marker: Ein
     * Wechsel löst genau ein Ereignis aus, auf der Instanz, die die Änderung gespeichert hat.
     */
    ACCESS_CHANGED(null),
    /**
     * Termine einer Serie storniert (INT-93): vom Freigabe-Job nach zwei verpassten Check-ins oder von der Verwaltung.
     * Ohne Buchung ({@code booking_id} leer) und ohne Marker: Jede Stornierung einer Serie löst genau ein Ereignis
     * aus, in der Transaktion, die die Termine geändert hat.
     */
    SERIES_CANCELLED(null);

    /** Spalte in {@code booking}; fester Wert, nie aus einer Eingabe. Leer: kein Marker. */
    final String markerColumn;

    NotificationKind(String markerColumn) {
        this.markerColumn = markerColumn;
    }
}
