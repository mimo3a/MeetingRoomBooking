package at.mci.meetingroombooking.booking;

import at.mci.meetingroombooking.booking.BookingRules.Violation;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Collection;
import java.util.List;
import java.util.Locale;

/**
 * Regeln der Serienbuchungen, die keine Datenbank brauchen (INT-93, docs/serienbuchungen.md 2.3, 2.4, 2.8): die Prüfung
 * der Anfrage (Schritte 3 bis 8, jeweils der erste Verstoß), der Status je Termin und die Folge der verpassten
 * Check-ins. Die Regeln einer einzelnen Buchung kommen aus {@link BookingRules} und {@link LeadTime}, mit denselben
 * Meldungen wie bei {@code POST /bookings}; hier steht nur, was für Serien dazukommt.
 *
 * <p>Ohne Spring, damit die Regeln als Unit-Test laufen ({@code SeriesRulesTest} mit den gemeinsamen Fällen
 * {@code series-cases.json}, die auch beide Ersatz-Backends des Frontends prüfen).
 */
final class SeriesRules {

    static final String UNTIL = "until";

    /** Spätestes Enddatum in der Meldung, österreichisches Deutsch („Jänner“) wie {@link LeadTime}. */
    private static final DateTimeFormatter LONG_DAY = DateTimeFormatter.ofPattern("EEEE, d. MMMM yyyy",
            Locale.forLanguageTag("de-AT"));

    /**
     * Was die Prüfung je Termin vom Raum braucht. Raum, Gebäude und Wochentag sind für alle Termine einer Serie
     * dieselben, also auch die Öffnungszeit.
     *
     * @param open  Öffnung am Wochentag der Serie (Raum vor Gebäude, {@link RoomOpeningHours}); {@code null} =
     *              geschlossen
     * @param close Schluss am selben Tag; {@code null} wie {@code open}
     */
    record RoomFacts(long buildingId, String buildingName, int walkMinutes, LocalTime open, LocalTime close) {
    }

    /**
     * Ergebnis für einen Termin des Plans.
     *
     * @param number  Stelle im Plan, ab 1
     * @param reason  warum er nicht frei ist; {@code null} = frei
     * @param message Meldung wie bei {@code POST /bookings}; {@code null} = frei
     */
    record Check(int number, TimeSlot slot, OccurrenceReason reason, String message) {

        OccurrenceStatus status() {
            return reason == null ? OccurrenceStatus.FREE : reason.status();
        }

        boolean free() {
            return reason == null;
        }
    }

    private final BookingProperties properties;
    private final BookingRules rules;

    SeriesRules(BookingProperties properties) {
        this.properties = properties;
        this.rules = new BookingRules(properties);
    }

    /**
     * Prüfung der Anfrage ohne Datenbank, Schritte 3 bis 8 aus docs/serienbuchungen.md 2.3; der erste Verstoß oder
     * {@code null}. Die Form des ersten Termins und die 30 Tage wie bei {@code POST /bookings}
     * ({@link BookingRules#shapeViolation}, {@link BookingRules#timesViolation}); nur der erste Termin muss in den
     * {@code max-advance-days} liegen, die folgenden dürfen darüber hinaus (Linear INT-93).
     */
    Violation requestViolation(Instant start, Instant end, SeriesRhythm rhythm, LocalDate until, Instant now) {
        Violation shape = rules.shapeViolation(start, end);
        if (shape != null) {
            return shape;
        }
        if (start.isBefore(now)) {
            return new Violation(BookingRules.START, "Der erste Termin liegt in der Vergangenheit.");
        }
        Violation advance = rules.timesViolation(start, end, now);
        if (advance != null) {
            return advance;
        }
        SeriesPlan plan = SeriesPlan.of(start, end, rhythm, until);
        LocalDate firstDay = plan.firstDay();
        if (until.isBefore(firstDay)) {
            return new Violation(UNTIL, "Das Enddatum liegt vor dem ersten Termin.");
        }
        LocalDate latest = SeriesPlan.lastAllowedDay(firstDay, properties.seriesMaxWeeks());
        if (until.isAfter(latest)) {
            return new Violation(UNTIL, "Eine Serie läuft höchstens " + properties.seriesMaxWeeks()
                    + " Wochen ab dem ersten Termin, also bis spätestens " + LONG_DAY.format(latest) + ".");
        }
        if (plan.count() < 2) {
            return new Violation(UNTIL,
                    "Bis zu diesem Enddatum gibt es nur einen Termin. Eine Serie hat mindestens zwei.");
        }
        return null;
    }

    /** Wirft den ersten Verstoß von {@link #requestViolation} als 400. */
    void checkRequest(Instant start, Instant end, SeriesRhythm rhythm, LocalDate until, Instant now) {
        Violation violation = requestViolation(start, end, rhythm, until, now);
        if (violation != null) {
            throw violation.exception();
        }
    }

    /**
     * Status eines Termins (docs/serienbuchungen.md 2.4) in der Reihenfolge von {@code BookingService.create}, die
     * erste zutreffende Regel gewinnt: Mindestvorlauf vom Standort, Öffnungszeit (geschlossen, nicht ganz darin),
     * paralleles Limit pro Zeitpunkt (vor „belegt“, wie bei {@code POST /bookings}), Raum belegt. Die 30 Tage gelten
     * je Termin nicht (nur für den ersten, {@link #requestViolation}).
     *
     * @param busy Buchungen, die den Raum halten: CHECKED_IN sowie RESERVED mit laufender Check-in-Frist
     * @param own  aktive Buchungen der Person (auch in anderen Räumen), beim Anlegen samt den schon angelegten
     *             Terminen der Serie
     */
    Check check(int number, TimeSlot slot, RoomFacts room, SimulatedLocation location, Instant now,
            Collection<TimeSlot> busy, Collection<TimeSlot> own) {
        LeadTime lead = rules.leadTime(room.buildingId(), room.buildingName(), room.walkMinutes(), location);
        if (!lead.allows(slot.start(), now)) {
            return new Check(number, slot, OccurrenceReason.LEAD_TIME, lead.message(now, slot.start()));
        }
        if (room.open() == null) {
            return new Check(number, slot, OccurrenceReason.CLOSED, BookingRules.CLOSED_MESSAGE);
        }
        if (!BookingRules.withinOpeningHours(room.open(), room.close(), slot.start(), slot.end())) {
            return new Check(number, slot, OccurrenceReason.OPENING_HOURS,
                    BookingRules.openingHoursMessage(room.open(), room.close()));
        }
        if (!rules.underLimit(own, slot)) {
            return new Check(number, slot, OccurrenceReason.LIMIT_REACHED, rules.limitMessage());
        }
        if (busy.stream().anyMatch(slot::overlaps)) {
            return new Check(number, slot, OccurrenceReason.ROOM_TAKEN, BookingRules.ROOM_TAKEN_MESSAGE);
        }
        return new Check(number, slot, null, null);
    }

    /** {@link #check} für jeden Termin des Plans, nach Nummer. */
    List<Check> checkAll(SeriesPlan plan, RoomFacts room, SimulatedLocation location, Instant now,
            Collection<TimeSlot> busy, Collection<TimeSlot> own) {
        List<TimeSlot> slots = plan.occurrences();
        List<Check> checks = new ArrayList<>(slots.size());
        for (int i = 0; i < slots.size(); i++) {
            checks.add(check(i + 1, slots.get(i), room, location, now, busy, own));
        }
        return checks;
    }

    /**
     * Ghost-Schutz (docs/serienbuchungen.md 2.8): Sind die letzten zwei entschiedenen Termine der Serie
     * {@code RELEASED}? Entschieden heißt RELEASED (kein Check-in), CHECKED_IN oder COMPLETED; ein Termin mit
     * Check-in unterbricht die Folge, stornierte (und übersprungene, die keine Zeile haben) zählen nicht und
     * unterbrechen nicht. Noch offene Reservierungen sind nicht entschieden.
     *
     * @param statusesByStart gespeicherte Status der gebuchten Termine, nach Beginn sortiert
     */
    static boolean twoNoShowsInARow(List<BookingStatus> statusesByStart) {
        int releasedInARow = 0;
        for (int i = statusesByStart.size() - 1; i >= 0 && releasedInARow < 2; i--) {
            BookingStatus status = statusesByStart.get(i);
            if (status == BookingStatus.RELEASED) {
                releasedInARow++;
            } else if (status == BookingStatus.CHECKED_IN || status == BookingStatus.COMPLETED) {
                return false;
            }
        }
        return releasedInARow == 2;
    }
}
