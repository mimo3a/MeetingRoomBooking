package at.mci.meetingroombooking.roomstate;

/**
 * Auslöser eines Statuswechsels, gespeichert als Text in {@code room_state_event.cause}. Der Status selbst wird
 * immer aus den Buchungen berechnet; der Auslöser sagt nur, wodurch der Wechsel bemerkt wurde.
 */
public enum RoomStateCause {
    /** Beginn einer Reservierung erreicht (Freigabe-Job, Zeitpunkt = Buchungsbeginn). */
    BOOKING_STARTED,
    /** Check-in über App oder Türsystem. */
    CHECKED_IN,
    /** Vorzeitig ausgecheckt. */
    CHECKED_OUT,
    /** Reguläres Ende einer eingecheckten Buchung (Freigabe-Job, Zeitpunkt = Buchungsende). */
    BOOKING_ENDED,
    /** Check-in-Frist ohne Check-in abgelaufen (No-Show, Zeitpunkt = Frist). */
    RELEASED,
    /** Storniert durch die buchende Person oder einen Admin. */
    CANCELLED,
    /** Abgleich des Jobs ohne bekannten Auslöser, z. B. wenn ein Ereignis nicht geschrieben werden konnte. */
    SYNC
}
