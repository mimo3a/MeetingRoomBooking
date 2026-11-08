package at.mci.meetingroombooking.booking;

/**
 * Warum ein Termin einer Serie nicht frei ist (INT-93, docs/serienbuchungen.md 2.4), in der Reihenfolge der Prüfung
 * von {@code POST /bookings}. Die Meldungen sind dieselben wie dort ({@link SeriesRules#check}).
 */
public enum OccurrenceReason {

    /** Der Raum ist in diesem Zeitraum bereits gebucht. */
    ROOM_TAKEN(OccurrenceStatus.TAKEN),
    /** Die Person hat zu dieser Zeit schon {@code booking.max-parallel-per-user} aktive Buchungen. */
    LIMIT_REACHED(OccurrenceStatus.NOT_POSSIBLE),
    /** Mindestvorlauf vom Standort aus nicht erreicht ({@link LeadTime}); greift praktisch nur beim ersten Termin. */
    LEAD_TIME(OccurrenceStatus.NOT_POSSIBLE),
    /** Der Raum hat an diesem Wochentag keine Öffnungszeit. */
    CLOSED(OccurrenceStatus.NOT_POSSIBLE),
    /** Der Termin liegt nicht ganz in der Öffnungszeit. */
    OPENING_HOURS(OccurrenceStatus.NOT_POSSIBLE);

    private final OccurrenceStatus status;

    OccurrenceReason(OccurrenceStatus status) {
        this.status = status;
    }

    /** {@link OccurrenceStatus#TAKEN} nur bei {@link #ROOM_TAKEN}, sonst {@link OccurrenceStatus#NOT_POSSIBLE}. */
    public OccurrenceStatus status() {
        return status;
    }
}
