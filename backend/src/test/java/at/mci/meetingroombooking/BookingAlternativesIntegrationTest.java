package at.mci.meetingroombooking;

import static org.assertj.core.api.Assertions.assertThat;

import at.mci.meetingroombooking.booking.Booking;
import at.mci.meetingroombooking.booking.BookingRepository;
import at.mci.meetingroombooking.config.DemoDataSeeder;
import at.mci.meetingroombooking.facility.AccessType;
import at.mci.meetingroombooking.facility.Floor;
import at.mci.meetingroombooking.facility.FloorRepository;
import at.mci.meetingroombooking.facility.Room;
import at.mci.meetingroombooking.facility.RoomRepository;
import at.mci.meetingroombooking.facility.TagRepository;
import at.mci.meetingroombooking.identity.LoginResponse;
import at.mci.meetingroombooking.identity.User;
import at.mci.meetingroombooking.identity.UserRepository;
import com.fasterxml.jackson.databind.JsonNode;
import java.time.Clock;
import java.time.DayOfWeek;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.time.temporal.TemporalAdjusters;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.test.web.client.TestRestTemplate;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.context.annotation.Primary;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.web.util.UriComponentsBuilder;

/**
 * Alternativvorschläge gegen PostgreSQL mit den Demo-Daten (INT-25, Profil {@code dev}, {@link DemoDataSeeder}): je
 * Kategorie ein Fall mit den Räumen des Seeds, das native SQL samt Öffnungszeiten, Tags und Belegung, die 409 von
 * {@code POST /bookings} mit {@code alternatives} und die Antwortzeit unter 300 ms (Linear INT-25, Kriterium 3).
 *
 * <p>Die Uhr des Dienstes steht auf einem Montag mindestens eine Woche voraus um 08:00 (Wien); der Seeder legt seine
 * Buchungen rund um den echten heutigen Tag an, an diesem Montag ist also alles frei, bis ein Test etwas bucht.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@ActiveProfiles("dev")
@Import(TestcontainersConfiguration.class)
class BookingAlternativesIntegrationTest {

    private static final ZoneId VIENNA = ZoneId.of("Europe/Vienna");
    private static final LocalDate MONDAY = LocalDate.now(VIENNA).plusDays(7)
            .with(TemporalAdjusters.next(DayOfWeek.MONDAY));
    private static final Instant NOW = MONDAY.atTime(8, 0).atZone(VIENNA).toInstant();
    private static final String LENA = "lena@demo.mci.local";
    private static final String MAX = "max@demo.mci.local";
    private static final String SARA = "sara@demo.mci.local";

    @TestConfiguration(proxyBeanMethods = false)
    static class Config {

        @Bean
        @Primary
        Clock fixedClock() {
            return Clock.fixed(NOW, ZoneOffset.UTC);
        }
    }

    @Autowired TestRestTemplate rest;
    @Autowired RoomRepository rooms;
    @Autowired FloorRepository floors;
    @Autowired TagRepository tags;
    @Autowired UserRepository users;
    @Autowired BookingRepository bookings;

    private final List<Long> createdBookings = new ArrayList<>();
    private final List<Long> createdRooms = new ArrayList<>();

    @AfterEach
    void removeWhatTheTestAdded() {
        // Erst die Buchungen (Fremdschlüssel RESTRICT), dann die Räume; Status-Events entstehen hier keine, weil die
        // Tests nur über das Repository buchen und POST /bookings in den Tests scheitert
        bookings.deleteAllById(createdBookings);
        rooms.deleteAllById(createdRooms);
        createdBookings.clear();
        createdRooms.clear();
    }

    private static Instant at(int hour, int minute) {
        return MONDAY.atTime(hour, minute).atZone(VIENNA).toInstant();
    }

    private Room room(String name) {
        return rooms.findAllWithDetails().stream().filter(room -> room.getName().equals(name)).findFirst()
                .orElseThrow(() -> new AssertionError("Raum aus dem Seed fehlt: " + name));
    }

    private User user(String email) {
        return users.findByEmailIgnoreCase(email).orElseThrow();
    }

    private String token(String email) {
        return rest.postForEntity("/api/v1/auth/login", Map.of("email", email, "password",
                DemoDataSeeder.DEMO_PASSWORD), LoginResponse.class).getBody().accessToken();
    }

    private static String inBuildingOf(Room room) {
        return "building:" + room.getFloor().getBuilding().getId();
    }

    /** Reservierung ohne Regelprüfung, wie eine Buchung einer anderen Person. */
    private void reserved(Room room, String email, Instant start, Instant end) {
        Booking booking = bookings.save(new Booking(room, user(email), start, end, start.plus(Duration.ofMinutes(5))));
        createdBookings.add(booking.getId());
    }

    private ResponseEntity<JsonNode> alternatives(String token, Room room, Instant start, Instant end,
            String location) {
        HttpHeaders headers = new HttpHeaders();
        headers.setBearerAuth(token);
        if (location != null) {
            headers.set("X-Simulated-Location", location);
        }
        String path = UriComponentsBuilder.fromPath("/api/v1/bookings/alternatives")
                .queryParam("roomId", room.getId()).queryParam("start", start.toString())
                .queryParam("end", end.toString()).toUriString();
        return rest.exchange(path, HttpMethod.GET, new HttpEntity<>(headers), JsonNode.class);
    }

    private static List<String> times(JsonNode options) {
        List<String> times = new ArrayList<>();
        options.forEach(option -> times.add(option.path("start").asText() + "/" + option.path("end").asText()));
        return times;
    }

    private static String time(int fromHour, int toHour) {
        return at(fromHour, 0) + "/" + at(toHour, 0);
    }

    private static List<String> names(JsonNode options) {
        List<String> names = new ArrayList<>();
        options.forEach(option -> names.add(option.path("roomName").asText()));
        return names;
    }

    /** {@code missingTags} je Vorschlag, als Text („Whiteboard“, „Beamer, Whiteboard“, „“ ohne). */
    private static List<String> missingTags(JsonNode options) {
        List<String> missing = new ArrayList<>();
        options.forEach(option -> {
            List<String> tags = new ArrayList<>();
            option.path("missingTags").forEach(tag -> tags.add(tag.asText()));
            missing.add(String.join(", ", tags));
        });
        return missing;
    }

    @Test
    void sameRoomOffersTheNearestFreeWindowsOfTheSameDuration() {
        Room room = room("I-0.12 Besprechung");
        reserved(room, MAX, at(10, 0), at(11, 0));

        ResponseEntity<JsonNode> response = alternatives(token(LENA), room, at(10, 0), at(11, 0), inBuildingOf(room));

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.OK);
        // 08:00 plus 2 Minuten Gehzeit: ab 08:15; nächstgelegen ohne Überschneidung 09:00, 11:00, dann 12:00
        assertThat(times(response.getBody().path("sameRoom")))
                .containsExactly(time(9, 10), time(11, 12), time(12, 13));
    }

    @Test
    void otherRoomsHaveTheTagsAndSimilarSeatsSortedByWalkingTime() {
        Room wished = room("IV-1.02 Besprechung");
        reserved(wished, MAX, at(10, 0), at(11, 0));
        String token = token(LENA);

        // Im Seed hat nur IV-1.06 im MCI IV ein Whiteboard und 4 bis 8 Plätze
        JsonNode body = alternatives(token, wished, at(10, 0), at(11, 0), inBuildingOf(wished)).getBody();
        assertThat(names(body.path("otherRooms"))).containsExactly("IV-1.06 Projektraum");
        assertThat(body.path("otherRooms").get(0).path("buildingName").asText()).isEqualTo("MCI IV");
        assertThat(body.path("otherRooms").get(0).path("seats").asInt()).isEqualTo(8);
        assertThat(body.path("otherRooms").get(0).path("walkMinutes").asInt()).isEqualTo(5);
        assertThat(body.path("otherRooms").get(0).path("start").asText()).isEqualTo(at(10, 0).toString());

        // Ein zweiter passender Raum mit 1 Minute Gehzeit steht davor; belegt fällt er weg
        Floor ground = floors.findAllSorted().stream().filter(floor -> floor.getLevel() == 0
                && floor.getBuilding().getName().equals("MCI IV")).findFirst().orElseThrow();
        Room near = new Room(ground, "IV-0.99 Testraum", 7, AccessType.OPEN);
        near.setWalkMinutes(1);
        near.getTags().add(tags.findAll().stream().filter(tag -> tag.getName().equals("Whiteboard")).findFirst()
                .orElseThrow());
        near = rooms.save(near);
        createdRooms.add(near.getId());
        assertThat(names(alternatives(token, wished, at(10, 0), at(11, 0), inBuildingOf(wished)).getBody()
                .path("otherRooms"))).containsExactly("IV-0.99 Testraum", "IV-1.06 Projektraum");

        reserved(near, MAX, at(10, 30), at(11, 30));
        assertThat(names(alternatives(token, wished, at(10, 0), at(11, 0), inBuildingOf(wished)).getBody()
                .path("otherRooms"))).containsExactly("IV-1.06 Projektraum");
    }

    @Test
    void largerRoomsAreInTheSameBuildingSmallestFirstAndRespectTheStudentFlag() {
        Room fokus = room("I-1.10 Fokus");
        reserved(fokus, MAX, at(10, 0), at(11, 0));

        JsonNode staff = alternatives(token(LENA), fokus, at(10, 0), at(11, 0), inBuildingOf(fokus)).getBody();
        assertThat(names(staff.path("largerRooms")))
                .containsExactly("I-0.12 Besprechung", "I-1.04 Meeting", "I-0.15 Projektraum");
        assertThat(staff.path("otherRooms")).isEmpty();

        // Sara (Student) bekommt nur Räume mit Student-Flag: ohne I-1.04 und I-2.01
        JsonNode student = alternatives(token(SARA), fokus, at(10, 0), at(11, 0), inBuildingOf(fokus)).getBody();
        assertThat(names(student.path("largerRooms"))).containsExactly("I-0.12 Besprechung", "I-0.15 Projektraum");
    }

    @Test
    void largerRoomsAlsoHaveOneOrTwoSeatsMoreWithoutTheTagsAndNameWhatIsMissing() {
        // I-0.12 hat 6 Plätze und ein Whiteboard; I-1.04 hat 8 Plätze, aber kein Whiteboard: nicht ähnlich (b),
        // also ein größerer Raum (c), mit dem fehlenden Tag
        Room wished = room("I-0.12 Besprechung");
        reserved(wished, MAX, at(10, 0), at(11, 0));

        JsonNode body = alternatives(token(LENA), wished, at(10, 0), at(11, 0), inBuildingOf(wished)).getBody();

        assertThat(body.path("otherRooms")).isEmpty();
        assertThat(names(body.path("largerRooms")))
                .containsExactly("I-1.04 Meeting", "I-0.15 Projektraum", "I-2.01 Konferenz");
        assertThat(missingTags(body.path("largerRooms"))).containsExactly("Whiteboard", "", "");
    }

    @Test
    void conflictOfPostBookingsCarriesTheAlternatives() {
        Room room = room("III-0.05 Gruppenraum");
        reserved(room, MAX, at(10, 0), at(11, 0));
        HttpHeaders headers = new HttpHeaders();
        headers.setBearerAuth(token(LENA));
        headers.set("X-Simulated-Location", inBuildingOf(room));

        ResponseEntity<JsonNode> response = rest.exchange("/api/v1/bookings", HttpMethod.POST, new HttpEntity<>(
                Map.of("roomId", room.getId(), "start", at(10, 0).toString(), "end", at(11, 0).toString()), headers),
                JsonNode.class);

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.CONFLICT);
        JsonNode body = response.getBody();
        assertThat(body.path("code").asText()).isEqualTo("ROOM_TAKEN");
        JsonNode alternatives = body.path("alternatives");
        assertThat(times(alternatives.path("sameRoom"))).containsExactly(time(9, 10), time(11, 12), time(12, 13));
        assertThat(alternatives.path("otherRooms")).isEmpty();
        assertThat(names(alternatives.path("largerRooms")))
                .containsExactly("III-0.02 Besprechung", "III-1.11 Workshop");
        // III-0.02 hat nur Videokonferenz: das Whiteboard des Wunschraums fehlt dort
        assertThat(missingTags(alternatives.path("largerRooms"))).containsExactly("Whiteboard", "");
        // Dasselbe wie die Vorschau
        assertThat(alternatives(token(LENA), room, at(10, 0), at(11, 0), inBuildingOf(room)).getBody())
                .isEqualTo(alternatives);
    }

    @Test
    void limitConflictCarriesOtherTimesLikeThePreviewButNoOtherRooms() {
        reserved(room("I-0.12 Besprechung"), LENA, at(10, 0), at(11, 0));
        reserved(room("I-0.15 Projektraum"), LENA, at(10, 0), at(11, 0));
        Room fokus = room("I-1.10 Fokus");
        HttpHeaders headers = new HttpHeaders();
        String token = token(LENA);
        headers.setBearerAuth(token);

        ResponseEntity<JsonNode> response = rest.exchange("/api/v1/bookings", HttpMethod.POST, new HttpEntity<>(
                Map.of("roomId", fokus.getId(), "start", at(10, 0).toString(), "end", at(11, 0).toString()), headers),
                JsonNode.class);
        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.CONFLICT);
        assertThat(response.getBody().path("code").asText()).isEqualTo("LIMIT_REACHED");

        // Ohne Header gilt remote: dieselbe Vorschau wie in der 409 (Linear: „Bei 409 Conflict …“)
        JsonNode body = alternatives(token, fokus, at(10, 0), at(11, 0), null).getBody();
        assertThat(response.getBody().path("alternatives")).isEqualTo(body);
        assertThat(body.path("otherRooms")).isEmpty();
        assertThat(body.path("largerRooms")).isEmpty();
        // Andere Zeiten ohne Überschneidung mit den beiden eigenen Buchungen gibt es
        assertThat(times(body.path("sameRoom"))).containsExactly(time(9, 10), time(11, 12), time(12, 13));
    }

    @Test
    void notInTheMciNetworkSuggestionsStartSixtyMinutesFromNow() {
        Room room = room("I-0.12 Besprechung");
        reserved(room, MAX, at(9, 0), at(10, 0));

        // 08:00 plus 60 Minuten: frühestens 09:00, das ist belegt; also ab 10:00
        JsonNode body = alternatives(token(LENA), room, at(9, 0), at(10, 0), "remote").getBody();
        assertThat(times(body.path("sameRoom"))).containsExactly(time(10, 11), time(11, 12), time(12, 13));
    }

    @Test
    void parametersAreCheckedAndInvisibleRoomsAreNotFound() {
        String token = token(SARA);
        HttpHeaders headers = new HttpHeaders();
        headers.setBearerAuth(token);
        ResponseEntity<JsonNode> missing = rest.exchange("/api/v1/bookings/alternatives?start=" + at(10, 0),
                HttpMethod.GET, new HttpEntity<>(headers), JsonNode.class);
        assertThat(missing.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(missing.getBody().path("errors").path("roomId").asText()).isEqualTo("Raum fehlt.");

        // I-1.04 hat kein Student-Flag: für Sara wie beim Buchen 404
        assertThat(alternatives(token, room("I-1.04 Meeting"), at(10, 0), at(11, 0), null).getStatusCode())
                .isEqualTo(HttpStatus.NOT_FOUND);
        assertThat(alternatives(token, room("I-0.12 Besprechung"), at(10, 0), at(10, 0), null).getBody()
                .path("errors").path("end").asText()).isEqualTo("Ende muss nach dem Beginn liegen.");
    }

    @Test
    void answersWithinThreeHundredMillisecondsOnTheSeed() {
        Room room = room("I-1.10 Fokus");
        reserved(room, MAX, at(10, 0), at(11, 0));
        String token = token(LENA);
        // Einmal warm laufen lassen (Klassen laden, Verbindungen, Abfragepläne)
        assertThat(alternatives(token, room, at(10, 0), at(11, 0), inBuildingOf(room)).getStatusCode())
                .isEqualTo(HttpStatus.OK);

        long slowest = 0;
        for (int i = 0; i < 10; i++) {
            long started = System.nanoTime();
            ResponseEntity<JsonNode> response = alternatives(token, room, at(10, 0), at(11, 0), inBuildingOf(room));
            long millis = Duration.ofNanos(System.nanoTime() - started).toMillis();
            assertThat(response.getStatusCode()).isEqualTo(HttpStatus.OK);
            slowest = Math.max(slowest, millis);
        }
        LoggerFactory.getLogger(BookingAlternativesIntegrationTest.class)
                .info("GET /bookings/alternatives: langsamste von 10 Antworten {} ms", slowest);
        assertThat(slowest).as("langsamste von 10 Antworten in ms").isLessThan(300);
    }
}
