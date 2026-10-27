package at.mci.meetingroombooking.notification;

/**
 * Art einer Benachrichtigung zu einer Buchung. Jede Art geht pro Buchung höchstens einmal raus; dafür steht an der
 * Buchung ein eigener Marker ({@link #markerColumn}, Migration V4).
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
    CANCELLED("cancelled_notice_sent_at");

    /** Spalte in {@code booking}; fester Wert, nie aus einer Eingabe. */
    final String markerColumn;

    NotificationKind(String markerColumn) {
        this.markerColumn = markerColumn;
    }
}
