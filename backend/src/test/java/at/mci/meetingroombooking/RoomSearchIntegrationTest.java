package at.mci.meetingroombooking;

import static org.assertj.core.api.Assertions.assertThat;

import at.mci.meetingroombooking.booking.Booking;
import at.mci.meetingroombooking.booking.BookingRepository;
import at.mci.meetingroombooking.booking.BookingStatus;
import at.mci.meetingroombooking.booking.CheckinSource;
import at.mci.meetingroombooking.facility.AccessType;
import at.mci.meetingroombooking.facility.Building;
import at.mci.meetingroombooking.facility.BuildingRepository;
import at.mci.meetingroombooking.facility.Floor;
import at.mci.meetingroombooking.facility.FloorRepository;
import at.mci.meetingroombooking.facility.Room;
import at.mci.meetingroombooking.facility.RoomRepository;
import at.mci.meetingroombooking.facility.Tag;
import at.mci.meetingroombooking.facility.TagRepository;
import at.mci.meetingroombooking.identity.LoginResponse;
import at.mci.meetingroombooking.identity.Role;
import at.mci.meetingroombooking.identity.User;
import at.mci.meetingroombooking.identity.UserRepository;
import com.fasterxml.jackson.databind.JsonNode;
import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.client.TestRestTemplate;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;

/** INT-19: Raumsuche mit Filterkombinationen, berechnetem Status, Pagination und Sortierung. */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@Import(TestcontainersConfiguration.class)
class RoomSearchIntegrationTest {

    private static final String PASSWORD = "geheim123";
    /** Gewünschter Zeitraum der Zeitfilter-Tests: morgen, eine Stunde. */
    private static final Instant SLOT_START = Instant.now().plus(1, ChronoUnit.DAYS).truncatedTo(ChronoUnit.HOURS);
    private static final Instant SLOT_END = SLOT_START.plus(1, ChronoUnit.HOURS);

    @Autowired TestRestTemplate rest;
    @Autowired JdbcTemplate jdbc;
    @Autowired PasswordEncoder passwordEncoder;
    @Autowired UserRepository users;
    @Autowired BuildingRepository buildings;
    @Autowired FloorRepository floors;
    @Autowired RoomRepository rooms;
    @Autowired TagRepository tags;
    @Autowired BookingRepository bookings;

    private String admin;
    private String user;
    private String student;
    private User lena;
    private Building mciOne;
    private Building mciFour;
    private Tag beamer;
    private Tag whiteboard;
    /** MCI I, 6 Plätze, 2 Min, barrierefrei, Whiteboard, für Students. */
    private Room fokus;
    /** MCI I, 20 Plätze, 6 Min, barrierefrei, Beamer + Whiteboard. */
    private Room konferenz;
    /** MCI IV, 10 Plätze, 4 Min, nicht barrierefrei, Beamer. */
    private Room salon;
    /** MCI IV, 3 Plätze, 3 Min, nicht barrierefrei, keine Tags, für Students. */
    private Room nische;

    @BeforeEach
    void setUp() {
        clearDatabase();
        String hash = passwordEncoder.encode(PASSWORD);
        users.save(new User("Ada Admin", "ada@test.local", hash, Role.ADMIN));
        users.save(new User("Uwe User", "uwe@test.local", hash, Role.USER));
        users.save(new User("Stella Student", "stella@test.local", hash, Role.STUDENT));
        lena = users.save(new User("Lena Lehrende", "lena@test.local", hash, Role.USER));
        admin = tokenFor("ada@test.local");
        user = tokenFor("uwe@test.local");
        student = tokenFor("stella@test.local");

        beamer = tags.save(new Tag("Beamer", true));
        whiteboard = tags.save(new Tag("Whiteboard", true));
        mciOne = buildings.save(new Building("MCI I", null));
        mciFour = buildings.save(new Building("MCI IV", null));
        Floor one = floors.save(new Floor(mciOne, 0, "Erdgeschoss"));
        Floor four = floors.save(new Floor(mciFour, 0, "Erdgeschoss"));
        fokus = room(one, "Fokus", 6, 2, true, true, whiteboard);
        konferenz = room(one, "Konferenz", 20, 6, true, false, beamer, whiteboard);
        salon = room(four, "Salon", 10, 4, false, false, beamer);
        nische = room(four, "Nische", 3, 3, false, true);
    }

    @AfterEach
    void tearDown() {
        clearDatabase();
    }

    private void clearDatabase() {
        jdbc.execute("TRUNCATE booking, opening_hours, room_tag, room, floor, building, tag, app_user RESTART IDENTITY CASCADE");
    }

    // ---------- Hilfsmethoden ----------

    private Room room(Floor floor, String name, int seats, int walkMinutes, boolean accessible,
            boolean studentBookable, Tag... roomTags) {
        Room room = new Room(floor, name, seats, AccessType.OPEN);
        room.setWalkMinutes(walkMinutes);
        room.setAccessible(accessible);
        room.setStudentBookable(studentBookable);
        room.getTags().addAll(List.of(roomTags));
        return rooms.save(room);
    }

    private Booking booking(Room room, Instant start, Instant end) {
        return new Booking(room, lena, start, end, start.plus(Duration.ofMinutes(5)));
    }

    private Booking withStatus(Booking booking, BookingStatus status) {
        booking.setStatus(status);
        return booking;
    }

    private String tokenFor(String email) {
        return rest.postForEntity("/api/v1/auth/login", Map.of("email", email, "password", PASSWORD),
                LoginResponse.class).getBody().accessToken();
    }

    private ResponseEntity<JsonNode> get(String path, String token) {
        HttpHeaders headers = new HttpHeaders();
        headers.setBearerAuth(token);
        return rest.exchange(path, HttpMethod.GET, new HttpEntity<>(headers), JsonNode.class);
    }

    private JsonNode search(String query, String token) {
        ResponseEntity<JsonNode> response = get("/api/v1/rooms" + query, token);
        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.OK);
        return response.getBody();
    }

    private List<String> names(String query) {
        return names(search(query, user));
    }

    private static List<String> names(JsonNode page) {
        List<String> names = new ArrayList<>();
        page.get("content").forEach(node -> names.add(node.get("name").asText()));
        return names;
    }

    private static JsonNode byName(JsonNode page, String name) {
        for (JsonNode node : page.get("content")) {
            if (node.get("name").asText().equals(name)) {
                return node;
            }
        }
        throw new AssertionError("Raum nicht in der Antwort: " + name);
    }

    private static String slot(Instant from, Instant to) {
        return "from=" + from + "&to=" + to;
    }

    // ---------- Tests ----------

    @Test
    void listContainsStatusWalkMinutesAndPageInfoSortedByWalkTime() {
        JsonNode page = search("", user);

        assertThat(names(page)).containsExactly("Fokus", "Nische", "Salon", "Konferenz");
        assertThat(page.get("page").asInt()).isZero();
        assertThat(page.get("size").asInt()).isEqualTo(20);
        assertThat(page.get("totalElements").asLong()).isEqualTo(4);
        assertThat(page.get("totalPages").asInt()).isEqualTo(1);

        JsonNode first = page.get("content").get(0);
        assertThat(first.get("status").asText()).isEqualTo("FREE");
        assertThat(first.get("walkMinutes").asInt()).isEqualTo(2);
        assertThat(first.get("buildingName").asText()).isEqualTo("MCI I");
        assertThat(first.get("tags").get(0).get("name").asText()).isEqualTo("Whiteboard");
        assertThat(first.has("nextBooking")).isFalse();
        assertThat(first.has("keyboxPin")).isFalse();
    }

    @Test
    void statusIsComputedFromBookings() {
        Instant now = Instant.now();
        // belegt: eingecheckt und läuft
        Booking checkedIn = booking(konferenz, now.minus(Duration.ofMinutes(10)), now.plus(Duration.ofMinutes(50)));
        checkedIn.checkIn(now.minus(Duration.ofMinutes(8)), CheckinSource.APP);
        bookings.save(checkedIn);
        // reserviert: begonnen, Check-in-Frist läuft noch
        bookings.save(booking(salon, now.minus(Duration.ofMinutes(2)), now.plus(Duration.ofMinutes(58))));
        // frei: Frist seit 25 Minuten abgelaufen, Freigabe-Job noch nicht gelaufen
        bookings.save(booking(fokus, now.minus(Duration.ofMinutes(30)), now.plus(Duration.ofMinutes(30))));
        // frei: storniert
        bookings.save(withStatus(booking(nische, now.minus(Duration.ofMinutes(2)), now.plus(Duration.ofMinutes(58))),
                BookingStatus.CANCELLED));

        JsonNode page = search("", user);

        assertThat(byName(page, "Konferenz").get("status").asText()).isEqualTo("OCCUPIED");
        assertThat(byName(page, "Salon").get("status").asText()).isEqualTo("RESERVED");
        assertThat(byName(page, "Fokus").get("status").asText()).isEqualTo("FREE");
        assertThat(byName(page, "Nische").get("status").asText()).isEqualTo("FREE");
    }

    @Test
    void nextBookingIsTheEarliestActiveBookingAfterNow() {
        Instant now = Instant.now().truncatedTo(ChronoUnit.SECONDS);
        Booking current = booking(konferenz, now.minus(Duration.ofMinutes(10)), now.plus(Duration.ofMinutes(20)));
        current.checkIn(now.minus(Duration.ofMinutes(9)), CheckinSource.APP);
        bookings.save(current);
        Instant nextStart = now.plus(Duration.ofHours(2));
        bookings.save(booking(konferenz, now.plus(Duration.ofHours(5)), now.plus(Duration.ofHours(6))));
        bookings.save(booking(konferenz, nextStart, nextStart.plus(Duration.ofMinutes(90))));
        bookings.save(withStatus(booking(konferenz, now.plus(Duration.ofHours(1)), now.plus(Duration.ofMinutes(90))),
                BookingStatus.CANCELLED));

        JsonNode room = byName(search("", user), "Konferenz");

        assertThat(room.get("status").asText()).isEqualTo("OCCUPIED");
        assertThat(Instant.parse(room.get("nextBooking").get("start").asText())).isEqualTo(nextStart);
        assertThat(Instant.parse(room.get("nextBooking").get("end").asText()))
                .isEqualTo(nextStart.plus(Duration.ofMinutes(90)));
        assertThat(room.get("nextBooking").size()).isEqualTo(2);
    }

    /** INT-30: „Belegt bis …“ – die laufende Buchung, aus der „belegt“ bzw. „reserviert“ folgt. */
    @Test
    void currentBookingIsTheRunningBookingBehindTheStatus() {
        Instant now = Instant.now().truncatedTo(ChronoUnit.SECONDS);
        Booking occupied = booking(konferenz, now.minus(Duration.ofMinutes(10)), now.plus(Duration.ofMinutes(50)));
        occupied.checkIn(now.minus(Duration.ofMinutes(8)), CheckinSource.APP);
        bookings.save(occupied);
        bookings.save(booking(salon, now.minus(Duration.ofMinutes(2)), now.plus(Duration.ofMinutes(28))));
        // Frist abgelaufen: frei, also ohne laufende Buchung
        bookings.save(booking(fokus, now.minus(Duration.ofMinutes(30)), now.plus(Duration.ofMinutes(30))));

        JsonNode page = search("", user);

        JsonNode konferenzNow = byName(page, "Konferenz").get("currentBooking");
        assertThat(Instant.parse(konferenzNow.get("start").asText())).isEqualTo(now.minus(Duration.ofMinutes(10)));
        assertThat(Instant.parse(konferenzNow.get("end").asText())).isEqualTo(now.plus(Duration.ofMinutes(50)));
        assertThat(Instant.parse(byName(page, "Salon").get("currentBooking").get("end").asText()))
                .isEqualTo(now.plus(Duration.ofMinutes(28)));
        assertThat(byName(page, "Fokus").has("currentBooking")).isFalse();
        assertThat(byName(page, "Nische").has("currentBooking")).isFalse();
    }

    @Test
    void filtersByBuildingSeatsTagsAndAccessibility() {
        assertThat(names("?building=" + mciFour.getId())).containsExactly("Nische", "Salon");
        assertThat(names("?minSeats=10")).containsExactly("Salon", "Konferenz");
        assertThat(names("?tags=" + beamer.getId())).containsExactly("Salon", "Konferenz");
        assertThat(names("?tags=" + beamer.getId() + "," + whiteboard.getId())).containsExactly("Konferenz");
        assertThat(names("?accessible=true")).containsExactly("Fokus", "Konferenz");
        assertThat(names("?accessible=false")).hasSize(4);
    }

    @Test
    void filtersCanBeCombined() {
        assertThat(names("?building=" + mciOne.getId() + "&minSeats=10&accessible=true&tags=" + whiteboard.getId()))
                .containsExactly("Konferenz");
        assertThat(names("?building=" + mciFour.getId() + "&accessible=true")).isEmpty();
        assertThat(search("?building=" + mciFour.getId() + "&accessible=true", user).get("totalElements").asLong())
                .isZero();

        bookings.save(booking(konferenz, SLOT_START, SLOT_END));
        assertThat(names("?minSeats=10&" + slot(SLOT_START, SLOT_END))).containsExactly("Salon");
    }

    @Test
    void timeFilterHidesRoomsWithAnActiveBookingInTheInterval() {
        // überschneidet den Zeitraum
        bookings.save(booking(fokus, SLOT_START.plus(Duration.ofMinutes(30)), SLOT_END.plus(Duration.ofMinutes(30))));
        // grenzt nur an
        bookings.save(booking(konferenz, SLOT_END, SLOT_END.plus(Duration.ofHours(1))));
        // storniert
        bookings.save(withStatus(booking(salon, SLOT_START, SLOT_END), BookingStatus.CANCELLED));

        assertThat(names("?" + slot(SLOT_START, SLOT_END))).containsExactly("Nische", "Salon", "Konferenz");
        assertThat(names("?" + slot(SLOT_END, SLOT_END.plus(Duration.ofMinutes(15)))))
                .containsExactly("Nische", "Salon");
    }

    @Test
    void timeFilterIgnoresReservationsWithExpiredCheckinDeadline() {
        Instant now = Instant.now();
        bookings.save(booking(fokus, now.minus(Duration.ofMinutes(30)), now.plus(Duration.ofMinutes(60))));
        Booking running = booking(konferenz, now.minus(Duration.ofMinutes(30)), now.plus(Duration.ofMinutes(60)));
        running.checkIn(now.minus(Duration.ofMinutes(28)), CheckinSource.APP);
        bookings.save(running);

        assertThat(names("?" + slot(now, now.plus(Duration.ofMinutes(30)))))
                .containsExactly("Fokus", "Nische", "Salon");
    }

    @Test
    void studentsOnlyGetStudentBookableRooms() {
        assertThat(names(search("", student))).containsExactly("Fokus", "Nische");
        assertThat(names(search("?minSeats=10", student))).isEmpty();
        assertThat(names(search("?sort=seats,desc", student))).containsExactly("Fokus", "Nische");
    }

    @Test
    void inactiveRoomsAndBuildingsAreNotFound() {
        salon.setActive(false);
        rooms.save(salon);
        assertThat(names("")).containsExactly("Fokus", "Nische", "Konferenz");

        mciOne.setActive(false);
        buildings.save(mciOne);
        assertThat(names("")).containsExactly("Nische");
    }

    @Test
    void sortsByNameSeatsAndWalkTimeInBothDirections() {
        assertThat(names("?sort=name")).containsExactly("Fokus", "Konferenz", "Nische", "Salon");
        assertThat(names("?sort=name,desc")).containsExactly("Salon", "Nische", "Konferenz", "Fokus");
        assertThat(names("?sort=seats")).containsExactly("Nische", "Fokus", "Salon", "Konferenz");
        assertThat(names("?sort=seats,desc")).containsExactly("Konferenz", "Salon", "Fokus", "Nische");
        assertThat(names("?sort=walkMinutes,desc")).containsExactly("Konferenz", "Salon", "Nische", "Fokus");
    }

    @Test
    void resultsArePaginated() {
        JsonNode first = search("?sort=name&size=3", user);
        JsonNode second = search("?sort=name&size=3&page=1", user);
        JsonNode beyond = search("?sort=name&size=3&page=5", user);

        assertThat(names(first)).containsExactly("Fokus", "Konferenz", "Nische");
        assertThat(first.get("totalElements").asLong()).isEqualTo(4);
        assertThat(first.get("totalPages").asInt()).isEqualTo(2);
        assertThat(names(second)).containsExactly("Salon");
        assertThat(second.get("page").asInt()).isEqualTo(1);
        assertThat(second.get("totalElements").asLong()).isEqualTo(4);
        assertThat(names(beyond)).isEmpty();
        assertThat(beyond.get("totalElements").asLong()).isEqualTo(4);
        assertThat(beyond.get("totalPages").asInt()).isEqualTo(2);
    }

    @Test
    void invalidParametersAreRejectedWithFieldErrors() {
        Map<String, String> invalid = Map.of(
                "?from=" + SLOT_START, "to",
                "?to=" + SLOT_END, "from",
                "?" + slot(SLOT_END, SLOT_START), "to",
                "?minSeats=0", "minSeats",
                "?page=-1", "page",
                "?size=0", "size",
                "?size=101", "size",
                "?sort=preis", "sort",
                "?sort=name,quer", "sort");

        invalid.forEach((query, field) -> {
            ResponseEntity<JsonNode> response = get("/api/v1/rooms" + query, user);
            assertThat(response.getStatusCode()).as(query).isEqualTo(HttpStatus.BAD_REQUEST);
            assertThat(response.getBody().get("errors").has(field)).as(query).isTrue();
        });
        assertThat(get("/api/v1/rooms?from=morgen&to=" + SLOT_END, user).getStatusCode())
                .isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(get("/api/v1/rooms?tags=beamer", user).getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
    }

    @Test
    void singleRoomHasStatusAndAdminResponsesHaveNone() {
        Instant now = Instant.now();
        bookings.save(booking(salon, now.minus(Duration.ofMinutes(2)), now.plus(Duration.ofMinutes(58))));

        JsonNode single = get("/api/v1/rooms/" + salon.getId(), user).getBody();
        JsonNode adminList = get("/api/v1/admin/rooms", admin).getBody();

        assertThat(single.get("status").asText()).isEqualTo("RESERVED");
        assertThat(adminList).hasSize(4);
        assertThat(adminList.get(0).has("status")).isFalse();
        assertThat(adminList.get(0).has("nextBooking")).isFalse();
    }
}
