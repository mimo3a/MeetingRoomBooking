package at.mci.meetingroombooking.booking;

import at.mci.meetingroombooking.config.InvalidFieldException;
import at.mci.meetingroombooking.identity.Role;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalTime;
import java.time.ZonedDateTime;
import java.util.Collection;

/**
 * Regeln einer Buchung, die keine Datenbank brauchen: Zeiten (Reihenfolge, Raster, Dauer, höchstens
 * {@code max-advance-days} voraus), Mindestvorlauf ({@link LeadTime}), Öffnungszeit, Student-Flag und das parallele
 * Limit pro Zeitpunkt. {@link BookingService#create} prüft damit eine neue Buchung und wirft beim ersten Verstoß;
 * {@link AlternativeSelection} prüft damit jeden Vorschlag (INT-25). Ein Vorschlag ist deshalb genau das, was
 * {@code POST /bookings} in diesem Moment annähme, und die Regeln stehen nur hier.
 *
 * <p>Ohne Spring, damit die Regeln als Unit-Test laufen ({@code BookingRulesTest}, {@code AlternativeSelectionTest}).
 */
final class BookingRules {

    static final String START = "start";
    static final String END = "end";
    /** Meldung, wenn der Raum am Wochentag keine Öffnungszeit hat. */
    static final String CLOSED_MESSAGE = "Der Raum ist an diesem Tag geschlossen.";
    /** Meldung zu 409 {@code ROOM_TAKEN}: Eine andere Buchung hält den Raum in diesem Zeitraum. */
    static final String ROOM_TAKEN_MESSAGE = "Der Raum ist in diesem Zeitraum bereits gebucht.";

    /** Ein Regelverstoß: das Feld, an dem er steht, und die Meldung (400 mit {@code errors}). */
    record Violation(String field, String message) {

        InvalidFieldException exception() {
            return new InvalidFieldException(field, message);
        }
    }

    private final BookingProperties properties;

    BookingRules(BookingProperties properties) {
        this.properties = properties;
    }

    /**
     * Ohne das ist ein Zeitraum keine Buchung: Ende nach dem Beginn, Beginn auf dem Raster
     * ({@link BookingService#GRID}, ohne Sekunden), höchstens {@code max-duration-minutes}. Gilt auch für die Vorschau
     * der Alternativen ({@code GET /bookings/alternatives}); sonst {@code null}.
     */
    Violation shapeViolation(Instant start, Instant end) {
        if (!end.isAfter(start)) {
            return new Violation(END, "Ende muss nach dem Beginn liegen.");
        }
        if (start.getEpochSecond() % BookingService.GRID.toSeconds() != 0 || start.getNano() != 0) {
            return new Violation(START, "Beginn muss auf einer vollen Viertelstunde liegen.");
        }
        if (Duration.between(start, end).compareTo(Duration.ofMinutes(properties.maxDurationMinutes())) > 0) {
            return new Violation(END, "Eine Buchung dauert höchstens " + properties.maxDurationMinutes() + " Minuten.");
        }
        return null;
    }

    /** Wie {@link #shapeViolation}, dazu der Vorlauf in Tagen: Beginn höchstens jetzt plus {@code max-advance-days}. */
    Violation timesViolation(Instant start, Instant end, Instant now) {
        Violation shape = shapeViolation(start, end);
        if (shape != null) {
            return shape;
        }
        if (start.isAfter(now.plus(Duration.ofDays(properties.maxAdvanceDays())))) {
            return new Violation(START, "Höchstens " + properties.maxAdvanceDays() + " Tage im Voraus buchbar.");
        }
        return null;
    }

    /** Wirft den ersten Verstoß von {@link #timesViolation} als 400. */
    void checkTimes(Instant start, Instant end, Instant now) {
        Violation violation = timesViolation(start, end, now);
        if (violation != null) {
            throw violation.exception();
        }
    }

    /** Wirft den ersten Verstoß von {@link #shapeViolation} als 400. */
    void checkShape(Instant start, Instant end) {
        Violation violation = shapeViolation(start, end);
        if (violation != null) {
            throw violation.exception();
        }
    }

    /** Mindestvorlauf für einen Raum vom Standort {@code location} aus (Netzwerk-Regel, {@link LeadTime}). */
    LeadTime leadTime(long buildingId, String buildingName, int walkMinutes, SimulatedLocation location) {
        return LeadTime.of(buildingId, buildingName, walkMinutes, location, properties.minLeadMinutesRemote());
    }

    /** Students buchen nur Räume mit Student-Flag (Rolle aus der Datenbank, nicht aus dem Token). */
    static boolean mayBook(Role role, boolean studentBookable) {
        return role != Role.STUDENT || studentBookable;
    }

    /**
     * Der Zeitraum liegt am selben Tag (Wiener Zeit, {@link TimelineService#MCI_ZONE}) ganz in der Öffnungszeit
     * {@code open} bis {@code close}: Beginn nicht vor der Öffnung, Ende nicht nach dem Schluss.
     */
    static boolean withinOpeningHours(LocalTime open, LocalTime close, Instant start, Instant end) {
        ZonedDateTime localStart = start.atZone(TimelineService.MCI_ZONE);
        ZonedDateTime localEnd = end.atZone(TimelineService.MCI_ZONE);
        return localEnd.toLocalDate().equals(localStart.toLocalDate())
                && !localStart.toLocalTime().isBefore(open)
                && !localEnd.toLocalTime().isAfter(close);
    }

    /** Meldung an {@code start}, wenn der Zeitraum nicht in der Öffnungszeit liegt. */
    static String openingHoursMessage(LocalTime open, LocalTime close) {
        return "Der Raum ist an diesem Tag von " + open + " bis " + close + " Uhr geöffnet.";
    }

    /**
     * Das parallele Limit pro Zeitpunkt (Entscheidung INT-24): Die aktiven Buchungen der Person dürfen innerhalb von
     * {@code slot} noch nicht {@code max-parallel-per-user} gleichzeitig erreichen ({@link TimeSlot#maxConcurrent}).
     */
    boolean underLimit(Collection<TimeSlot> activeSlotsOfUser, TimeSlot slot) {
        return TimeSlot.maxConcurrent(activeSlotsOfUser, slot) < properties.maxParallelPerUser();
    }

    /** Meldung zu 409 {@code LIMIT_REACHED}. */
    String limitMessage() {
        return "In diesem Zeitraum sind höchstens " + properties.maxParallelPerUser()
                + " Buchungen gleichzeitig möglich.";
    }
}
