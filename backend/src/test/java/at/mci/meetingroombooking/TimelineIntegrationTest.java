package at.mci.meetingroombooking;

import static org.assertj.core.api.Assertions.assertThat;

import at.mci.meetingroombooking.booking.Booking;
import at.mci.meetingroombooking.booking.BookingRepository;
import at.mci.meetingroombooking.booking.BookingStatus;
import at.mci.meetingroombooking.booking.BuildingTimelineResponse;
import at.mci.meetingroombooking.booking.CheckinSource;
import at.mci.meetingroombooking.booking.RoomTimelineResponse;
import at.mci.meetingroombooking.booking.RoomTimelineResponse.OpeningWindow;
import at.mci.meetingroombooking.booking.RoomTimelineResponse.TimelineBooking;
import at.mci.meetingroombooking.facility.AccessType;
import at.mci.meetingroombooking.facility.Building;
import at.mci.meetingroombooking.facility.BuildingRepository;
import at.mci.meetingroombooking.facility.Floor;
import at.mci.meetingroombooking.facility.FloorRepository;
import at.mci.meetingroombooking.facility.OpeningHours;
import at.mci.meetingroombooking.facility.OpeningHoursRepository;
import at.mci.meetingroombooking.facility.Room;
import at.mci.meetingroombooking.facility.RoomRepository;
import at.mci.meetingroombooking.identity.LoginResponse;
import at.mci.meetingroombooking.identity.Role;
import at.mci.meetingroombooking.identity.User;
import at.mci.meetingroombooking.identity.UserRepository;
import jakarta.persistence.EntityManagerFactory;
import java.time.DayOfWeek;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.temporal.TemporalAdjusters;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import org.hibernate.SessionFactory;
import org.hibernate.stat.Statistics;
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
import org.springframework.security.crypto.password.PasswordEncoder;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@Import(TestcontainersConfiguration.class)
class TimelineIntegrationTest {

    private static final String PASSWORD = "geheim123";
    private static final ZoneId VIENNA = ZoneId.of("Europe/Vienna");
    /** Ein Montag in der Zukunft, damit Reservierungen noch nicht abgelaufen sind. */
    private static final LocalDate MONDAY = LocalDate.now(VIENNA).plusDays(7)
            .with(TemporalAdjusters.next(DayOfWeek.MONDAY));

    @Autowired TestRestTemplate rest;
    @Autowired BuildingRepository buildings;
    @Autowired FloorRepository floors;
    @Autowired RoomRepository rooms;
    @Autowired OpeningHoursRepository openingHours;
    @Autowired UserRepository users;
    @Autowired BookingRepository bookings;
    @Autowired PasswordEncoder passwordEncoder;
    @Autowired EntityManagerFactory entityManagerFactory;

    private Building building;
    private Floor floor;
    private Room room;
    private Room staffRoom;
    private User uwe;
    private User lena;

    @BeforeEach
    void setUp() {
        String hash = passwordEncoder.encode(PASSWORD);
        uwe = users.save(new User("Uwe User", "uwe@test.local", hash, Role.USER));
        lena = users.save(new User("Lena Lehrende", "lena@test.local", hash, Role.USER));
        users.save(new User("Stella Student", "stella@test.local", hash, Role.STUDENT));

        building = buildings.save(new Building("Testgebäude", "Teststraße 1"));
        for (DayOfWeek day : List.of(DayOfWeek.MONDAY, DayOfWeek.TUESDAY, DayOfWeek.WEDNESDAY,
                DayOfWeek.THURSDAY, DayOfWeek.FRIDAY)) {
            openingHours.save(OpeningHours.forBuilding(building, day, LocalTime.of(7, 0), LocalTime.of(22, 0)));
        }
        floor = floors.save(new Floor(building, 0, "Erdgeschoss"));
        room = new Room(floor, "0.01 Lernraum", 6, AccessType.OPEN);
        room.setStudentBookable(true);
        room = rooms.save(room);
        staffRoom = rooms.save(new Room(floor, "0.02 Besprechung", 8, AccessType.OPEN));
    }

    @AfterEach
    void tearDown() {
        bookings.deleteAll();
        openingHours.deleteAll();
        rooms.deleteAll();
        floors.deleteAll();
        buildings.deleteAll();
        users.deleteAll();
    }

    private static Instant at(LocalDate day, int hour, int minute) {
        return day.atTime(hour, minute).atZone(VIENNA).toInstant();
    }

    private Booking booking(Room room, User user, Instant start, int minutes) {
        return new Booking(room, user, start, start.plus(Duration.ofMinutes(minutes)),
                start.plus(Duration.ofMinutes(5)));
    }

    private Booking withStatus(Booking booking, BookingStatus status) {
        booking.setStatus(status);
        return booking;
    }

    private String tokenFor(String email) {
        return rest.postForEntity("/api/v1/auth/login", Map.of("email", email, "password", PASSWORD),
                LoginResponse.class).getBody().accessToken();
    }

    private <T> ResponseEntity<T> get(String path, String token, Class<T> type) {
        HttpHeaders headers = new HttpHeaders();
        if (token != null) {
            headers.setBearerAuth(token);
        }
        return rest.exchange(path, HttpMethod.GET, new HttpEntity<>(headers), type);
    }

    private String roomPath(Room room, LocalDate date, int days) {
        return "/api/v1/rooms/" + room.getId() + "/timeline?date=" + date + "&days=" + days;
    }

    private String buildingPath(LocalDate date) {
        return "/api/v1/buildings/" + building.getId() + "/timeline?date=" + date;
    }

    @Test
    void dayTimelineHasOpeningHoursInUtcAndMarksOwnBookings() {
        Booking own = bookings.save(booking(room, uwe, at(MONDAY, 9, 0), 60));
        bookings.save(booking(room, lena, at(MONDAY, 13, 0), 90));
        bookings.save(withStatus(booking(room, lena, at(MONDAY, 16, 0), 60), BookingStatus.CANCELLED));
        bookings.save(withStatus(booking(room, lena, at(MONDAY, 18, 0), 60), BookingStatus.RELEASED));
        bookings.save(booking(room, lena, at(MONDAY.plusDays(1), 9, 0), 60));
        bookings.save(booking(staffRoom, lena, at(MONDAY, 9, 0), 60));

        ResponseEntity<RoomTimelineResponse> response = get(roomPath(room, MONDAY, 1), tokenFor("uwe@test.local"),
                RoomTimelineResponse.class);

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.OK);
        RoomTimelineResponse body = response.getBody();
        assertThat(body.roomId()).isEqualTo(room.getId());
        assertThat(body.from()).isEqualTo(at(MONDAY, 0, 0));
        assertThat(body.to()).isEqualTo(at(MONDAY.plusDays(1), 0, 0));
        assertThat(body.openingHours())
                .containsExactly(new OpeningWindow(MONDAY, at(MONDAY, 7, 0), at(MONDAY, 22, 0)));
        assertThat(body.bookings()).containsExactly(
                new TimelineBooking(own.getId(), at(MONDAY, 9, 0), at(MONDAY, 10, 0), BookingStatus.RESERVED, true),
                new TimelineBooking(null, at(MONDAY, 13, 0), at(MONDAY, 14, 30), BookingStatus.RESERVED, false));
    }

    @Test
    void foreignBookingsCarryNoPersonalData() {
        bookings.save(booking(room, lena, at(MONDAY, 13, 0), 90));

        String json = get(roomPath(room, MONDAY, 1), tokenFor("uwe@test.local"), String.class).getBody();

        assertThat(json).contains("\"mine\":false").contains("\"id\":null").contains("Z\"");
        assertThat(json).doesNotContain("Lena").doesNotContain("lena@test.local").doesNotContain("userId");
    }

    @Test
    void weekTimelineCoversSevenDaysAndRoomHoursOverrideBuilding() {
        openingHours.save(OpeningHours.forRoom(room, DayOfWeek.TUESDAY, LocalTime.of(10, 0), LocalTime.of(16, 0)));
        openingHours.save(OpeningHours.forRoom(room, DayOfWeek.SUNDAY, LocalTime.of(9, 0), LocalTime.of(12, 0)));
        LocalDate tuesday = MONDAY.plusDays(1);
        LocalDate sunday = MONDAY.plusDays(6);
        bookings.save(booking(room, lena, at(sunday, 9, 0), 60));
        bookings.save(booking(room, lena, at(MONDAY.plusDays(7), 9, 0), 60));

        RoomTimelineResponse body = get(roomPath(room, MONDAY, 7), tokenFor("uwe@test.local"),
                RoomTimelineResponse.class).getBody();

        assertThat(body.to()).isEqualTo(at(MONDAY.plusDays(7), 0, 0));
        // Mo–Fr vom Gebäude, Di und So vom Raum, Samstag geschlossen
        assertThat(body.openingHours()).extracting(OpeningWindow::date).containsExactly(MONDAY, tuesday,
                MONDAY.plusDays(2), MONDAY.plusDays(3), MONDAY.plusDays(4), sunday);
        assertThat(body.openingHours()).contains(
                new OpeningWindow(tuesday, at(tuesday, 10, 0), at(tuesday, 16, 0)),
                new OpeningWindow(sunday, at(sunday, 9, 0), at(sunday, 12, 0)));
        assertThat(body.bookings()).extracting(TimelineBooking::start).containsExactly(at(sunday, 9, 0));
    }

    @Test
    void checkedInAndCompletedAreShownButExpiredReservationCountsAsFree() {
        Instant now = Instant.now();
        Booking checkedIn = booking(room, lena, now.minus(Duration.ofMinutes(20)), 60);
        checkedIn.checkIn(now.minus(Duration.ofMinutes(18)), CheckinSource.APP);
        bookings.save(checkedIn);
        Booking completed = booking(room, lena, now.minus(Duration.ofMinutes(200)), 60);
        completed.checkIn(now.minus(Duration.ofMinutes(199)), CheckinSource.APP);
        bookings.save(withStatus(completed, BookingStatus.COMPLETED));
        // Frist seit 25 Minuten abgelaufen, Freigabe-Job noch nicht gelaufen
        bookings.save(booking(staffRoom, lena, now.minus(Duration.ofMinutes(30)), 60));

        LocalDate from = LocalDate.now(VIENNA).minusDays(1);
        String token = tokenFor("uwe@test.local");

        assertThat(get(roomPath(room, from, 7), token, RoomTimelineResponse.class).getBody().bookings())
                .extracting(TimelineBooking::status)
                .containsExactly(BookingStatus.COMPLETED, BookingStatus.CHECKED_IN);
        assertThat(get(roomPath(staffRoom, from, 7), token, RoomTimelineResponse.class).getBody().bookings())
                .isEmpty();
    }

    @Test
    void invalidRequestsAreRejected() {
        String token = tokenFor("uwe@test.local");

        assertThat(get(roomPath(room, MONDAY, 3), token, String.class).getStatusCode())
                .isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(get("/api/v1/rooms/" + room.getId() + "/timeline", token, String.class).getStatusCode())
                .isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(get("/api/v1/rooms/" + room.getId() + "/timeline?date=morgen", token, String.class)
                .getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(get("/api/v1/rooms/999999/timeline?date=" + MONDAY, token, String.class).getStatusCode())
                .isEqualTo(HttpStatus.NOT_FOUND);
        assertThat(get("/api/v1/buildings/999999/timeline?date=" + MONDAY, token, String.class).getStatusCode())
                .isEqualTo(HttpStatus.NOT_FOUND);
        assertThat(get(roomPath(room, MONDAY, 1), null, String.class).getStatusCode())
                .isEqualTo(HttpStatus.UNAUTHORIZED);
        assertThat(get(buildingPath(MONDAY), null, String.class).getStatusCode())
                .isEqualTo(HttpStatus.UNAUTHORIZED);
    }

    @Test
    void inactiveRoomsAreHidden() {
        staffRoom.setActive(false);
        rooms.save(staffRoom);
        String token = tokenFor("uwe@test.local");

        assertThat(get(roomPath(staffRoom, MONDAY, 1), token, String.class).getStatusCode())
                .isEqualTo(HttpStatus.NOT_FOUND);
        assertThat(get(buildingPath(MONDAY), token, BuildingTimelineResponse.class).getBody().rooms())
                .extracting(RoomTimelineResponse::roomId).containsExactly(room.getId());
    }

    @Test
    void studentSeesOnlyStudentBookableRooms() {
        String token = tokenFor("stella@test.local");

        assertThat(get(roomPath(room, MONDAY, 1), token, String.class).getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(get(roomPath(staffRoom, MONDAY, 1), token, String.class).getStatusCode())
                .isEqualTo(HttpStatus.NOT_FOUND);
        assertThat(get(buildingPath(MONDAY), token, BuildingTimelineResponse.class).getBody().rooms())
                .extracting(RoomTimelineResponse::roomId).containsExactly(room.getId());
    }

    @Test
    void buildingTimelineListsAllRoomsWithTheirBookings() {
        Booking own = bookings.save(booking(staffRoom, uwe, at(MONDAY, 10, 0), 30));
        bookings.save(booking(room, lena, at(MONDAY, 9, 0), 60));
        bookings.save(booking(room, lena, at(MONDAY.plusDays(1), 9, 0), 60));

        BuildingTimelineResponse body = get(buildingPath(MONDAY), tokenFor("uwe@test.local"),
                BuildingTimelineResponse.class).getBody();

        assertThat(body.buildingId()).isEqualTo(building.getId());
        assertThat(body.from()).isEqualTo(at(MONDAY, 0, 0));
        assertThat(body.to()).isEqualTo(at(MONDAY.plusDays(1), 0, 0));
        assertThat(body.rooms()).extracting(RoomTimelineResponse::roomName)
                .containsExactly("0.01 Lernraum", "0.02 Besprechung");
        assertThat(body.rooms()).allSatisfy(r -> assertThat(r.openingHours())
                .containsExactly(new OpeningWindow(MONDAY, at(MONDAY, 7, 0), at(MONDAY, 22, 0))));
        assertThat(body.rooms().get(0).bookings()).containsExactly(
                new TimelineBooking(null, at(MONDAY, 9, 0), at(MONDAY, 10, 0), BookingStatus.RESERVED, false));
        assertThat(body.rooms().get(1).bookings()).containsExactly(
                new TimelineBooking(own.getId(), at(MONDAY, 10, 0), at(MONDAY, 10, 30), BookingStatus.RESERVED, true));
    }

    /** Akzeptanzkriterium: 50 Räume, 500 Buchungen, unter 200 ms und ohne N+1. */
    @Test
    void buildingTimelineWithFiftyRoomsAndFiveHundredBookingsIsFastAndHasNoNPlusOne() {
        List<Room> manyRooms = new ArrayList<>();
        for (int i = 0; i < 48; i++) {
            manyRooms.add(new Room(floor, "1.%02d Raum".formatted(i), 4, AccessType.OPEN));
        }
        List<Room> allRooms = new ArrayList<>(rooms.saveAll(manyRooms));
        allRooms.add(room);
        allRooms.add(staffRoom);
        List<Booking> manyBookings = new ArrayList<>();
        for (Room r : allRooms) {
            for (int slot = 0; slot < 10; slot++) {
                manyBookings.add(booking(r, slot % 2 == 0 ? uwe : lena, at(MONDAY, 8 + slot, 0), 45));
            }
        }
        bookings.saveAll(manyBookings);
        String token = tokenFor("uwe@test.local");
        String path = buildingPath(MONDAY);

        Statistics statistics = entityManagerFactory.unwrap(SessionFactory.class).getStatistics();
        statistics.setStatisticsEnabled(true);
        long fastestMillis = Long.MAX_VALUE;
        long statements;
        try {
            get(path, token, String.class); // Aufwärmen (JIT, Verbindungen, Abfragepläne)
            statistics.clear();
            BuildingTimelineResponse body = get(path, token, BuildingTimelineResponse.class).getBody();
            statements = statistics.getPrepareStatementCount();

            assertThat(body.rooms()).hasSize(50);
            assertThat(body.rooms()).allSatisfy(r -> assertThat(r.bookings()).hasSize(10));

            for (int i = 0; i < 5; i++) {
                long started = System.nanoTime();
                get(path, token, String.class);
                fastestMillis = Math.min(fastestMillis, Duration.ofNanos(System.nanoTime() - started).toMillis());
            }
        } finally {
            statistics.setStatisticsEnabled(false);
        }

        // Gebäude, Räume, Öffnungszeiten, Buchungen – unabhängig von der Zahl der Räume
        assertThat(statements).isEqualTo(4);
        assertThat(fastestMillis).isLessThan(200);
    }
}
