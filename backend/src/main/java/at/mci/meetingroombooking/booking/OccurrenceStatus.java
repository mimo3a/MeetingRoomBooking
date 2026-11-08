package at.mci.meetingroombooking.booking;

/**
 * Status eines Termins in der Vorschau einer Serie (INT-93; Linear „frei/belegt/unzulässig“, in der Oberfläche
 * „Frei“, „Belegt“, „Nicht möglich“). Den Grund nennt {@link OccurrenceReason}.
 */
public enum OccurrenceStatus {

    /** Buchbar; das Anlegen bucht ihn. */
    FREE,
    /** Der Raum ist zu dieser Zeit schon gebucht ({@link OccurrenceReason#ROOM_TAKEN}). */
    TAKEN,
    /** Eine andere Regel lässt ihn nicht zu (Vorlauf, Öffnungszeit, paralleles Limit). */
    NOT_POSSIBLE
}
