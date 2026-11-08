package at.mci.meetingroombooking.booking;

import static org.assertj.core.api.Assertions.assertThat;

import at.mci.meetingroombooking.booking.BookingAlternatives.RoomOption;
import at.mci.meetingroombooking.identity.Role;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;

/**
 * Vorschläge je Termin einer Serie (INT-93, docs/serienbuchungen.md 2.5): dieselbe Auswahl wie INT-25
 * ({@link AlternativeSelection}), aber höchstens einer je Gruppe und ohne die 30 Tage, weil der Termin im Fenster der
 * Serie liegt. Die Auswahl für {@code POST /bookings} bleibt bei 3 und mit den 30 Tagen
 * ({@code AlternativeSelectionTest} mit den gemeinsamen Fällen).
 */
class AlternativeSelectionSeriesTest {

    private static final ZoneId VIENNA = ZoneId.of("Europe/Vienna");
    private static final Instant NOW = LocalDate.of(2026, 11, 9).atTime(9, 50).atZone(VIENNA).toInstant();
    private static final BookingRules RULES = new BookingRules(new BookingProperties(5, 5, 2, 2, 240, 30, 60, 30, 16));
    private static final Map<Long, String> WHITEBOARD = Map.of(2L, "Whiteboard");

    private static Instant at(LocalDate day, int hour) {
        return day.atTime(hour, 0).atZone(VIENNA).toInstant();
    }

    private static CandidateRoom room(long id, String name, int seats, int walkMinutes, Map<Long, String> tags,
            List<TimeSlot> busy) {
        return new CandidateRoom(id, name, 1, "MCI I", seats, walkMinutes, true, true, tags, LocalTime.of(7, 0),
                LocalTime.of(22, 0), busy);
    }

    /** Wunschraum 10:00 bis 11:00 belegt; zwei ähnliche und zwei größere Räume sind frei. */
    private static AlternativeSelection.Request request(LocalDate day) {
        TimeSlot wish = new TimeSlot(at(day, 10), at(day, 11));
        List<CandidateRoom> rooms = List.of(
                room(1, "I-0.12 Besprechung", 6, 2, WHITEBOARD, List.of(wish)),
                room(2, "I-0.15 Projektraum", 7, 3, WHITEBOARD, List.of()),
                room(3, "I-0.16 Projektraum", 5, 4, WHITEBOARD, List.of()),
                room(4, "I-1.04 Meeting", 10, 5, Map.of(), List.of()),
                room(5, "I-2.01 Konferenz", 20, 6, WHITEBOARD, List.of()));
        return new AlternativeSelection.Request(1, wish, NOW, Role.USER, SimulatedLocation.inBuilding(1), rooms,
                List.of());
    }

    @Test
    void anOccurrenceGetsAtMostOneSuggestionPerGroup() {
        LocalDate tuesday = LocalDate.of(2026, 11, 17);

        BookingAlternatives single = new AlternativeSelection(RULES).select(request(tuesday));
        BookingAlternatives series = AlternativeSelection.forSeries(RULES).select(request(tuesday));

        assertThat(single.sameRoom()).hasSize(3);
        assertThat(single.otherRooms()).extracting(RoomOption::roomId).containsExactly(2L, 3L);
        assertThat(single.largerRooms()).extracting(RoomOption::roomId).containsExactly(4L, 5L);
        // Je Gruppe der erste derselben Reihenfolge: bei gleichem Abstand das frühere Fenster, die kürzeste Gehzeit,
        // der kleinste größere Raum
        assertThat(series.sameRoom()).extracting(option -> new TimeSlot(option.start(), option.end()))
                .containsExactly(new TimeSlot(at(tuesday, 9), at(tuesday, 10)));
        assertThat(series.otherRooms()).extracting(RoomOption::roomId).containsExactly(2L);
        assertThat(series.largerRooms()).extracting(RoomOption::roomId).containsExactly(4L);
        assertThat(series.largerRooms().get(0).missingTags()).containsExactly("Whiteboard");
    }

    @Test
    void occurrencesBeyondThirtyDaysStillGetSuggestions() {
        // Termin 12 einer Serie: 15 Wochen nach dem ersten, weit über booking.max-advance-days
        LocalDate later = LocalDate.of(2027, 2, 23);
        assertThat(Duration.between(NOW, at(later, 10)).toDays()).isGreaterThan(30);

        BookingAlternatives single = new AlternativeSelection(RULES).select(request(later));
        BookingAlternatives series = AlternativeSelection.forSeries(RULES).select(request(later));

        assertThat(single).isEqualTo(BookingAlternatives.NONE);
        assertThat(series.sameRoom()).hasSize(1);
        assertThat(series.otherRooms()).hasSize(1);
        assertThat(series.largerRooms()).hasSize(1);
    }

    @Test
    void allOtherRulesStillApply() {
        LocalDate later = LocalDate.of(2027, 2, 23);
        AlternativeSelection.Request base = request(later);
        // Zwei eigene Buchungen zur selben Zeit: das Limit gilt in jedem Raum, nur andere Zeiten bleiben
        List<TimeSlot> own = List.of(base.wish(), base.wish());
        AlternativeSelection.Request limited = new AlternativeSelection.Request(base.roomId(), base.wish(), NOW,
                Role.USER, base.location(), base.rooms(), own);

        BookingAlternatives series = AlternativeSelection.forSeries(RULES).select(limited);

        assertThat(series.otherRooms()).isEmpty();
        assertThat(series.largerRooms()).isEmpty();
        assertThat(series.sameRoom()).extracting(option -> option.start())
                .containsExactly(at(later, 9));
    }
}
