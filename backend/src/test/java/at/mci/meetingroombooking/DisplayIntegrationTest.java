package at.mci.meetingroombooking;

import static org.assertj.core.api.Assertions.assertThat;

import at.mci.meetingroombooking.booking.Booking;
import at.mci.meetingroombooking.booking.BookingRepository;
import at.mci.meetingroombooking.booking.BookingStatus;
import at.mci.meetingroombooking.booking.CheckinSource;
import at.mci.meetingroombooking.booking.DisplayRoomResponse;
import at.mci.meetingroombooking.booking.DisplayRoomResponse.DisplayBooking;
import at.mci.meetingroombooking.config.SecretCipher;
import at.mci.meetingroombooking.facility.AccessType;
import at.mci.meetingroombooking.facility.Building;
import at.mci.meetingroombooking.facility.BuildingRepository;
import at.mci.meetingroombooking.facility.Floor;
import at.mci.meetingroombooking.facility.FloorRepository;
import at.mci.meetingroombooking.facility.OpeningHours;
import at.mci.meetingroombooking.facility.OpeningHoursRepository;
import at.mci.meetingroombooking.facility.Room;
import at.mci.meetingroombooking.facility.RoomRepository;
import at.mci.meetingroombooking.identity.Role;
import at.mci.meetingroombooking.identity.User;
import at.mci.meetingroombooking.identity.UserRepository;
import at.mci.meetingroombooking.roomstate.RoomState;
import java.time.DayOfWeek;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.client.TestRestTemplate;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;

/**
 * INT-43: Türanzeige {@code GET /api/v1/display/rooms/{id}} ohne Anmeldung, mit Status wie in der Raumsuche,
 * Zeiten wie in der Timeline und ohne Personendaten.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@Import(TestcontainersConfiguration.class)
class DisplayIntegrationTest {

    private static final ZoneId VIENNA = ZoneId.of("Europe/Vienna");

    @Autowired TestRestTemplate rest;
    @Autowired JdbcTemplate jdbc;
    @Autowired PasswordEncoder passwordEncoder;
    @Autowired UserRepository users;
    @Autowired BuildingRepository buildings;
    @Autowired FloorRepository floors;
    @Autowired RoomRepository rooms;
    @Autowired OpeningHoursRepository openingHours;
    @Autowired BookingRepository bookings;
    @Autowired SecretCipher cipher;

    private Building building;
    private Floor floor;
    private Room room;
    private User lena;
    /** Volle Sekunden: PostgreSQL speichert Mikrosekunden, Vergleiche sollen nicht an Nachkommastellen scheitern. */
    private Instant now;

    @BeforeEach
    void setUp() {
        clearDatabase();
        now = Instant.now().truncatedTo(ChronoUnit.SECONDS);
        lena = users.save(new User("Lena Lehrende", "lena@test.local", passwordEncoder.encode("geheim123"),
                Role.USER));
        building = buildings.save(new Building("Testgebäude", "Teststraße 1"));
        // Jeden Tag fast rund um die Uhr geöffnet, damit die Tests zu jeder Uhrzeit gleich laufen
        for (DayOfWeek day : DayOfWeek.values()) {
            openingHours.save(OpeningHours.forBuilding(building, day, LocalTime.MIDNIGHT, LocalTime.of(23, 59)));
        }
        floor = floors.save(new Floor(building, 1, "1. Obergeschoss"));
        room = rooms.save(new Room(floor, "1.04 Meeting", 8, AccessType.DIGITAL));
    }

    @AfterEach
    void tearDown() {
        clearDatabase();
    }

    private void clearDatabase() {
        jdbc.execute("TRUNCATE booking, opening_hours, room_tag, room, floor, building, tag, app_user RESTART IDENTITY CASCADE");
    }

    private Booking booking(Room target, Instant start, int minutes, Instant checkinDeadline) {
        return new Booking(target, lena, start, start.plus(Duration.ofMinutes(minutes)), checkinDeadline);
    }

    private Booking checkedIn(Room target, Instant start, int minutes) {
        Booking booking = booking(target, start, minutes, start.plus(Duration.ofMinutes(5)));
        booking.checkIn(start.plus(Duration.ofMinutes(1)), CheckinSource.APP);
        return booking;
    }

    private <T> ResponseEntity<T> display(Room target, Class<T> type) {
        return display(target.getId(), type);
    }

    private <T> ResponseEntity<T> display(long roomId, Class<T> type) {
        return rest.getForEntity("/api/v1/display/rooms/" + roomId, type);
    }

    @Test
    void occupiedRoomIsShownWithoutLoginWithRunningAndNextBooking() {
        Instant runningStart = now.minus(Duration.ofMinutes(20));
        bookings.save(checkedIn(room, runningStart, 60));
        Instant nextStart = now.plus(Duration.ofHours(3));
        bookings.save(booking(room, nextStart, 30, nextStart.plus(Duration.ofMinutes(5))));

        ResponseEntity<DisplayRoomResponse> response = display(room, DisplayRoomResponse.class);

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.OK);
        DisplayRoomResponse body = response.getBody();
        assertThat(body.roomId()).isEqualTo(room.getId());
        assertThat(body.roomName()).isEqualTo("1.04 Meeting");
        assertThat(body.buildingName()).isEqualTo("Testgebäude");
        assertThat(body.floorName()).isEqualTo("1. Obergeschoss");
        assertThat(body.status()).isEqualTo(RoomState.OCCUPIED);
        assertThat(body.currentStart()).isEqualTo(runningStart);
        assertThat(body.currentEnd()).isEqualTo(runningStart.plus(Duration.ofMinutes(60)));
        assertThat(body.checkinDeadline()).isNull();
        assertThat(body.nextStart()).isEqualTo(nextStart);
        assertThat(body.nextEnd()).isEqualTo(nextStart.plus(Duration.ofMinutes(30)));
        LocalDate today = LocalDate.now(VIENNA);
        assertThat(body.openToday().date()).isEqualTo(today);
        assertThat(body.openToday().open()).isEqualTo(today.atStartOfDay(VIENNA).toInstant());
        assertThat(body.todayBookings()).contains(new DisplayBooking(runningStart,
                runningStart.plus(Duration.ofMinutes(60)), BookingStatus.CHECKED_IN));
        assertThat(body.generatedAt()).isNotNull();
    }

    @Test
    void responseCarriesNoPersonalDataNoPinAndNoKeyHint() {
        Room keybox = new Room(floor, "1.05 Altbau", 6, AccessType.KEYBOX);
        keybox.setKeyboxPinEncrypted(cipher.encrypt("4711"));
        keybox.setKeyPickupInfo("Box links neben der Tür");
        keybox = rooms.save(keybox);
        bookings.save(checkedIn(keybox, now.minus(Duration.ofMinutes(10)), 60));

        String json = display(keybox, String.class).getBody();

        assertThat(json).contains("\"status\":\"OCCUPIED\"");
        assertThat(json).doesNotContain("Lena").doesNotContain("lena@test.local").doesNotContain("userId")
                .doesNotContain("\"id\"").doesNotContain("\"mine\"");
        assertThat(json).doesNotContain("4711").doesNotContain("keyboxPin")
                .doesNotContain("keyPickupInfo").doesNotContain("Box links");
    }

    @Test
    void runningReservationShowsItsCheckinDeadline() {
        Instant start = now.minus(Duration.ofMinutes(2));
        Instant deadline = start.plus(Duration.ofMinutes(5));
        bookings.save(booking(room, start, 60, deadline));

        DisplayRoomResponse body = display(room, DisplayRoomResponse.class).getBody();

        assertThat(body.status()).isEqualTo(RoomState.RESERVED);
        assertThat(body.currentStart()).isEqualTo(start);
        assertThat(body.currentEnd()).isEqualTo(start.plus(Duration.ofMinutes(60)));
        assertThat(body.checkinDeadline()).isEqualTo(deadline);
    }

    @Test
    void expiredReservationCountsAsFreeAndDisappears() {
        // Frist seit 25 Minuten abgelaufen, Freigabe-Job noch nicht gelaufen
        Instant start = now.minus(Duration.ofMinutes(30));
        bookings.save(booking(room, start, 60, start.plus(Duration.ofMinutes(5))));

        DisplayRoomResponse body = display(room, DisplayRoomResponse.class).getBody();

        assertThat(body.status()).isEqualTo(RoomState.FREE);
        assertThat(body.currentStart()).isNull();
        assertThat(body.currentEnd()).isNull();
        assertThat(body.checkinDeadline()).isNull();
        assertThat(body.todayBookings()).isEmpty();
    }

    @Test
    void closedTodayHasNoOpeningButNamesTheNextOne() {
        // Eigenes Gebäude, nur morgen geöffnet
        LocalDate tomorrow = LocalDate.now(VIENNA).plusDays(1);
        Building oldBuilding = buildings.save(new Building("Altbau", "Altgasse 1"));
        openingHours.save(OpeningHours.forBuilding(oldBuilding, tomorrow.getDayOfWeek(), LocalTime.of(8, 0),
                LocalTime.of(18, 0)));
        Room salon = rooms.save(new Room(floors.save(new Floor(oldBuilding, 0, "Erdgeschoss")), "0.01 Salon", 10,
                AccessType.OPEN));

        DisplayRoomResponse body = display(salon, DisplayRoomResponse.class).getBody();

        assertThat(body.status()).isEqualTo(RoomState.FREE);
        assertThat(body.openToday()).isNull();
        assertThat(body.nextOpening()).isEqualTo(tomorrow.atTime(8, 0).atZone(VIENNA).toInstant());
    }

    @Test
    void unknownOrDeactivatedRoomsAreNotFound() {
        Room inactive = new Room(floor, "1.06 Alt", 4, AccessType.OPEN);
        inactive.setActive(false);
        inactive = rooms.save(inactive);
        Building closedBuilding = new Building("Geschlossen", "Weg 2");
        closedBuilding.setActive(false);
        closedBuilding = buildings.save(closedBuilding);
        Room inClosedBuilding = rooms.save(new Room(floors.save(new Floor(closedBuilding, 0, "Erdgeschoss")),
                "0.01 Raum", 4, AccessType.OPEN));

        for (long id : new long[] {inactive.getId(), inClosedBuilding.getId(), 999_999L}) {
            ResponseEntity<String> response = display(id, String.class);
            assertThat(response.getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);
            assertThat(response.getHeaders().getContentType().isCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                    .isTrue();
        }
    }

    @Test
    void onlyReadingTheDisplayIsPublic() {
        String path = "/api/v1/display/rooms/" + room.getId();

        assertThat(rest.postForEntity(path, null, String.class).getStatusCode()).isEqualTo(HttpStatus.UNAUTHORIZED);
        assertThat(rest.getForEntity("/api/v1/rooms/" + room.getId(), String.class).getStatusCode())
                .isEqualTo(HttpStatus.UNAUTHORIZED);
    }
}
