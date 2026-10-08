package at.mci.meetingroombooking.booking;

/** Lebenszyklus einer Buchung. Nur RESERVED und CHECKED_IN blockieren den Raum. */
public enum BookingStatus {
    RESERVED, CHECKED_IN, COMPLETED, CANCELLED, RELEASED
}
