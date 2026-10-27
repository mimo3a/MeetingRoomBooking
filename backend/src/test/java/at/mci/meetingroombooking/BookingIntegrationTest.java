package at.mci.meetingroombooking;

import static org.assertj.core.api.Assertions.assertThat;

import at.mci.meetingroombooking.booking.Booking;
import at.mci.meetingroombooking.booking.BookingConflictException;
import at.mci.meetingroombooking.booking.BookingCreated;
import at.mci.meetingroombooking.booking.BookingReleased;
import at.mci.meetingroombooking.booking.BookingRepository;
import at.mci.meetingroombooking.booking.BookingService;
import at.mci.meetingroombooking.booking.BookingStatus;
import at.mci.meetingroombooking.booking.CheckinSource;
import at.mci.meetingroombooking.booking.CreateBookingRequest;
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
import at.mci.meetingroombooking.roomstate.RoomStateEventRepository;
import com.fasterxml.jackson.databind.JsonNode;
import java.time.Clock;
import java.time.DayOfWeek;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.time.temporal.TemporalAdjusters;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.RepeatedTest;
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

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@Import(TestcontainersConfiguration.class)
class BookingIntegrationTest {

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

        final List<BookingCreated> events = new CopyOnWriteArrayList<>();
        final List<BookingReleased> released = new CopyOnWriteArrayList<>();

        @EventListener
        public void on(BookingCreated event) {
            events.add(event);
        }

        @EventListener
        public void on(BookingReleased event) {
            released.add(event);
        }
    }

    @Autowired TestRestTemplate rest;
    @Autowired BuildingRepository buildings;
    @Autowired FloorRepository floors;
    @Autowired RoomRepository rooms;
    @Autowired OpeningHoursRepository openingHours;
    @Autowired UserRepository users;
    @Autowired BookingRepository bookings;
    @Autowired BookingService bookingService;
    @Autowired PasswordEncoder passwordEncoder;
    @Autowired EventRecorder recorder;
    @Autowired RoomStateEventRepository roomStateEvents;

    private String hash;
    private Building building;
    private Building otherBuilding;
    private Floor floor;
    private Room room;
    private Room staffRoom;
    private User uwe;
    private User lena;

    @BeforeEach
    void setUp() {
        recorder.events.clear();
        recorder.released.clear();
        hash = passwordEncoder.encode(PASSWORD);
        uwe = users.save(new User("Uwe User", "uwe@test.local", hash, Role.USER));
        lena = users.save(new User("Lena Lehrende", "lena@test.local", hash, Role.USER));
        users.save(new User("Stella Student", "stella@test.local", hash, Role.STUDENT));

        building = buildings.save(new Building("Testgebäude", "Teststraße 1"));
        otherBuilding = buildings.save(new Building("Zweitgebäude", "Teststraße 2"));
        for (DayOfWeek day : List.of(DayOfWeek.MONDAY, DayOfWeek.TUESDAY, DayOfWeek.WEDNESDAY,
                DayOfWeek.THURSDAY, DayOfWeek.FRIDAY)) {
            openingHours.save(OpeningHours.forBuilding(building, day, LocalTime.of(7, 0), LocalTime.of(22, 0)));
        }
        floor = floors.save(new Floor(building, 0, "Erdgeschoss"));
        room = new Room(floor, "0.01 Lernraum", 6, AccessType.OPEN);
        room.setStudentBookable(true);
        room.setWalkMinutes(10);
        room = rooms.save(room);
        staffRoom = rooms.save(new Room(floor, "0.02 Besprechung", 8, AccessType.OPEN));
    }

    @AfterEach
    void tearDown() {
        // Freigaben schreiben Status-Events (INT-30); sie verweisen auf den Raum
        roomStateEvents.deleteAll();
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

    private String tokenFor(String email) {
        return rest.postForEntity("/api/v1/auth/login", Map.of("email", email, "password", PASSWORD),
                LoginResponse.class).getBody().accessToken();
    }

    private ResponseEntity<JsonNode> post(String token, Room room, Instant start, Instant end, Long networkBuildingId) {
        Map<String, Object> body = new HashMap<>();
        body.put("roomId", room.getId());
        body.put("start", start.toString());
        body.put("end", end.toString());
        body.put("networkBuildingId", networkBuildingId);
        return post(token, body);
    }

    private ResponseEntity<JsonNode> post(String token, Map<String, Object> body) {
        HttpHeaders headers = new HttpHeaders();
        if (token != null) {
            headers.setBearerAuth(token);
        }
        return rest.exchange("/api/v1/bookings", HttpMethod.POST, new HttpEntity<>(body, headers), JsonNode.class);
    }

    private ResponseEntity<JsonNode> post(String token, Room room, Instant start, Duration duration) {
        return post(token, room, start, start.plus(duration), null);
    }

    private static void assertFieldError(ResponseEntity<JsonNode> response, String field) {
        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(response.getBody().path("errors").has(field)).as("errors.%s in %s", field, response.getBody())
                .isTrue();
    }

    private static void assertConflict(ResponseEntity<JsonNode> response, String code) {
        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.CONFLICT);
        assertThat(response.getBody().path("code").asText()).isEqualTo(code);
    }

    private Booking stored(Room room, User user, Instant start, Duration duration, BookingStatus status) {
        Booking booking = new Booking(room, user, start, start.plus(duration), start.plus(Duration.ofMinutes(5)));
        booking.setStatus(status);
        return bookings.save(booking);
    }

    @Test
    void createsReservedBookingWithCheckinDeadlineAndPublishesEvent() {
        Instant start = at(MONDAY, 10, 0);

        ResponseEntity<JsonNode> response = post(tokenFor("uwe@test.local"), room, start, Duration.ofHours(1));

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.CREATED);
        JsonNode body = response.getBody();
        long id = body.get("id").asLong();
        assertThat(body.get("roomId").asLong()).isEqualTo(room.getId());
        assertThat(body.get("roomName").asText()).isEqualTo("0.01 Lernraum");
        assertThat(body.get("status").asText()).isEqualTo("RESERVED");
        assertThat(body.get("start").asText()).isEqualTo(start.toString());
        assertThat(body.get("end").asText()).isEqualTo(start.plus(Duration.ofHours(1)).toString());
        assertThat(body.get("checkinDeadline").asText()).isEqualTo(start.plus(Duration.ofMinutes(5)).toString());

        Booking saved = bookings.findById(id).orElseThrow();
        assertThat(saved.getStatus()).isEqualTo(BookingStatus.RESERVED);
        assertThat(saved.getCheckinDeadline()).isEqualTo(start.plus(Duration.ofMinutes(5)));

        assertThat(recorder.events).containsExactly(new BookingCreated(id, room.getId(), uwe.getId(), start,
                start.plus(Duration.ofHours(1)), start.plus(Duration.ofMinutes(5))));
    }

    @Test
    void inactiveOrUnknownRoomIsNotBookable() {
        String token = tokenFor("uwe@test.local");
        staffRoom.setActive(false);
        rooms.save(staffRoom);

        assertThat(post(token, staffRoom, at(MONDAY, 10, 0), Duration.ofHours(1)).getStatusCode())
                .isEqualTo(HttpStatus.NOT_FOUND);

        building.setActive(false);
        buildings.save(building);
        assertThat(post(token, room, at(MONDAY, 10, 0), Duration.ofHours(1)).getStatusCode())
                .isEqualTo(HttpStatus.NOT_FOUND);

        Map<String, Object> unknown = new HashMap<>(Map.of("roomId", 999_999, "start", at(MONDAY, 10, 0).toString(),
                "end", at(MONDAY, 11, 0).toString()));
        assertThat(post(token, unknown).getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);
        assertThat(bookings.count()).isZero();
    }

    @Test
    void studentCanOnlyBookRoomsWithStudentFlag() {
        String token = tokenFor("stella@test.local");

        assertThat(post(token, staffRoom, at(MONDAY, 10, 0), Duration.ofHours(1)).getStatusCode())
                .isEqualTo(HttpStatus.NOT_FOUND);
        assertThat(post(token, room, at(MONDAY, 10, 0), Duration.ofHours(1)).getStatusCode())
                .isEqualTo(HttpStatus.CREATED);
    }

    @Test
    void bookingMustLieWithinOpeningHours() {
        String token = tokenFor("uwe@test.local");

        assertFieldError(post(token, room, at(MONDAY, 6, 45), Duration.ofHours(1)), "start");
        assertFieldError(post(token, room, at(MONDAY, 21, 30), Duration.ofMinutes(45)), "start");
        // Samstag: keine Öffnungszeit für das Gebäude
        assertFieldError(post(token, room, at(MONDAY.plusDays(5), 10, 0), Duration.ofHours(1)), "start");
        assertThat(post(token, room, at(MONDAY, 21, 0), Duration.ofHours(1)).getStatusCode())
                .isEqualTo(HttpStatus.CREATED);

        // Raum-Eintrag überschreibt das Gebäude
        openingHours.save(OpeningHours.forRoom(staffRoom, DayOfWeek.MONDAY, LocalTime.of(12, 0), LocalTime.of(14, 0)));
        assertFieldError(post(token, staffRoom, at(MONDAY, 10, 0), Duration.ofHours(1)), "start");
        assertThat(post(token, staffRoom, at(MONDAY, 12, 0), Duration.ofHours(2)).getStatusCode())
                .isEqualTo(HttpStatus.CREATED);
    }

    @Test
    void durationIsLimitedAndEndMustFollowStart() {
        String token = tokenFor("uwe@test.local");
        Instant start = at(MONDAY, 10, 0);

        assertFieldError(post(token, room, start, Duration.ofMinutes(255)), "end");
        assertFieldError(post(token, room, start, start, null), "end");
        assertFieldError(post(token, room, start, start.minus(Duration.ofHours(1)), null), "end");
        assertThat(post(token, room, start, Duration.ofMinutes(240)).getStatusCode()).isEqualTo(HttpStatus.CREATED);
    }

    @Test
    void startMustBeOnQuarterHourGrid() {
        String token = tokenFor("uwe@test.local");

        assertFieldError(post(token, room, at(MONDAY, 10, 5), Duration.ofHours(1)), "start");
        assertFieldError(post(token, room, at(MONDAY, 10, 0).plusSeconds(30), Duration.ofHours(1)), "start");
        assertThat(post(token, room, at(MONDAY, 10, 45), Duration.ofMinutes(50)).getStatusCode())
                .isEqualTo(HttpStatus.CREATED);
    }

    @Test
    void advanceIsLimitedToMaxAdvanceDays() {
        String token = tokenFor("uwe@test.local");
        Instant latest = NOW.plus(Duration.ofDays(30));

        assertFieldError(post(token, room, latest.plus(Duration.ofMinutes(15)), Duration.ofHours(1)), "start");
        assertThat(post(token, room, latest, Duration.ofHours(1)).getStatusCode()).isEqualTo(HttpStatus.CREATED);
    }

    @Test
    void leadTimeDependsOnNetworkBuilding() {
        String uweToken = tokenFor("uwe@test.local");
        String lenaToken = tokenFor("lena@test.local");

        // nicht im MCI-Netz: 60 Minuten Mindestvorlauf
        assertFieldError(post(uweToken, staffRoom, at(MONDAY, 8, 45), at(MONDAY, 9, 45), null), "start");
        assertThat(post(uweToken, staffRoom, at(MONDAY, 9, 0), at(MONDAY, 10, 0), null).getStatusCode())
                .isEqualTo(HttpStatus.CREATED);

        // Netz eines anderen Gebäudes zählt wie außerhalb
        assertFieldError(post(lenaToken, room, at(MONDAY, 8, 15), at(MONDAY, 8, 45), otherBuilding.getId()), "start");
        // im Gebäude des Raums: Gehzeit (10 Minuten) als Vorlauf
        assertFieldError(post(lenaToken, room, at(MONDAY, 8, 0), at(MONDAY, 8, 30), building.getId()), "start");
        assertThat(post(lenaToken, room, at(MONDAY, 8, 15), at(MONDAY, 8, 45), building.getId()).getStatusCode())
                .isEqualTo(HttpStatus.CREATED);
    }

    private List<Room> extraRooms(int count) {
        List<Room> result = new ArrayList<>();
        for (int i = 0; i < count; i++) {
            result.add(rooms.save(new Room(floor, "1.%02d Raum".formatted(i), 4, AccessType.OPEN)));
        }
        return result;
    }

    /** Zwei Räume von 10 bis 11: ein dritter nur außerhalb dieses Zeitraums. */
    @Test
    void parallelLimitAppliesOnlyWithinOverlappingTime() {
        Room third = extraRooms(1).get(0);
        stored(room, uwe, at(MONDAY, 10, 0), Duration.ofHours(1), BookingStatus.RESERVED);
        stored(staffRoom, uwe, at(MONDAY, 10, 0), Duration.ofHours(1), BookingStatus.RESERVED);
        String token = tokenFor("uwe@test.local");

        ResponseEntity<JsonNode> conflict = post(token, third, at(MONDAY, 10, 30), Duration.ofHours(1));
        assertConflict(conflict, "LIMIT_REACHED");
        assertThat(conflict.getBody().path("title").asText()).isEqualTo("Buchungslimit erreicht");
        assertConflict(post(token, third, at(MONDAY, 9, 0), Duration.ofMinutes(75)), "LIMIT_REACHED");

        // angrenzend davor und danach, und an einem anderen Tag
        assertThat(post(token, third, at(MONDAY, 9, 0), Duration.ofHours(1)).getStatusCode())
                .isEqualTo(HttpStatus.CREATED);
        assertThat(post(token, third, at(MONDAY, 11, 0), Duration.ofHours(1)).getStatusCode())
                .isEqualTo(HttpStatus.CREATED);
        assertThat(post(token, third, at(MONDAY.plusDays(1), 10, 0), Duration.ofHours(1)).getStatusCode())
                .isEqualTo(HttpStatus.CREATED);
    }

    /** Zählt, wie viele Buchungen gleichzeitig laufen, nicht wie viele den Zeitraum irgendwo berühren. */
    @Test
    void backToBackBookingsDoNotRunInParallel() {
        List<Room> extra = extraRooms(2);
        stored(room, uwe, at(MONDAY, 10, 0), Duration.ofMinutes(30), BookingStatus.RESERVED);
        stored(staffRoom, uwe, at(MONDAY, 10, 30), Duration.ofMinutes(30), BookingStatus.RESERVED);
        String token = tokenFor("uwe@test.local");

        assertThat(post(token, extra.get(0), at(MONDAY, 10, 0), Duration.ofHours(1)).getStatusCode())
                .isEqualTo(HttpStatus.CREATED);
        assertConflict(post(token, extra.get(1), at(MONDAY, 10, 15), Duration.ofMinutes(30)), "LIMIT_REACHED");
    }

    @Test
    void parallelLimitCountsOnlyActiveBookings() {
        List<Room> extra = extraRooms(4);
        Booking checkedIn = new Booking(staffRoom, uwe, NOW.minus(Duration.ofMinutes(15)),
                at(MONDAY, 10, 0), NOW.minus(Duration.ofMinutes(10)));
        checkedIn.checkIn(NOW.minus(Duration.ofMinutes(14)), CheckinSource.APP);
        bookings.save(checkedIn);
        // zählen nicht: Frist abgelaufen (Job noch nicht gelaufen), storniert, freigegeben, abgeschlossen
        stored(room, uwe, NOW.minus(Duration.ofMinutes(30)), Duration.ofHours(3), BookingStatus.RESERVED);
        stored(extra.get(0), uwe, at(MONDAY, 9, 0), Duration.ofHours(1), BookingStatus.CANCELLED);
        stored(extra.get(0), uwe, at(MONDAY, 9, 0), Duration.ofHours(1), BookingStatus.RELEASED);
        stored(extra.get(1), uwe, at(MONDAY, 9, 0), Duration.ofHours(1), BookingStatus.COMPLETED);
        String token = tokenFor("uwe@test.local");

        assertThat(post(token, extra.get(2), at(MONDAY, 9, 0), Duration.ofHours(1)).getStatusCode())
                .isEqualTo(HttpStatus.CREATED);
        // jetzt laufen die eingecheckte und die neue Buchung gleichzeitig
        assertConflict(post(token, extra.get(3), at(MONDAY, 9, 0), Duration.ofHours(1)), "LIMIT_REACHED");
    }

    @Test
    void overlappingBookingIsRejectedWithConflictButAdjacentIsAllowed() {
        stored(room, lena, at(MONDAY, 10, 0), Duration.ofHours(1), BookingStatus.RESERVED);
        String token = tokenFor("uwe@test.local");

        ResponseEntity<JsonNode> conflict = post(token, room, at(MONDAY, 10, 30), Duration.ofHours(1));

        assertConflict(conflict, "ROOM_TAKEN");
        assertThat(conflict.getBody().path("title").asText()).isEqualTo("Raum bereits gebucht");
        assertThat(post(token, room, at(MONDAY, 11, 0), Duration.ofHours(1)).getStatusCode())
                .isEqualTo(HttpStatus.CREATED);
        assertThat(bookings.count()).isEqualTo(2);
        assertThat(recorder.events).hasSize(1);
    }

    /**
     * INT-30: Eine Reservierung mit abgelaufener Frist sperrt den Zeitraum über den Constraint, bis sie freigegeben
     * ist. Das Buchen gibt sie sofort frei, statt bis zum nächsten Lauf des Freigabe-Jobs 409 zu antworten.
     */
    @Test
    void bookingReleasesExpiredReservationInTheSameSlot() {
        Booking noShow = stored(room, lena, at(MONDAY, 7, 45), Duration.ofHours(2), BookingStatus.RESERVED);
        Booking otherRoom = stored(staffRoom, lena, at(MONDAY, 7, 45), Duration.ofHours(2), BookingStatus.RESERVED);

        ResponseEntity<JsonNode> response = post(tokenFor("uwe@test.local"), room, at(MONDAY, 8, 15),
                at(MONDAY, 9, 0), building.getId());

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.CREATED);
        assertThat(bookings.findById(noShow.getId()).orElseThrow().getStatus()).isEqualTo(BookingStatus.RELEASED);
        assertThat(recorder.released).containsExactly(new BookingReleased(noShow.getId(), room.getId(), lena.getId(),
                at(MONDAY, 7, 45), at(MONDAY, 9, 45), at(MONDAY, 7, 50)));
        // nur der gebuchte Raum; alles andere bleibt dem Freigabe-Job
        assertThat(bookings.findById(otherRoom.getId()).orElseThrow().getStatus()).isEqualTo(BookingStatus.RESERVED);
    }

    /** Eine Reservierung, deren Frist noch läuft, wird nicht freigegeben: weiter 409. */
    @Test
    void bookingDoesNotReleaseReservationWithRunningDeadline() {
        Booking running = stored(room, lena, at(MONDAY, 7, 58), Duration.ofHours(2), BookingStatus.RESERVED);

        ResponseEntity<JsonNode> response = post(tokenFor("uwe@test.local"), room, at(MONDAY, 8, 15),
                at(MONDAY, 9, 0), building.getId());

        assertConflict(response, "ROOM_TAKEN");
        assertThat(bookings.findById(running.getId()).orElseThrow().getStatus()).isEqualTo(BookingStatus.RESERVED);
        assertThat(recorder.released).isEmpty();
    }

    @Test
    void invalidRequestsAreRejected() {
        String token = tokenFor("uwe@test.local");

        ResponseEntity<JsonNode> missing = post(token, new HashMap<>(Map.of("start", at(MONDAY, 10, 0).toString())));
        assertFieldError(missing, "roomId");
        assertThat(missing.getBody().path("errors").has("end")).isTrue();
        assertThat(post(null, room, at(MONDAY, 10, 0), Duration.ofHours(1)).getStatusCode())
                .isEqualTo(HttpStatus.UNAUTHORIZED);
    }

    /**
     * Mehrere Personen buchen gleichzeitig denselben Raum: genau eine Buchung gewinnt, der Rest bekommt 409. Ohne
     * {@code RoomBookingLock} endet das oft in einem Deadlock (40P01) statt 409, aber nicht in jedem Lauf; deshalb
     * mehrfach.
     */
    @RepeatedTest(5)
    void parallelBookingsOfSameRoomLeaveExactlyOneWinner() throws Exception {
        List<User> racers = new ArrayList<>();
        for (int i = 0; i < 6; i++) {
            racers.add(users.save(new User("Racer " + i, "racer" + i + "@test.local", hash, Role.USER)));
        }
        CreateBookingRequest request = new CreateBookingRequest(room.getId(), at(MONDAY, 10, 0), at(MONDAY, 11, 0),
                null);

        List<Object> results = race(racers.stream().map(u -> (Attempt) () -> bookingService.create(u.getId(), request))
                .toList());

        assertThat(results).filteredOn(r -> !(r instanceof Throwable)).hasSize(1);
        assertThat(results).filteredOn(BookingConflictException.class::isInstance)
                .allSatisfy(r -> assertThat(((BookingConflictException) r).getCode())
                        .isEqualTo(BookingConflictException.Code.ROOM_TAKEN))
                .hasSize(5);
        assertThat(bookings.count()).isEqualTo(1);
    }

    /** Eine Person bucht gleichzeitig sechs Räume: die Sperre auf dem Nutzer lässt nur das Limit (2) durch. */
    @Test
    void parallelBookingsOfSameUserRespectLimit() throws Exception {
        List<Room> manyRooms = new ArrayList<>(List.of(room, staffRoom));
        manyRooms.addAll(extraRooms(4));

        List<Object> results = race(manyRooms.stream().map(r -> (Attempt) () -> bookingService.create(uwe.getId(),
                new CreateBookingRequest(r.getId(), at(MONDAY, 10, 0), at(MONDAY, 11, 0), null))).toList());

        assertThat(results).filteredOn(r -> !(r instanceof Throwable)).hasSize(2);
        assertThat(results).filteredOn(BookingConflictException.class::isInstance)
                .allSatisfy(r -> assertThat(((BookingConflictException) r).getCode())
                        .isEqualTo(BookingConflictException.Code.LIMIT_REACHED))
                .hasSize(4);
        assertThat(bookings.count()).isEqualTo(2);
    }

    @FunctionalInterface
    private interface Attempt {
        Object run();
    }

    /** Startet alle Versuche gleichzeitig in eigenen Threads; Ergebnis ist die Antwort oder die Exception. */
    private static List<Object> race(List<Attempt> attempts) throws Exception {
        ExecutorService executor = Executors.newFixedThreadPool(attempts.size());
        CountDownLatch ready = new CountDownLatch(attempts.size());
        CountDownLatch go = new CountDownLatch(1);
        try {
            List<Future<Object>> futures = new ArrayList<>();
            for (Attempt attempt : attempts) {
                futures.add(executor.submit(() -> {
                    ready.countDown();
                    go.await();
                    try {
                        return attempt.run();
                    } catch (RuntimeException ex) {
                        return ex;
                    }
                }));
            }
            ready.await(10, TimeUnit.SECONDS);
            go.countDown();
            List<Object> results = new ArrayList<>();
            for (Future<Object> future : futures) {
                results.add(future.get(30, TimeUnit.SECONDS));
            }
            return results;
        } finally {
            executor.shutdownNow();
        }
    }
}
