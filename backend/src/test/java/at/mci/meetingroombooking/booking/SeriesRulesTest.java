package at.mci.meetingroombooking.booking;

import static org.assertj.core.api.Assertions.assertThat;

import at.mci.meetingroombooking.booking.BookingRules.Violation;
import at.mci.meetingroombooking.booking.SeriesRules.Check;
import at.mci.meetingroombooking.booking.SeriesRules.RoomFacts;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.IOException;
import java.io.InputStream;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Stream;
import java.util.stream.StreamSupport;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;

/**
 * Regeln der Serienbuchungen ohne Datenbank (INT-93, docs/serienbuchungen.md 2.3, 2.4, 2.8). Die Fälle stehen in
 * {@code src/test/resources/booking/series-cases.json}; dieselbe Datei prüft im Frontend
 * {@code series.backend.test.mjs} gegen beide Ersatz-Backends. Dazu die Folge der verpassten Check-ins für das
 * Auto-Storno.
 */
class SeriesRulesTest {

    private static final String CASES = "/booking/series-cases.json";
    private static final ObjectMapper JSON = new ObjectMapper();

    private static JsonNode document() throws IOException {
        try (InputStream in = SeriesRulesTest.class.getResourceAsStream(CASES)) {
            assertThat(in).as(CASES).isNotNull();
            return JSON.readTree(in);
        }
    }

    /** Regeln aus der Datei; Werte, die Serien nicht brauchen (Erinnerungen, Job), wie in application.yml. */
    private static SeriesRules rules(JsonNode rules) {
        return new SeriesRules(properties(rules));
    }

    private static BookingProperties properties(JsonNode rules) {
        return new BookingProperties(5, 5, 2, rules.path("maxParallelPerUser").asInt(),
                rules.path("maxDurationMinutes").asInt(), rules.path("maxAdvanceDays").asInt(),
                rules.path("minLeadMinutesRemote").asInt(), 30, rules.path("seriesMaxWeeks").asInt());
    }

    static Stream<Arguments> cases() throws IOException {
        JsonNode document = document();
        return StreamSupport.stream(document.path("cases").spliterator(), false)
                .map(node -> Arguments.of(node.path("name").asText(), node, document));
    }

    private static List<TimeSlot> slots(JsonNode array) {
        List<TimeSlot> slots = new ArrayList<>();
        array.forEach(node -> slots.add(new TimeSlot(Instant.parse(node.path("start").asText()),
                Instant.parse(node.path("end").asText()))));
        return slots;
    }

    private static LocalTime time(JsonNode node) {
        return node.isNull() ? null : LocalTime.parse(node.asText());
    }

    /** Ein Termin als Text in der Form der Datei, Zeiten wie Jackson sie schreibt (ohne Millisekunden). */
    private static Map<String, Object> shape(Check check) {
        Map<String, Object> shape = new LinkedHashMap<>();
        shape.put("number", check.number());
        shape.put("start", check.slot().start().toString());
        shape.put("end", check.slot().end().toString());
        shape.put("status", check.status().name());
        if (check.reason() != null) {
            shape.put("reason", check.reason().name());
            shape.put("message", check.message());
        }
        return shape;
    }

    private static Map<String, Object> shape(JsonNode expected) {
        Map<String, Object> shape = new LinkedHashMap<>();
        shape.put("number", expected.path("number").asInt());
        shape.put("start", expected.path("start").asText());
        shape.put("end", expected.path("end").asText());
        shape.put("status", expected.path("status").asText());
        if (expected.has("reason")) {
            shape.put("reason", expected.path("reason").asText());
            shape.put("message", expected.path("message").asText());
        }
        return shape;
    }

    @ParameterizedTest(name = "{0}")
    @MethodSource("cases")
    void evaluatesLikeTheSharedCases(String name, JsonNode node, JsonNode document) {
        SeriesRules rules = rules(document.path("rules"));
        JsonNode request = node.path("request");
        Instant now = Instant.parse(node.path("now").asText());
        Instant start = Instant.parse(request.path("start").asText());
        Instant end = Instant.parse(request.path("end").asText());
        SeriesRhythm rhythm = SeriesRhythm.valueOf(request.path("rhythm").asText());
        LocalDate until = LocalDate.parse(request.path("until").asText());

        Violation violation = rules.requestViolation(start, end, rhythm, until, now);

        JsonNode expected = node.path("expected");
        if (expected.has("error")) {
            assertThat(violation).as("Verstoß").isEqualTo(new Violation(expected.path("error").path("field").asText(),
                    expected.path("error").path("message").asText()));
            return;
        }
        assertThat(violation).as("Verstoß").isNull();
        JsonNode room = node.path("room");
        RoomFacts facts = new RoomFacts(room.path("buildingId").asLong(), room.path("buildingName").asText(),
                room.path("walkMinutes").asInt(), time(room.path("open")), time(room.path("close")));
        List<Check> checks = rules.checkAll(SeriesPlan.of(start, end, rhythm, until), facts,
                SimulatedLocation.parse(node.path("location").asText()), now, slots(node.path("busy")),
                slots(node.path("own")));

        List<Map<String, Object>> want = new ArrayList<>();
        expected.path("occurrences").forEach(occurrence -> want.add(shape(occurrence)));
        assertThat(checks.stream().map(SeriesRulesTest::shape).toList()).containsExactlyElementsOf(want);
    }

    @Test
    void sharedCasesUseTheDefaultsAndCoverEveryRule() throws IOException {
        JsonNode document = document();
        JsonNode rules = document.path("rules");
        assertThat(rules.path("gridMinutes").asLong()).isEqualTo(BookingService.GRID.toMinutes());
        assertThat(rules.path("seriesMaxWeeks").asInt()).isEqualTo(16);

        List<String> names = new ArrayList<>();
        document.path("cases").forEach(node -> names.add(node.path("name").asText()));
        assertThat(names).hasSize(18);
        for (String topic : List.of("wöchentlich", "alle 2 Wochen", "Enddatum einen Tag nach dem letzten erlaubten",
                "Zeitumstellung im Herbst", "Zeitumstellung im Frühling", "Wiener Tag", "belegt, angrenzend und Limit",
                "Limit pro Zeitpunkt", "nicht im MCI-Netz", "im Netz des Gebäudes", "geschlossen", "über den Schluss",
                "nur ein Termin", "Vergangenheit", "30 Tage", "Viertelstunde", "240 Minuten", "vollen Minute")) {
            assertThat(names).as(topic).anyMatch(name -> name.contains(topic));
        }
    }

    @Test
    void latestEndDateIsWrittenInAustrianGerman() {
        SeriesRules rules = new SeriesRules(new BookingProperties(5, 5, 2, 2, 240, 30, 60, 30, 16));
        // Dienstag, 15. September 2026: spätestens Montag, 4. Jänner 2027 („Jänner“ wie in der Oberfläche)
        Instant start = Instant.parse("2026-09-15T08:00:00Z");

        Violation violation = rules.requestViolation(start, start.plusSeconds(3600), SeriesRhythm.WEEKLY,
                LocalDate.of(2027, 1, 5), Instant.parse("2026-09-14T08:00:00Z"));

        assertThat(violation).isEqualTo(new Violation("until",
                "Eine Serie läuft höchstens 16 Wochen ab dem ersten Termin, also bis spätestens Montag, 4. Jänner 2027."));
        assertThat(rules.requestViolation(start, start.plusSeconds(3600), SeriesRhythm.WEEKLY,
                LocalDate.of(2027, 1, 4), Instant.parse("2026-09-14T08:00:00Z"))).isNull();
    }

    @Test
    void theFirstOccurrenceMayStartRightNowAndOthersBeyondThirtyDays() {
        SeriesRules rules = new SeriesRules(new BookingProperties(5, 5, 2, 2, 240, 30, 60, 30, 16));
        Instant now = Instant.parse("2026-11-10T09:00:00Z");

        // Gleich jetzt ist nicht vergangen; ob der Vorlauf reicht, sagt der Status des Termins
        assertThat(rules.requestViolation(now, now.plusSeconds(3600), SeriesRhythm.WEEKLY,
                LocalDate.of(2027, 3, 1), now)).isNull();
        // Genau 30 Tage voraus geht noch, eine Sekunde später nicht mehr
        Instant thirtyDays = Instant.parse("2026-12-10T09:00:00Z");
        assertThat(rules.requestViolation(thirtyDays, thirtyDays.plusSeconds(3600), SeriesRhythm.WEEKLY,
                LocalDate.of(2026, 12, 17), now)).isNull();
        assertThat(rules.requestViolation(thirtyDays, thirtyDays.plusSeconds(3600), SeriesRhythm.WEEKLY,
                LocalDate.of(2026, 12, 17), now.minusSeconds(1)))
                .isEqualTo(new Violation("start", "Höchstens 30 Tage im Voraus buchbar."));
    }

    @Test
    void anotherParameterGivesAnotherLimit() {
        SeriesRules rules = new SeriesRules(new BookingProperties(5, 5, 2, 2, 240, 30, 60, 30, 4));
        Instant start = Instant.parse("2026-11-10T09:00:00Z");

        // 4 Wochen ab Dienstag, 10. November: bis Montag, 7. Dezember
        assertThat(rules.requestViolation(start, start.plusSeconds(3600), SeriesRhythm.WEEKLY,
                LocalDate.of(2026, 12, 8), Instant.parse("2026-11-09T08:00:00Z")))
                .isEqualTo(new Violation("until", "Eine Serie läuft höchstens 4 Wochen ab dem ersten Termin, also "
                        + "bis spätestens Montag, 7. Dezember 2026."));
    }

    /** Termine einer Woche nach der anderen; CHECKED_IN und COMPLETED mit Check-in wie in der Datenbank. */
    private static List<SeriesOccurrenceRow> rows(BookingStatus... statuses) {
        List<SeriesOccurrenceRow> rows = new ArrayList<>();
        Instant start = Instant.parse("2026-11-10T09:00:00Z");
        for (int i = 0; i < statuses.length; i++) {
            Instant at = start.plusSeconds(i * 7L * 24 * 3600);
            boolean checkedIn = statuses[i] == BookingStatus.CHECKED_IN || statuses[i] == BookingStatus.COMPLETED;
            rows.add(new SeriesOccurrenceRow((long) i + 1, at, statuses[i], checkedIn ? at.plusSeconds(60) : null));
        }
        return rows;
    }

    private static boolean twoNoShows(BookingStatus... statuses) {
        return SeriesRules.twoNoShowsInARow(rows(statuses));
    }

    @Test
    void twoReleasedInARowAmongTheDecidedOccurrences() {
        BookingStatus released = BookingStatus.RELEASED;
        BookingStatus completed = BookingStatus.COMPLETED;
        BookingStatus checkedIn = BookingStatus.CHECKED_IN;
        BookingStatus cancelled = BookingStatus.CANCELLED;
        BookingStatus reserved = BookingStatus.RESERVED;

        assertThat(twoNoShows(released, released, reserved, reserved)).isTrue();
        assertThat(twoNoShows(completed, released, released, reserved)).isTrue();
        // Stornierte ohne Check-in zählen nicht und unterbrechen nicht
        assertThat(twoNoShows(released, cancelled, released, reserved)).isTrue();
        assertThat(twoNoShows(released, cancelled, cancelled, reserved)).isFalse();
        // Ein Check-in dazwischen oder danach unterbricht die Folge
        assertThat(twoNoShows(released, completed, released, reserved)).isFalse();
        assertThat(twoNoShows(released, released, completed, reserved)).isFalse();
        assertThat(twoNoShows(released, released, checkedIn)).isFalse();
        // Eine einzige Freigabe reicht nicht; offene Reservierungen sind nicht entschieden
        assertThat(twoNoShows(released, reserved, reserved)).isFalse();
        assertThat(twoNoShows(reserved, reserved)).isFalse();
        assertThat(twoNoShows()).isFalse();
    }

    @Test
    void aCheckInBreaksTheStreakEvenIfTheOccurrenceWasCancelledAfterwards() {
        // Termin 2: eingecheckt, danach storniert (die Person oder die Verwaltung, solange er läuft, INT-26)
        List<SeriesOccurrenceRow> rows = new ArrayList<>(rows(BookingStatus.RELEASED, BookingStatus.CANCELLED,
                BookingStatus.RELEASED, BookingStatus.RESERVED));
        SeriesOccurrenceRow second = rows.get(1);
        rows.set(1, new SeriesOccurrenceRow(second.bookingId(), second.start(), BookingStatus.CANCELLED,
                second.start().plusSeconds(60)));

        assertThat(SeriesRules.twoNoShowsInARow(rows)).isFalse();
        // Erst zwei weitere Freigaben danach sind wieder zwei in Folge
        rows.set(3, new SeriesOccurrenceRow(4L, rows.get(3).start(), BookingStatus.RELEASED, null));
        assertThat(SeriesRules.twoNoShowsInARow(rows)).isTrue();
    }

    @Test
    void theEndOfASeriesLiesOnAFullMinute() {
        SeriesRules rules = new SeriesRules(new BookingProperties(5, 5, 2, 2, 240, 30, 60, 30, 16));
        Instant start = Instant.parse("2026-11-10T09:00:00Z");
        Instant now = Instant.parse("2026-11-09T08:00:00Z");
        LocalDate until = LocalDate.of(2026, 11, 24);

        // Sekunden prüft der gemeinsame Fall; hier Bruchteile einer Sekunde (JSON erlaubt „10:00:00.5Z“)
        assertThat(rules.requestViolation(start, start.plusSeconds(3600).plusMillis(500), SeriesRhythm.WEEKLY, until,
                now)).isEqualTo(new Violation("end", "Ende muss auf einer vollen Minute liegen."));
        assertThat(rules.requestViolation(start, start.plusSeconds(3660), SeriesRhythm.WEEKLY, until, now)).isNull();
        // Die Form wie bei POST /bookings geht vor: länger als 240 Minuten bleibt die Meldung zur Dauer
        assertThat(rules.requestViolation(start, start.plusSeconds(4 * 3600 + 30), SeriesRhythm.WEEKLY, until, now))
                .isEqualTo(new Violation("end", "Eine Buchung dauert höchstens 240 Minuten."));
    }
}
