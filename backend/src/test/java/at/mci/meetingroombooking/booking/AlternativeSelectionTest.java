package at.mci.meetingroombooking.booking;

import static org.assertj.core.api.Assertions.assertThat;

import at.mci.meetingroombooking.booking.BookingAlternatives.RoomOption;
import at.mci.meetingroombooking.booking.BookingAlternatives.TimeOption;
import at.mci.meetingroombooking.identity.Role;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.IOException;
import java.io.InputStream;
import java.time.Instant;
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
 * Auswahl der Alternativvorschläge (INT-25) je Kategorie und je Regel, ohne Datenbank. Die Fälle stehen in
 * {@code src/test/resources/booking/alternatives-cases.json}; dieselbe Datei prüft im Frontend
 * {@code alternatives.backend.test.mjs} gegen beide Ersatz-Backends. Weicht dort eine Regel ab, fällt einer der Tests
 * um, nicht erst die Vorschau im Browser.
 */
class AlternativeSelectionTest {

    private static final String CASES = "/booking/alternatives-cases.json";
    private static final ObjectMapper JSON = new ObjectMapper();

    private static JsonNode document() throws IOException {
        try (InputStream in = AlternativeSelectionTest.class.getResourceAsStream(CASES)) {
            assertThat(in).as(CASES).isNotNull();
            return JSON.readTree(in);
        }
    }

    /** Regeln aus der Datei; Werte, die die Auswahl nicht braucht (Erinnerungen, Job), wie in application.yml. */
    private static BookingRules rules(JsonNode rules) {
        return new BookingRules(new BookingProperties(5, 5, 2, rules.path("maxParallelPerUser").asInt(),
                rules.path("maxDurationMinutes").asInt(), rules.path("maxAdvanceDays").asInt(),
                rules.path("minLeadMinutesRemote").asInt(), 30, 16));
    }

    static Stream<Arguments> cases() throws IOException {
        JsonNode document = document();
        return StreamSupport.stream(document.path("cases").spliterator(), false)
                .map(node -> Arguments.of(node.path("name").asText(), node, document));
    }

    private static TimeSlot slot(JsonNode node) {
        return new TimeSlot(Instant.parse(node.path("start").asText()), Instant.parse(node.path("end").asText()));
    }

    private static List<TimeSlot> slots(JsonNode array) {
        List<TimeSlot> slots = new ArrayList<>();
        array.forEach(node -> slots.add(slot(node)));
        return slots;
    }

    private static LocalTime time(JsonNode node) {
        return node.isNull() ? null : LocalTime.parse(node.asText());
    }

    /** Raum aus der Datei; {@code tagIds} verweisen auf {@code tagNames} des Dokuments. */
    private static CandidateRoom room(JsonNode node, JsonNode tagNames) {
        Map<Long, String> tags = new LinkedHashMap<>();
        node.path("tagIds").forEach(tag -> {
            assertThat(tagNames.has(tag.asText())).as("Tag " + tag + " in tagNames").isTrue();
            tags.put(tag.asLong(), tagNames.path(tag.asText()).asText());
        });
        return new CandidateRoom(node.path("id").asLong(), node.path("name").asText(), node.path("buildingId").asLong(),
                node.path("buildingName").asText(), node.path("seats").asInt(), node.path("walkMinutes").asInt(),
                node.path("active").asBoolean(), node.path("studentBookable").asBoolean(), tags,
                time(node.path("open")), time(node.path("close")), slots(node.path("busy")));
    }

    private static List<Long> ids(JsonNode array) {
        List<Long> ids = new ArrayList<>();
        array.forEach(id -> ids.add(id.asLong()));
        return ids;
    }

    @ParameterizedTest(name = "{0}")
    @MethodSource("cases")
    void selectsLikeTheSharedCases(String name, JsonNode node, JsonNode document) {
        JsonNode rules = document.path("rules");
        List<CandidateRoom> rooms = new ArrayList<>();
        node.path("rooms").forEach(room -> rooms.add(room(room, document.path("tagNames"))));
        TimeSlot wish = slot(node.path("wish"));
        AlternativeSelection.Request request = new AlternativeSelection.Request(
                node.path("wish").path("roomId").asLong(), wish, Instant.parse(node.path("now").asText()), Role.valueOf(node.path("role").asText()),
                SimulatedLocation.parse(node.path("location").asText()), rooms, slots(node.path("own")));

        BookingAlternatives result = new AlternativeSelection(rules(rules)).select(request);

        JsonNode expected = node.path("expected");
        assertThat(result.sameRoom()).as("sameRoom").map(option -> new TimeSlot(option.start(), option.end()))
                .containsExactlyElementsOf(slots(expected.path("sameRoom")));
        assertThat(result.otherRooms()).as("otherRooms").map(RoomOption::roomId)
                .containsExactlyElementsOf(ids(expected.path("otherRooms")));
        assertThat(result.largerRooms()).as("largerRooms").map(RoomOption::roomId)
                .containsExactlyElementsOf(ids(expected.path("largerRooms")));
        // Vorschläge für andere Räume gelten zur Wunschzeit
        Stream.concat(result.otherRooms().stream(), result.largerRooms().stream()).forEach(option -> {
            assertThat(option.start()).isEqualTo(wish.start());
            assertThat(option.end()).isEqualTo(wish.end());
        });
        // Fehlende Tags je vorgeschlagenem Raum, wo der Fall sie nennt (vollständig für alle Räume)
        if (expected.has("missingTags")) {
            Map<String, List<String>> missing = new LinkedHashMap<>();
            Stream.concat(result.otherRooms().stream(), result.largerRooms().stream())
                    .forEach(option -> missing.put(String.valueOf(option.roomId()), option.missingTags()));
            Map<String, List<String>> want = new LinkedHashMap<>();
            expected.path("missingTags").properties().forEach(entry -> {
                List<String> tags = new ArrayList<>();
                entry.getValue().forEach(tag -> tags.add(tag.asText()));
                want.put(entry.getKey(), tags);
            });
            assertThat(missing).as("missingTags").containsExactlyInAnyOrderEntriesOf(want);
        }
    }

    @Test
    void sharedCasesCoverEveryCategoryAndRule() throws IOException {
        List<String> names = new ArrayList<>();
        document().path("cases").forEach(node -> names.add(node.path("name").asText()));
        for (String topic : List.of("(a) gleicher Raum", "(b) anderer Raum", "(c) größerer Raum", "Öffnungszeit",
                "Student-Flag", "aktive Räume", "Limit", "30 Tage", "Vorlauf", "MCI-Netz", "Zeitumstellung",
                "Wunschzeit selbst", "fehlende Tags")) {
            assertThat(names).as(topic).anyMatch(name -> name.contains(topic));
        }
    }

    @Test
    void roomOptionsCarryNameBuildingSeatsAndWalkingTime() throws IOException {
        JsonNode document = document();
        JsonNode node = StreamSupport.stream(document.path("cases").spliterator(), false)
                .filter(candidate -> candidate.path("name").asText().startsWith("(b)")).findFirst().orElseThrow();
        List<CandidateRoom> rooms = new ArrayList<>();
        node.path("rooms").forEach(room -> rooms.add(room(room, document.path("tagNames"))));
        TimeSlot wish = slot(node.path("wish"));

        BookingAlternatives result = new AlternativeSelection(rules(document.path("rules"))).select(
                new AlternativeSelection.Request(10, wish, Instant.parse(node.path("now").asText()), Role.USER,
                        SimulatedLocation.inBuilding(4), rooms, List.of()));

        assertThat(result.otherRooms().get(0)).isEqualTo(new RoomOption(12L, "IV-1.09 Klein", "MCI IV", 4, 1,
                List.of(), wish.start(), wish.end()));
        assertThat(result.sameRoom()).first().isEqualTo(new TimeOption(Instant.parse("2026-11-09T07:00:00Z"),
                Instant.parse("2026-11-09T08:00:00Z")));
    }

    @Test
    void withoutTheWishedRoomThereAreNoSuggestions() throws IOException {
        BookingAlternatives result = new AlternativeSelection(rules(document().path("rules"))).select(
                new AlternativeSelection.Request(99, new TimeSlot(Instant.parse("2026-11-09T09:00:00Z"),
                        Instant.parse("2026-11-09T10:00:00Z")), Instant.parse("2026-11-09T05:00:00Z"), Role.USER,
                        SimulatedLocation.REMOTE, List.of(), List.of()));

        assertThat(result).isEqualTo(BookingAlternatives.NONE);
    }
}
