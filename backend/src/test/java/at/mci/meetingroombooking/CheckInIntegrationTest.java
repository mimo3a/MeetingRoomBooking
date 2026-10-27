package at.mci.meetingroombooking;

import static org.assertj.core.api.Assertions.assertThat;

import at.mci.meetingroombooking.booking.Booking;
import at.mci.meetingroombooking.booking.BookingRepository;
import at.mci.meetingroombooking.booking.BookingStatus;
import at.mci.meetingroombooking.booking.CheckInService;
import at.mci.meetingroombooking.booking.CheckedIn;
import at.mci.meetingroombooking.booking.CheckinSource;
import at.mci.meetingroombooking.devices.DeviceEventRepository;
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

/** INT-31: Check-in über die App und das Türsystem, Fenster [Beginn, Check-in-Frist). */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@Import(TestcontainersConfiguration.class)
class CheckInIntegrationTest {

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
        EventRecorder checkInEventRecorder() {
            return new EventRecorder();
        }
    }

    static class EventRecorder {

        final List<Object> events = new CopyOnWriteArrayList<>();

        @EventListener
        public void on(CheckedIn event) {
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
    @Autowired CheckInService checkInService;
    @Autowired EventRecorder recorder;
    @Autowired DeviceEventRepository deviceEvents;
    @Autowired RoomStateEventRepository roomStateEvents;

    private Room room;
    private Room otherRoom;
    private User uwe;

    @BeforeEach
    void setUp() {
        recorder.events.clear();
        String hash = passwordEncoder.encode(PASSWORD);
        uwe = users.save(new User("Uwe User", "uwe@test.local", hash, Role.USER));
        users.save(new User("Lena Lehrende", "lena@test.local", hash, Role.USER));
        users.save(new User("Anna Admin", "anna@test.local", hash, Role.ADMIN));

        Building building = buildings.save(new Building("Testgebäude", "Teststraße 1"));
        Floor floor = floors.save(new Floor(building, 1, "1. Obergeschoss"));
        room = rooms.save(new Room(floor, "1.04 Meeting", 8, AccessType.DIGITAL));
        otherRoom = rooms.save(new Room(floor, "1.05 Offen", 6, AccessType.OPEN));
    }

    @AfterEach
    void tearDown() {
        // Check-ins in DIGITAL-Räumen schreiben das Geräte-Ereignislog (INT-37); es verweist auf den Raum
        deviceEvents.deleteAll();
        // Check-ins schreiben Status-Events (INT-30)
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

    private ResponseEntity<JsonNode> checkIn(Booking booking, String token) {
        HttpHeaders headers = new HttpHeaders();
        if (token != null) {
            headers.setBearerAuth(token);
        }
        return rest.exchange("/api/v1/bookings/" + booking.getId() + "/checkin", HttpMethod.POST,
                new HttpEntity<>(headers), JsonNode.class);
    }

    /** Buchung von Uwe mit Check-in-Frist 5 Minuten nach Beginn. */
    private Booking reserved(Room target, Instant start, Instant end) {
        return bookings.saveAndFlush(new Booking(target, uwe, start, end, start.plus(Duration.ofMinutes(5))));
    }

    private Booking withStatus(Booking booking, BookingStatus status) {
        booking.setStatus(status);
        return bookings.saveAndFlush(booking);
    }

    private Booking reload(Booking booking) {
        return bookings.findById(booking.getId()).orElseThrow();
    }

    private static void assertProblem(ResponseEntity<JsonNode> response, HttpStatus status, String code) {
        assertThat(response.getStatusCode()).isEqualTo(status);
        assertThat(response.getBody().path("code").asText()).isEqualTo(code);
    }

    @Test
    void ownerChecksInWithinWindow() {
        Booking booking = reserved(room, at(7, 58), at(9, 0));

        ResponseEntity<JsonNode> response = checkIn(booking, tokenFor("uwe@test.local"));

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(response.getBody().get("status").asText()).isEqualTo("CHECKED_IN");
        assertThat(response.getBody().get("checkedInAt").asText()).isEqualTo(NOW.toString());
        Booking saved = reload(booking);
        assertThat(saved.getStatus()).isEqualTo(BookingStatus.CHECKED_IN);
        assertThat(saved.getCheckedInAt()).isEqualTo(NOW);
        assertThat(saved.getCheckinSource()).isEqualTo(CheckinSource.APP);
        assertThat(recorder.events).containsExactly(new CheckedIn(booking.getId(), room.getId(), uwe.getId(),
                at(7, 58), at(9, 0), NOW, CheckinSource.APP));
    }

    @Test
    void windowOpensExactlyAtStart() {
        Booking booking = reserved(room, NOW, at(9, 0));

        assertThat(checkIn(booking, tokenFor("uwe@test.local")).getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(reload(booking).getStatus()).isEqualTo(BookingStatus.CHECKED_IN);
    }

    @Test
    void tooEarlyIsRejectedWith409() {
        Booking booking = reserved(room, at(8, 15), at(9, 0));

        assertProblem(checkIn(booking, tokenFor("uwe@test.local")), HttpStatus.CONFLICT, "CHECKIN_NOT_OPEN");
        assertThat(reload(booking).getStatus()).isEqualTo(BookingStatus.RESERVED);
        assertThat(recorder.events).isEmpty();
    }

    @Test
    void afterDeadlineIsGoneEvenBeforeReleaseJobRan() {
        String token = tokenFor("uwe@test.local");
        Booking expired = reserved(room, at(7, 45), at(9, 0));
        // Frist endet genau jetzt (exklusiv)
        Booking deadlineNow = reserved(otherRoom, at(7, 55), at(9, 0));

        for (Booking booking : List.of(expired, deadlineNow)) {
            assertProblem(checkIn(booking, token), HttpStatus.GONE, "CHECKIN_EXPIRED");
            assertThat(reload(booking).getStatus()).isEqualTo(BookingStatus.RESERVED);
        }
        assertThat(recorder.events).isEmpty();
    }

    @Test
    void releasedBookingIsGone() {
        Booking booking = withStatus(reserved(room, at(7, 58), at(9, 0)), BookingStatus.RELEASED);

        assertProblem(checkIn(booking, tokenFor("uwe@test.local")), HttpStatus.GONE, "CHECKIN_EXPIRED");
    }

    @Test
    void foreignBookingCannotBeCheckedInNotEvenByAdmin() {
        Booking booking = reserved(room, at(7, 58), at(9, 0));

        assertThat(checkIn(booking, tokenFor("lena@test.local")).getStatusCode()).isEqualTo(HttpStatus.FORBIDDEN);
        assertThat(checkIn(booking, tokenFor("anna@test.local")).getStatusCode()).isEqualTo(HttpStatus.FORBIDDEN);
        assertThat(checkIn(booking, null).getStatusCode()).isEqualTo(HttpStatus.UNAUTHORIZED);
        assertThat(reload(booking).getStatus()).isEqualTo(BookingStatus.RESERVED);
        assertThat(recorder.events).isEmpty();
    }

    @Test
    void checkedInCancelledOrCompletedBookingsConflict() {
        String token = tokenFor("uwe@test.local");
        Booking checkedIn = reserved(room, at(7, 58), at(9, 0));
        assertThat(checkIn(checkedIn, token).getStatusCode()).isEqualTo(HttpStatus.OK);
        recorder.events.clear();
        Booking cancelled = withStatus(reserved(otherRoom, at(7, 58), at(8, 30)), BookingStatus.CANCELLED);
        Booking completed = withStatus(reserved(otherRoom, at(7, 58), at(8, 30)), BookingStatus.COMPLETED);

        for (Booking booking : List.of(checkedIn, cancelled, completed)) {
            assertProblem(checkIn(booking, token), HttpStatus.CONFLICT, "INVALID_STATUS");
        }
        assertThat(reload(checkedIn).getCheckedInAt()).isEqualTo(NOW);
        assertThat(recorder.events).isEmpty();
    }

    @Test
    void unknownBookingIsNotFound() {
        HttpHeaders headers = new HttpHeaders();
        headers.setBearerAuth(tokenFor("uwe@test.local"));

        ResponseEntity<JsonNode> response = rest.exchange("/api/v1/bookings/999999/checkin", HttpMethod.POST,
                new HttpEntity<>(headers), JsonNode.class);

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);
    }

    @Test
    void doorSystemChecksInWithSourceDoorSystem() {
        Booking booking = reserved(room, at(7, 58), at(9, 0));

        checkInService.checkIn(booking.getId(), CheckinSource.DOOR_SYSTEM);

        Booking saved = reload(booking);
        assertThat(saved.getStatus()).isEqualTo(BookingStatus.CHECKED_IN);
        assertThat(saved.getCheckinSource()).isEqualTo(CheckinSource.DOOR_SYSTEM);
        assertThat(recorder.events).containsExactly(new CheckedIn(booking.getId(), room.getId(), uwe.getId(),
                at(7, 58), at(9, 0), NOW, CheckinSource.DOOR_SYSTEM));
    }
}
