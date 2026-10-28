package at.mci.meetingroombooking;

import static org.assertj.core.api.Assertions.assertThat;

import at.mci.meetingroombooking.booking.Booking;
import at.mci.meetingroombooking.booking.BookingCancelled;
import at.mci.meetingroombooking.booking.BookingCompleted;
import at.mci.meetingroombooking.booking.BookingRepository;
import at.mci.meetingroombooking.booking.BookingStatus;
import at.mci.meetingroombooking.booking.CheckinSource;
import at.mci.meetingroombooking.config.SecretCipher;
import at.mci.meetingroombooking.facility.AccessType;
import at.mci.meetingroombooking.facility.Building;
import at.mci.meetingroombooking.facility.BuildingRepository;
import at.mci.meetingroombooking.facility.Floor;
import at.mci.meetingroombooking.facility.FloorRepository;
import at.mci.meetingroombooking.facility.Room;
import at.mci.meetingroombooking.facility.RoomRepository;
import at.mci.meetingroombooking.identity.LoginResponse;
import at.mci.meetingroombooking.identity.Role;
import at.mci.meetingroombooking.identity.User;
import at.mci.meetingroombooking.identity.UserRepository;
import at.mci.meetingroombooking.roomstate.RoomStateEventRepository;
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
import java.util.concurrent.CopyOnWriteArrayList;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.test.web.client.TestRestTemplate;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.context.annotation.Primary;
import org.springframework.context.event.EventListener;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.crypto.password.PasswordEncoder;

/** INT-26: Meine Buchungen, Stornieren, vorzeitiges Auschecken, Admin-Buchungsliste. */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@Import(TestcontainersConfiguration.class)
class BookingManagementIntegrationTest {

    private static final String PASSWORD = "geheim123";
    private static final ZoneId VIENNA = ZoneId.of("Europe/Vienna");
    /** Ein Montag in der Zukunft; die Uhr des Services steht dort auf 08:00 Ortszeit. */
    private static final LocalDate MONDAY = LocalDate.now(VIENNA).plusDays(7)
            .with(TemporalAdjusters.next(DayOfWeek.MONDAY));
    private static final Instant NOW = MONDAY.atTime(8, 0).atZone(VIENNA).toInstant();

    @TestConfiguration(proxyBeanMethods = false)
    static class Config {

        @Bean
        @Primary
        Clock fixedClock() {
            return Clock.fixed(NOW, ZoneOffset.UTC);
        }

        @Bean
        EventRecorder eventRecorder() {
            return new EventRecorder();
        }
    }

    static class EventRecorder {

        final List<Object> events = new CopyOnWriteArrayList<>();

        @EventListener
        public void on(BookingCancelled event) {
            events.add(event);
        }

        @EventListener
        public void on(BookingCompleted event) {
            events.add(event);
        }
    }

    @Autowired TestRestTemplate rest;
    @Autowired BuildingRepository buildings;
    @Autowired FloorRepository floors;
    @Autowired RoomRepository rooms;
    @Autowired UserRepository users;
    @Autowired BookingRepository bookings;
    @Autowired PasswordEncoder passwordEncoder;
    @Autowired EventRecorder recorder;
    @Autowired RoomStateEventRepository roomStateEvents;
    @Autowired SecretCipher cipher;

    private Room keyboxRoom;
    private Room openRoom;
    private User uwe;
    private User lena;

    @BeforeEach
    void setUp() {
        recorder.events.clear();
        String hash = passwordEncoder.encode(PASSWORD);
        uwe = users.save(new User("Uwe User", "uwe@test.local", hash, Role.USER));
        lena = users.save(new User("Lena Lehrende", "lena@test.local", hash, Role.USER));
        users.save(new User("Anna Admin", "anna@test.local", hash, Role.ADMIN));

        Building building = buildings.save(new Building("Testgebäude", "Teststraße 1"));
        Floor floor = floors.save(new Floor(building, 1, "1. Obergeschoss"));
        keyboxRoom = new Room(floor, "1.01 Schlüsselraum", 6, AccessType.KEYBOX);
        keyboxRoom.setKeyboxPinEncrypted(cipher.encrypt("4711"));
        keyboxRoom.setKeyPickupInfo("Box links neben der Tür");
        keyboxRoom.setWalkMinutes(4);
        keyboxRoom = rooms.save(keyboxRoom);
        openRoom = rooms.save(new Room(floor, "1.02 Offen", 8, AccessType.OPEN));
    }

    @AfterEach
    void tearDown() {
        // Storno und Auschecken schreiben Status-Events (INT-30); sie verweisen auf den Raum
        roomStateEvents.deleteAll();
        bookings.deleteAll();
        rooms.deleteAll();
        floors.deleteAll();
        buildings.deleteAll();
        users.deleteAll();
    }

    private static Instant at(int hour, int minute) {
        return MONDAY.atTime(hour, minute).atZone(VIENNA).toInstant();
    }

    private String tokenFor(String email) {
        return rest.postForEntity("/api/v1/auth/login", Map.of("email", email, "password", PASSWORD),
                LoginResponse.class).getBody().accessToken();
    }

    private ResponseEntity<JsonNode> call(HttpMethod method, String url, String token) {
        HttpHeaders headers = new HttpHeaders();
        if (token != null) {
            headers.setBearerAuth(token);
        }
        return rest.exchange(url, method, new HttpEntity<>(headers), JsonNode.class);
    }

    private Booking stored(Room room, User user, Instant start, Instant end, BookingStatus status) {
        Booking booking = new Booking(room, user, start, end, start.plus(Duration.ofMinutes(5)));
        booking.setStatus(status);
        return bookings.saveAndFlush(booking);
    }

    private Booking checkedIn(Room room, User user, Instant start, Instant end) {
        Booking booking = new Booking(room, user, start, end, start.plus(Duration.ofMinutes(5)));
        booking.checkIn(start.plus(Duration.ofMinutes(2)), CheckinSource.APP);
        return bookings.saveAndFlush(booking);
    }

    private BookingStatus statusOf(Booking booking) {
        return bookings.findById(booking.getId()).orElseThrow().getStatus();
    }

    private static void assertInvalidStatus(ResponseEntity<JsonNode> response) {
        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.CONFLICT);
        assertThat(response.getBody().path("code").asText()).isEqualTo("INVALID_STATUS");
    }

    private static List<Long> ids(JsonNode array) {
        List<Long> result = new ArrayList<>();
        array.forEach(node -> result.add(node.get("id").asLong()));
        return result;
    }

    // ---------- GET /bookings/me ----------

    @Test
    void myBookingsListPastRunningAndFutureWithRoomAndAccessInfo() {
        Booking past = stored(keyboxRoom, uwe, at(7, 0), at(7, 30), BookingStatus.COMPLETED);
        Booking running = checkedIn(keyboxRoom, uwe, at(7, 45), at(9, 0));
        Booking future = stored(openRoom, uwe, at(10, 0), at(11, 0), BookingStatus.RESERVED);
        stored(keyboxRoom, lena, at(10, 0), at(11, 0), BookingStatus.RESERVED);

        ResponseEntity<JsonNode> response = call(HttpMethod.GET, "/api/v1/bookings/me", tokenFor("uwe@test.local"));

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.OK);
        JsonNode body = response.getBody();
        assertThat(ids(body)).containsExactly(past.getId(), running.getId(), future.getId());

        JsonNode current = body.get(1);
        assertThat(current.get("roomId").asLong()).isEqualTo(keyboxRoom.getId());
        assertThat(current.get("roomName").asText()).isEqualTo("1.01 Schlüsselraum");
        assertThat(current.get("floorName").asText()).isEqualTo("1. Obergeschoss");
        assertThat(current.get("buildingName").asText()).isEqualTo("Testgebäude");
        assertThat(current.get("walkMinutes").asInt()).isEqualTo(4);
        assertThat(current.get("status").asText()).isEqualTo("CHECKED_IN");
        assertThat(current.get("start").asText()).isEqualTo(at(7, 45).toString());
        assertThat(current.get("end").asText()).isEqualTo(at(9, 0).toString());
        assertThat(current.get("checkedInAt").asText()).isEqualTo(at(7, 47).toString());
        assertThat(current.path("access").path("type").asText()).isEqualTo("KEYBOX");
        assertThat(current.path("access").path("code").asText()).isEqualTo("4711");
        assertThat(current.path("access").path("keyPickupInfo").asText()).isEqualTo("Box links neben der Tür");

        // abgeschlossene Buchung: Abholhinweis ja, Boxcode nein
        assertThat(body.get(0).path("access").has("code")).isFalse();
        assertThat(body.get(0).path("access").path("keyPickupInfo").asText()).isEqualTo("Box links neben der Tür");
        assertThat(body.get(2).path("access").path("type").asText()).isEqualTo("OPEN");
        assertThat(body.get(2).path("access").has("code")).isFalse();
        assertThat(body.get(2).has("checkedInAt")).isFalse();
    }

    @Test
    void myBookingsCanBeFilteredByTimeRange() {
        stored(keyboxRoom, uwe, at(7, 0), at(7, 30), BookingStatus.COMPLETED);
        Booking running = checkedIn(keyboxRoom, uwe, at(7, 45), at(9, 0));
        Booking future = stored(openRoom, uwe, at(10, 0), at(11, 0), BookingStatus.RESERVED);
        String token = tokenFor("uwe@test.local");

        assertThat(ids(call(HttpMethod.GET, "/api/v1/bookings/me?from=" + NOW, token).getBody()))
                .containsExactly(running.getId(), future.getId());
        // angrenzend zählt nicht: Ende 09:00 bei from=09:00
        assertThat(ids(call(HttpMethod.GET, "/api/v1/bookings/me?from=" + at(9, 0) + "&to=" + at(10, 30), token)
                .getBody())).containsExactly(future.getId());

        ResponseEntity<JsonNode> invalid = call(HttpMethod.GET, "/api/v1/bookings/me?from=" + NOW + "&to=" + NOW, token);
        assertThat(invalid.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(invalid.getBody().path("errors").has("to")).isTrue();
        assertThat(call(HttpMethod.GET, "/api/v1/bookings/me", null).getStatusCode())
                .isEqualTo(HttpStatus.UNAUTHORIZED);
    }

    @Test
    void codeIsHiddenOnceReservationExpired() {
        // Frist 07:35 abgelaufen, Freigabe-Job noch nicht gelaufen
        stored(keyboxRoom, uwe, at(7, 30), at(9, 0), BookingStatus.RESERVED);

        JsonNode body = call(HttpMethod.GET, "/api/v1/bookings/me", tokenFor("uwe@test.local")).getBody();

        assertThat(body.get(0).path("access").has("code")).isFalse();
    }

    // ---------- DELETE /bookings/{id} ----------

    @Test
    void ownReservedBookingCanBeCancelledAndRoomIsFreeAgain() {
        Booking booking = stored(openRoom, uwe, at(10, 0), at(11, 0), BookingStatus.RESERVED);

        ResponseEntity<JsonNode> response = call(HttpMethod.DELETE, "/api/v1/bookings/" + booking.getId(),
                tokenFor("uwe@test.local"));

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.NO_CONTENT);
        assertThat(statusOf(booking)).isEqualTo(BookingStatus.CANCELLED);
        assertThat(recorder.events).containsExactly(new BookingCancelled(booking.getId(), openRoom.getId(),
                uwe.getId(), at(10, 0), at(11, 0), uwe.getId()));
        // Exclusion Constraint greift nicht mehr
        stored(openRoom, lena, at(10, 0), at(11, 0), BookingStatus.RESERVED);
    }

    @Test
    void runningCheckedInBookingCanBeCancelled() {
        Booking booking = checkedIn(openRoom, uwe, at(7, 45), at(9, 0));

        assertThat(call(HttpMethod.DELETE, "/api/v1/bookings/" + booking.getId(), tokenFor("uwe@test.local"))
                .getStatusCode()).isEqualTo(HttpStatus.NO_CONTENT);
        assertThat(statusOf(booking)).isEqualTo(BookingStatus.CANCELLED);
    }

    @Test
    void foreignBookingCannotBeCancelledButAdminCanCancelAny() {
        Booking booking = stored(openRoom, lena, at(10, 0), at(11, 0), BookingStatus.RESERVED);
        String url = "/api/v1/bookings/" + booking.getId();

        assertThat(call(HttpMethod.DELETE, url, tokenFor("uwe@test.local")).getStatusCode())
                .isEqualTo(HttpStatus.FORBIDDEN);
        assertThat(statusOf(booking)).isEqualTo(BookingStatus.RESERVED);
        assertThat(recorder.events).isEmpty();

        assertThat(call(HttpMethod.DELETE, url, tokenFor("anna@test.local")).getStatusCode())
                .isEqualTo(HttpStatus.NO_CONTENT);
        assertThat(statusOf(booking)).isEqualTo(BookingStatus.CANCELLED);
        Long adminId = users.findByEmailIgnoreCase("anna@test.local").orElseThrow().getId();
        assertThat(recorder.events).containsExactly(new BookingCancelled(booking.getId(), openRoom.getId(),
                lena.getId(), at(10, 0), at(11, 0), adminId));
    }

    @Test
    void onlyActiveBookingsBeforeTheirEndCanBeCancelled() {
        String token = tokenFor("uwe@test.local");
        Booking ended = checkedIn(openRoom, uwe, at(7, 0), at(8, 0));
        Booking cancelled = stored(openRoom, uwe, at(10, 0), at(11, 0), BookingStatus.CANCELLED);
        Booking released = stored(openRoom, uwe, at(12, 0), at(13, 0), BookingStatus.RELEASED);
        Booking completed = stored(keyboxRoom, uwe, at(6, 0), at(7, 0), BookingStatus.COMPLETED);
        // Frist 07:35 abgelaufen, der Job hat sie nur noch nicht freigegeben
        Booking expired = stored(keyboxRoom, uwe, at(7, 30), at(9, 0), BookingStatus.RESERVED);

        for (Booking booking : List.of(ended, cancelled, released, completed, expired)) {
            assertInvalidStatus(call(HttpMethod.DELETE, "/api/v1/bookings/" + booking.getId(), token));
        }
        assertThat(statusOf(expired)).isEqualTo(BookingStatus.RESERVED);
        assertThat(statusOf(ended)).isEqualTo(BookingStatus.CHECKED_IN);
        assertThat(call(HttpMethod.DELETE, "/api/v1/bookings/999999", token).getStatusCode())
                .isEqualTo(HttpStatus.NOT_FOUND);
        assertThat(call(HttpMethod.DELETE, "/api/v1/bookings/" + cancelled.getId(), null).getStatusCode())
                .isEqualTo(HttpStatus.UNAUTHORIZED);
        assertThat(recorder.events).isEmpty();
    }

    // ---------- POST /bookings/{id}/checkout ----------

    @Test
    void checkoutCompletesRunningBookingAndFreesRoomImmediately() {
        Booking booking = checkedIn(openRoom, uwe, at(7, 45), at(9, 0));

        ResponseEntity<JsonNode> response = call(HttpMethod.POST, "/api/v1/bookings/" + booking.getId() + "/checkout",
                tokenFor("uwe@test.local"));

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(response.getBody().get("status").asText()).isEqualTo("COMPLETED");
        assertThat(response.getBody().get("end").asText()).isEqualTo(NOW.toString());
        Booking saved = bookings.findById(booking.getId()).orElseThrow();
        assertThat(saved.getStatus()).isEqualTo(BookingStatus.COMPLETED);
        assertThat(saved.getEnd()).isEqualTo(NOW);
        assertThat(saved.getCheckedInAt()).isEqualTo(at(7, 47));
        assertThat(recorder.events).containsExactly(new BookingCompleted(booking.getId(), openRoom.getId(),
                uwe.getId(), at(7, 45), NOW, true));
        // ab jetzt frei: eine neue Buchung ab 08:00 verletzt den Exclusion Constraint nicht
        stored(openRoom, lena, NOW, at(9, 0), BookingStatus.RESERVED);
    }

    @Test
    void foreignBookingCannotBeCheckedOutNotEvenByAdmin() {
        Booking booking = checkedIn(openRoom, lena, at(7, 45), at(9, 0));
        String url = "/api/v1/bookings/" + booking.getId() + "/checkout";

        assertThat(call(HttpMethod.POST, url, tokenFor("uwe@test.local")).getStatusCode())
                .isEqualTo(HttpStatus.FORBIDDEN);
        assertThat(call(HttpMethod.POST, url, tokenFor("anna@test.local")).getStatusCode())
                .isEqualTo(HttpStatus.FORBIDDEN);
        assertThat(statusOf(booking)).isEqualTo(BookingStatus.CHECKED_IN);
        assertThat(recorder.events).isEmpty();
    }

    @Test
    void checkoutRequiresRunningCheckedInBooking() {
        String token = tokenFor("uwe@test.local");
        Booking reserved = stored(openRoom, uwe, at(7, 45), at(9, 0), BookingStatus.RESERVED);
        Booking ended = checkedIn(keyboxRoom, uwe, at(7, 0), at(8, 0));
        Booking completed = stored(keyboxRoom, uwe, at(6, 0), at(7, 0), BookingStatus.COMPLETED);

        for (Booking booking : List.of(reserved, ended, completed)) {
            assertInvalidStatus(call(HttpMethod.POST, "/api/v1/bookings/" + booking.getId() + "/checkout", token));
        }
        assertThat(statusOf(reserved)).isEqualTo(BookingStatus.RESERVED);
        assertThat(call(HttpMethod.POST, "/api/v1/bookings/999999/checkout", token).getStatusCode())
                .isEqualTo(HttpStatus.NOT_FOUND);
        assertThat(recorder.events).isEmpty();
    }

    // ---------- GET /admin/bookings ----------

    @Test
    void adminListFiltersAndPaginatesChronologically() {
        Booking b1 = stored(keyboxRoom, uwe, at(9, 0), at(10, 0), BookingStatus.RESERVED);
        Booking b2 = stored(openRoom, lena, at(9, 0), at(10, 0), BookingStatus.CANCELLED);
        Booking b3 = stored(openRoom, uwe, at(11, 0), at(12, 0), BookingStatus.RESERVED);
        Booking b4 = checkedIn(keyboxRoom, lena, at(7, 45), at(8, 45));
        String token = tokenFor("anna@test.local");

        JsonNode all = call(HttpMethod.GET, "/api/v1/admin/bookings", token).getBody();
        assertThat(ids(all.get("content"))).containsExactly(b4.getId(), b1.getId(), b2.getId(), b3.getId());
        assertThat(all.get("totalElements").asLong()).isEqualTo(4);
        JsonNode first = all.get("content").get(0);
        assertThat(first.get("roomName").asText()).isEqualTo("1.01 Schlüsselraum");
        assertThat(first.get("buildingName").asText()).isEqualTo("Testgebäude");
        assertThat(first.get("userId").asLong()).isEqualTo(lena.getId());
        assertThat(first.get("userName").asText()).isEqualTo("Lena Lehrende");
        assertThat(first.get("userEmail").asText()).isEqualTo("lena@test.local");
        assertThat(first.get("checkinSource").asText()).isEqualTo("APP");
        assertThat(first.has("createdAt")).isTrue();
        assertThat(first.has("access")).isFalse();

        assertThat(ids(call(HttpMethod.GET, "/api/v1/admin/bookings?room=" + openRoom.getId(), token).getBody()
                .get("content"))).containsExactly(b2.getId(), b3.getId());
        assertThat(ids(call(HttpMethod.GET, "/api/v1/admin/bookings?user=" + uwe.getId(), token).getBody()
                .get("content"))).containsExactly(b1.getId(), b3.getId());
        assertThat(ids(call(HttpMethod.GET, "/api/v1/admin/bookings?from=" + at(9, 30) + "&to=" + at(11, 0)
                + "&room=" + keyboxRoom.getId(), token).getBody().get("content"))).containsExactly(b1.getId());

        JsonNode page = call(HttpMethod.GET, "/api/v1/admin/bookings?page=1&size=3", token).getBody();
        assertThat(ids(page.get("content"))).containsExactly(b3.getId());
        assertThat(page.get("page").asInt()).isEqualTo(1);
        assertThat(page.get("size").asInt()).isEqualTo(3);
        assertThat(page.get("totalElements").asLong()).isEqualTo(4);
        assertThat(page.get("totalPages").asInt()).isEqualTo(2);
    }

    @Test
    void adminListIsOnlyForAdminsAndValidatesParameters() {
        String admin = tokenFor("anna@test.local");

        assertThat(call(HttpMethod.GET, "/api/v1/admin/bookings", tokenFor("uwe@test.local")).getStatusCode())
                .isEqualTo(HttpStatus.FORBIDDEN);
        assertThat(call(HttpMethod.GET, "/api/v1/admin/bookings", null).getStatusCode())
                .isEqualTo(HttpStatus.UNAUTHORIZED);
        for (String query : List.of("size=0", "size=101", "page=-1", "from=" + NOW + "&to=" + NOW)) {
            assertThat(call(HttpMethod.GET, "/api/v1/admin/bookings?" + query, admin).getStatusCode())
                    .as(query).isEqualTo(HttpStatus.BAD_REQUEST);
        }
    }
}
