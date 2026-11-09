package at.mci.meetingroombooking.booking;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import at.mci.meetingroombooking.booking.BookingRules.Violation;
import at.mci.meetingroombooking.config.InvalidFieldException;
import at.mci.meetingroombooking.identity.Role;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.util.List;
import org.junit.jupiter.api.Test;

/**
 * Regeln, die {@code POST /bookings} und die Alternativvorschläge teilen (INT-25): dieselben Meldungen wie vorher in
 * {@code BookingService} (die Integrationstests von INT-24 prüfen sie gegen die Datenbank, laufen hier aber nicht).
 */
class BookingRulesTest {

    private static final ZoneId VIENNA = ZoneId.of("Europe/Vienna");
    private static final LocalDate MONDAY = LocalDate.of(2026, 11, 9);
    private static final Instant NOW = at(MONDAY, 9, 50);
    private final BookingRules rules = new BookingRules(new BookingProperties(5, 5, 2, 2, 240, 30, 60, 30, 16));

    private static Instant at(LocalDate day, int hour, int minute) {
        return day.atTime(hour, minute).atZone(VIENNA).toInstant();
    }

    @Test
    void timesFollowTheOrderOfBookingService() {
        assertThat(rules.timesViolation(at(MONDAY, 11, 0), at(MONDAY, 11, 0), NOW))
                .isEqualTo(new Violation("end", "Ende muss nach dem Beginn liegen."));
        assertThat(rules.timesViolation(at(MONDAY, 11, 5), at(MONDAY, 12, 0), NOW))
                .isEqualTo(new Violation("start", "Beginn muss auf einer vollen Viertelstunde liegen."));
        assertThat(rules.timesViolation(at(MONDAY, 11, 0).plusSeconds(1), at(MONDAY, 12, 0), NOW).field())
                .isEqualTo("start");
        assertThat(rules.timesViolation(at(MONDAY, 10, 0), at(MONDAY, 14, 15), NOW))
                .isEqualTo(new Violation("end", "Eine Buchung dauert höchstens 240 Minuten."));
        assertThat(rules.timesViolation(at(MONDAY, 10, 0), at(MONDAY, 14, 0), NOW)).isNull();
        // 30 volle Tage zu 24 Stunden ab jetzt
        assertThat(rules.timesViolation(NOW.plusSeconds(30L * 86_400 + 600), NOW.plusSeconds(30L * 86_400 + 4_200),
                NOW)).isEqualTo(new Violation("start", "Höchstens 30 Tage im Voraus buchbar."));
    }

    @Test
    void shapeIgnoresTheHorizonAndCheckThrowsTheFirstViolation() {
        Instant far = at(MONDAY.plusDays(40), 10, 0);
        assertThat(rules.shapeViolation(far, far.plusSeconds(3_600))).isNull();
        assertThatThrownBy(() -> rules.checkShape(far, far))
                .isInstanceOfSatisfying(InvalidFieldException.class, ex -> assertThat(ex.getField()).isEqualTo("end"));
        assertThatThrownBy(() -> rules.checkTimes(far, far.plusSeconds(3_600), NOW))
                .isInstanceOfSatisfying(InvalidFieldException.class,
                        ex -> assertThat(ex.getField()).isEqualTo("start"));
    }

    @Test
    void openingHoursHoldTheWholeSlotOnTheSameDay() {
        LocalTime open = LocalTime.of(7, 0);
        LocalTime close = LocalTime.of(22, 0);
        assertThat(BookingRules.withinOpeningHours(open, close, at(MONDAY, 7, 0), at(MONDAY, 22, 0))).isTrue();
        assertThat(BookingRules.withinOpeningHours(open, close, at(MONDAY, 6, 45), at(MONDAY, 8, 0))).isFalse();
        assertThat(BookingRules.withinOpeningHours(open, close, at(MONDAY, 21, 30), at(MONDAY, 22, 15))).isFalse();
        // Über Mitternacht nie, auch wenn die Uhrzeiten passen würden
        assertThat(BookingRules.withinOpeningHours(LocalTime.MIN, LocalTime.MAX, at(MONDAY, 23, 0),
                at(MONDAY.plusDays(1), 0, 30))).isFalse();
        assertThat(BookingRules.openingHoursMessage(open, close))
                .isEqualTo("Der Raum ist an diesem Tag von 07:00 bis 22:00 Uhr geöffnet.");
    }

    @Test
    void limitCountsConcurrentBookingsOnly() {
        TimeSlot slot = new TimeSlot(at(MONDAY, 10, 0), at(MONDAY, 11, 0));
        TimeSlot overlapping = new TimeSlot(at(MONDAY, 9, 30), at(MONDAY, 10, 30));
        TimeSlot adjacent = new TimeSlot(at(MONDAY, 9, 0), at(MONDAY, 10, 0));
        assertThat(rules.underLimit(List.of(overlapping), slot)).isTrue();
        assertThat(rules.underLimit(List.of(overlapping, overlapping), slot)).isFalse();
        // Angrenzend läuft nicht gleichzeitig (Entscheidung INT-24)
        assertThat(rules.underLimit(List.of(adjacent, adjacent), slot)).isTrue();
        assertThat(rules.limitMessage())
                .isEqualTo("In diesem Zeitraum sind höchstens 2 Buchungen gleichzeitig möglich.");
    }

    @Test
    void studentsOnlyBookRoomsWithTheFlag() {
        assertThat(BookingRules.mayBook(Role.STUDENT, false)).isFalse();
        assertThat(BookingRules.mayBook(Role.STUDENT, true)).isTrue();
        assertThat(BookingRules.mayBook(Role.USER, false)).isTrue();
        assertThat(BookingRules.mayBook(Role.ADMIN, false)).isTrue();
    }

    @Test
    void leadTimeUsesTheWalkingTimeOnlyInTheRoomsBuilding() {
        assertThat(rules.leadTime(1, "MCI I", 4, SimulatedLocation.inBuilding(1)).minutes()).isEqualTo(4);
        assertThat(rules.leadTime(1, "MCI I", 4, SimulatedLocation.inBuilding(4)).minutes()).isEqualTo(60);
        assertThat(rules.leadTime(1, "MCI I", 4, SimulatedLocation.REMOTE).minutes()).isEqualTo(60);
    }
}
