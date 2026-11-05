package at.mci.meetingroombooking.booking;

import java.time.Duration;
import java.time.Instant;
import java.time.ZonedDateTime;
import java.time.format.DateTimeFormatter;
import java.util.Locale;

/**
 * Mindestvorlauf nach der Netzwerk-Regel (simuliert, ADR-006, INT-29): Ist das Gerät im Netz des Gebäudes, in dem
 * der Raum liegt, reicht die Gehzeit des Raums ({@link Basis#WALK}); sonst gilt {@code booking.min-lead-minutes-remote},
 * egal ob aus dem Netz eines anderen Gebäudes ({@link Basis#OTHER_BUILDING}) oder von außerhalb des MCI-Netzes
 * ({@link Basis#REMOTE}).
 *
 * <p>Ohne Datenbank und ohne Spring, damit Regel und Meldung als Unit-Test laufen ({@code LeadTimeTest}).
 *
 * @param minutes      Vorlauf in Minuten
 * @param basis        Grund für den Vorlauf
 * @param buildingName Gebäude des Raums (für die Meldung bei der Gehzeit)
 */
record LeadTime(int minutes, Basis basis, String buildingName) {

    /** Woraus der Vorlauf folgt. */
    enum Basis {
        /** Im Netz des Gebäudes, in dem der Raum liegt: die Gehzeit. */
        WALK,
        /** Im Netz eines anderen Gebäudes: der längere Vorlauf. */
        OTHER_BUILDING,
        /** Nicht im MCI-Netz (auch ohne Angabe): der längere Vorlauf. */
        REMOTE
    }

    /** Österreichisches Deutsch („Jänner“), wie die Oberfläche. */
    private static final Locale AUSTRIA = Locale.forLanguageTag("de-AT");
    private static final DateTimeFormatter TIME = DateTimeFormatter.ofPattern("HH:mm", AUSTRIA);
    private static final DateTimeFormatter DAY_AND_TIME = DateTimeFormatter.ofPattern("EEEE, d. MMMM, HH:mm", AUSTRIA);

    /**
     * Vorlauf für einen Raum im Gebäude {@code roomBuildingId} mit {@code walkMinutes} Gehzeit, vom Standort
     * {@code location} aus.
     */
    static LeadTime of(long roomBuildingId, String roomBuildingName, int walkMinutes, SimulatedLocation location,
            int remoteMinutes) {
        if (location.isIn(roomBuildingId)) {
            return new LeadTime(walkMinutes, Basis.WALK, roomBuildingName);
        }
        return new LeadTime(remoteMinutes, location.isRemote() ? Basis.REMOTE : Basis.OTHER_BUILDING,
                roomBuildingName);
    }

    /** Ein Beginn ist erlaubt, wenn er nicht vor jetzt plus Vorlauf liegt (auf die Sekunde, wie bisher). */
    boolean allows(Instant start, Instant now) {
        return !start.isBefore(now.plus(Duration.ofMinutes(minutes)));
    }

    /**
     * Frühester Beginn, den man buchen kann: jetzt plus Vorlauf, aufgerundet auf das Raster
     * ({@link BookingService#GRID}); ein Zeitpunkt genau auf dem Raster bleibt.
     */
    Instant earliestStart(Instant now) {
        Instant earliest = now.plus(Duration.ofMinutes(minutes));
        long grid = BookingService.GRID.toSeconds();
        long seconds = earliest.getEpochSecond();
        if (earliest.getNano() == 0 && seconds % grid == 0) {
            return earliest;
        }
        return Instant.ofEpochSecond((Math.floorDiv(seconds, grid) + 1) * grid);
    }

    /**
     * Meldung am Feld {@code start}, wenn der Beginn zu früh ist: frühester Beginn als Uhrzeit in Wiener Zeit
     * ({@link TimelineService#MCI_ZONE}) und der Grund. Liegt der früheste Beginn an einem anderen Tag als der
     * gewünschte Beginn, steht der Tag dabei.
     */
    String message(Instant now, Instant requestedStart) {
        ZonedDateTime earliest = earliestStart(now).atZone(TimelineService.MCI_ZONE);
        boolean sameDay = earliest.toLocalDate()
                .equals(requestedStart.atZone(TimelineService.MCI_ZONE).toLocalDate());
        String when = "ab " + (sameDay ? TIME : DAY_AND_TIME).format(earliest);
        return switch (basis) {
            case WALK -> minutes > 0
                    ? "Im Netz von " + buildingName + " frühestens " + when + " buchbar (" + minutes(minutes)
                            + " Gehzeit)."
                    : "Im Netz von " + buildingName + " frühestens " + when + " buchbar.";
            case OTHER_BUILDING -> "Aus dem Netz eines anderen Gebäudes frühestens " + when + " buchbar ("
                    + minutes(minutes) + " Vorlauf).";
            case REMOTE -> "Nicht im MCI-Netz frühestens " + when + " buchbar (" + minutes(minutes) + " Vorlauf).";
        };
    }

    /** „1 Minute“, sonst „4 Minuten“: Seed-Raum II-0.03 hat 1 Minute Gehzeit (erlaubt sind 0 bis 120). */
    static String minutes(int count) {
        return count == 1 ? "1 Minute" : count + " Minuten";
    }
}
