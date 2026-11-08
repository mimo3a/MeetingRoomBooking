package at.mci.meetingroombooking.booking;

/**
 * Rhythmus einer Serienbuchung (INT-93, Linear: „wöchentlich/14-tägig“). Die Termine liegen am Wochentag des ersten
 * Termins, jeweils {@link #weeks()} Wochen auseinander ({@link SeriesPlan}).
 */
public enum SeriesRhythm {

    /** Jede Woche. */
    WEEKLY(1),
    /** Alle 2 Wochen (14-tägig). */
    BIWEEKLY(2);

    private final int weeks;

    SeriesRhythm(int weeks) {
        this.weeks = weeks;
    }

    /** Abstand zweier Termine in Wochen. */
    public int weeks() {
        return weeks;
    }
}
