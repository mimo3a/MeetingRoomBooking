package at.mci.meetingroombooking;

import static org.assertj.core.api.Assertions.assertThat;

import at.mci.meetingroombooking.booking.Booking;
import at.mci.meetingroombooking.booking.BookingRepository;
import at.mci.meetingroombooking.booking.CheckinSource;
import at.mci.meetingroombooking.devices.Device;
import at.mci.meetingroombooking.devices.DeviceRoute;
import at.mci.meetingroombooking.devices.DeviceService;
import at.mci.meetingroombooking.devices.DeviceUnavailableException;
import at.mci.meetingroombooking.devices.RoomDeviceController;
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
import com.fasterxml.jackson.databind.JsonNode;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;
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
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;

/**
 * INT-37: Geräte folgen der Buchungslage (Check-in, Auschecken, Ablauf, Nachlauf), manuelle Lüftungsübersteuerung,
 * Wiederholen unbestätigter Befehle, Ereignislog. Geräte-Aufgaben laufen hier synchron
 * ({@link TestcontainersConfiguration#inlineDeviceTaskRunner()}); den Abgleich-Job ruft der Test selbst auf.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@Import({TestcontainersConfiguration.class, DevicesIntegrationTest.Config.class})
class DevicesIntegrationTest {

    private static final String PASSWORD = "geheim123";
    private static final Instant START = Instant.now().plus(7, ChronoUnit.DAYS).truncatedTo(ChronoUnit.HOURS);

    /** Uhr, die der Test vorstellen kann (Nachlauf, Ablauf einer Buchung). */
    static class MutableClock extends Clock {

        volatile Instant now = START;

        @Override
        public ZoneId getZone() {
            return ZoneOffset.UTC;
        }

        @Override
        public Clock withZone(ZoneId zone) {
            return this;
        }

        @Override
        public Instant instant() {
            return now;
        }
    }

    /** Echter Adapter für ein Gerät eines Raums, wie später KNX (INT-89): zählt Befehle, kann scheitern. */
    static class FakeLightRoute implements DeviceRoute, RoomDeviceController {

        volatile long roomId = -1;
        volatile int failuresLeft;
        volatile Boolean reportedState;
        final List<String> commands = new CopyOnWriteArrayList<>();

        @Override
        public boolean handles(long roomId, Device device) {
            return roomId == this.roomId && device == Device.LIGHT;
        }

        @Override
        public RoomDeviceController controller() {
            return this;
        }

        @Override
        public void setLight(long roomId, boolean on) {
            if (failuresLeft > 0) {
                failuresLeft--;
                throw new DeviceUnavailableException("Timeout");
            }
            commands.add(on ? "ON" : "OFF");
        }

        @Override
        public Optional<Boolean> readState(long roomId, Device device) {
            return Optional.ofNullable(reportedState);
        }

        @Override
        public void unlockDoor(long roomId) {
            throw new UnsupportedOperationException();
        }

        @Override
        public void lockDoor(long roomId) {
            throw new UnsupportedOperationException();
        }

        @Override
        public void setVentilation(long roomId, boolean on) {
            throw new UnsupportedOperationException();
        }
    }

    @TestConfiguration(proxyBeanMethods = false)
    static class Config {

        @Bean
        @Primary
        MutableClock mutableClock() {
            return new MutableClock();
        }

        @Bean
        FakeLightRoute fakeLightRoute() {
            return new FakeLightRoute();
        }
    }

    @Autowired TestRestTemplate rest;
    @Autowired JdbcTemplate jdbc;
    @Autowired PasswordEncoder passwordEncoder;
    @Autowired UserRepository users;
    @Autowired BuildingRepository buildings;
    @Autowired FloorRepository floors;
    @Autowired RoomRepository rooms;
    @Autowired BookingRepository bookings;
    @Autowired DeviceService deviceService;
    @Autowired MutableClock clock;
    @Autowired FakeLightRoute lightRoute;

    private User uwe;
    private User lena;
    private Room digital;
    private Room open;
    private Room staffOnly;

    @BeforeEach
    void setUp() {
        clearDatabase();
        clock.now = START;
        lightRoute.roomId = -1;
        lightRoute.failuresLeft = 0;
        lightRoute.reportedState = null;
        lightRoute.commands.clear();

        String hash = passwordEncoder.encode(PASSWORD);
        uwe = users.save(new User("Uwe User", "uwe@test.local", hash, Role.USER));
        lena = users.save(new User("Lena Lehrende", "lena@test.local", hash, Role.USER));
        users.save(new User("Ada Admin", "ada@test.local", hash, Role.ADMIN));
        users.save(new User("Stella Student", "stella@test.local", hash, Role.STUDENT));

        Building building = buildings.save(new Building("MCI I", null));
        Floor floor = floors.save(new Floor(building, 1, "1. OG"));
        digital = new Room(floor, "1.04 Meeting", 8, AccessType.DIGITAL);
        digital.setStudentBookable(true);
        digital = rooms.save(digital);
        open = new Room(floor, "1.05 Offen", 6, AccessType.OPEN);
        open.setStudentBookable(true);
        open = rooms.save(open);
        staffOnly = rooms.save(new Room(floor, "1.06 Besprechung", 6, AccessType.DIGITAL));
    }

    @AfterEach
    void tearDown() {
        clearDatabase();
    }

    private void clearDatabase() {
        jdbc.execute("TRUNCATE device_event, room_device_state, booking, room, floor, building, app_user "
                + "RESTART IDENTITY CASCADE");
    }

    // ---------- Hilfsmethoden ----------

    /** Reservierung, die um START beginnt und eine Stunde dauert. */
    private Booking reservation(Room room, User user) {
        return bookings.save(new Booking(room, user, START, START.plus(Duration.ofHours(1)),
                START.plus(Duration.ofMinutes(5))));
    }

    /** Laufende eingecheckte Buchung, direkt in der DB (ohne Ereignis). */
    private Booking checkedInWithoutEvent(Room room, User user) {
        Booking booking = new Booking(room, user, START, START.plus(Duration.ofHours(1)),
                START.plus(Duration.ofMinutes(5)));
        booking.checkIn(START.plus(Duration.ofMinutes(1)), CheckinSource.APP);
        return bookings.save(booking);
    }

    private String tokenFor(String email) {
        return rest.postForEntity("/api/v1/auth/login", Map.of("email", email, "password", PASSWORD),
                LoginResponse.class).getBody().accessToken();
    }

    private ResponseEntity<JsonNode> call(HttpMethod method, String path, String token, Object body) {
        HttpHeaders headers = new HttpHeaders();
        headers.setBearerAuth(token);
        return rest.exchange(path, method, new HttpEntity<>(body, headers), JsonNode.class);
    }

    private void checkIn(Booking booking, String token) {
        clock.now = START.plus(Duration.ofMinutes(1));
        assertThat(call(HttpMethod.POST, "/api/v1/bookings/" + booking.getId() + "/checkin", token, null)
                .getStatusCode()).isEqualTo(HttpStatus.OK);
    }

    private JsonNode devices(Room room, String token) {
        ResponseEntity<JsonNode> response = call(HttpMethod.GET, "/api/v1/rooms/" + room.getId() + "/devices", token,
                null);
        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.OK);
        return response.getBody();
    }

    private static JsonNode device(JsonNode devices, String name) {
        for (JsonNode node : devices.get("devices")) {
            if (node.get("device").asText().equals(name)) {
                return node;
            }
        }
        throw new AssertionError("Gerät fehlt: " + name);
    }

    private static boolean on(JsonNode devices, String name) {
        return device(devices, name).get("on").asBoolean();
    }

    /** Ereignislog als „GERÄT AKTION AUSLÖSER“, älteste zuerst. */
    private List<String> eventLog(Room room) {
        return jdbc.queryForList("SELECT device || ' ' || action || ' ' || actor FROM device_event "
                + "WHERE room_id = ? ORDER BY id", String.class, room.getId());
    }

    // ---------- Tests ----------

    @Test
    void checkInUnlocksDoorAndSwitchesLightAndVentilationOn() {
        Booking booking = reservation(digital, uwe);
        String token = tokenFor("uwe@test.local");

        checkIn(booking, token);

        JsonNode state = devices(digital, token);
        assertThat(state.get("controlled").asBoolean()).isTrue();
        assertThat(state.get("ventilationOverridable").asBoolean()).isTrue();
        assertThat(on(state, "DOOR")).isTrue();
        assertThat(on(state, "LIGHT")).isTrue();
        assertThat(on(state, "VENTILATION")).isTrue();
        assertThat(device(state, "LIGHT").get("pending").asBoolean()).isFalse();
        assertThat(device(state, "LIGHT").get("reported").asBoolean()).isTrue();
        assertThat(eventLog(digital)).containsExactlyInAnyOrder("DOOR UNLOCK SYSTEM", "LIGHT ON SYSTEM",
                "VENTILATION ON SYSTEM");
    }

    @Test
    void checkoutLocksDoorAndSwitchesLightOffVentilationAfterFollowUp() {
        Booking booking = reservation(digital, uwe);
        String token = tokenFor("uwe@test.local");
        checkIn(booking, token);

        clock.now = START.plus(Duration.ofMinutes(20));
        Instant checkoutAt = clock.now;
        assertThat(call(HttpMethod.POST, "/api/v1/bookings/" + booking.getId() + "/checkout", token, null)
                .getStatusCode()).isEqualTo(HttpStatus.OK);

        JsonNode state = devices(digital, token);
        assertThat(on(state, "DOOR")).isFalse();
        assertThat(on(state, "LIGHT")).isFalse();
        assertThat(on(state, "VENTILATION")).isTrue();
        assertThat(Instant.parse(device(state, "VENTILATION").get("offAt").asText()))
                .isEqualTo(checkoutAt.plus(Duration.ofMinutes(10)));

        clock.now = checkoutAt.plus(Duration.ofMinutes(9));
        deviceService.reconcileAndSendAll();
        assertThat(on(devices(digital, token), "VENTILATION")).isTrue();

        clock.now = checkoutAt.plus(Duration.ofMinutes(10));
        deviceService.reconcileAndSendAll();
        JsonNode after = devices(digital, token);
        assertThat(on(after, "VENTILATION")).isFalse();
        assertThat(device(after, "VENTILATION").get("offAt").isNull()).isTrue();
        assertThat(eventLog(digital)).containsSubsequence("DOOR LOCK SYSTEM", "VENTILATION OFF SYSTEM");
        assertThat(eventLog(digital)).contains("LIGHT OFF SYSTEM");
    }

    @Test
    void bookingThatEndsWithoutEventIsSwitchedOffByTheReconcileJob() {
        checkedInWithoutEvent(digital, uwe);
        String token = tokenFor("uwe@test.local");

        clock.now = START.plus(Duration.ofMinutes(30));
        deviceService.reconcileAndSendAll();
        assertThat(on(devices(digital, token), "LIGHT")).isTrue();

        clock.now = START.plus(Duration.ofHours(1));
        deviceService.reconcileAndSendAll();
        JsonNode ended = devices(digital, token);
        assertThat(on(ended, "DOOR")).isFalse();
        assertThat(on(ended, "LIGHT")).isFalse();
        assertThat(on(ended, "VENTILATION")).isTrue();

        clock.now = START.plus(Duration.ofMinutes(70));
        deviceService.reconcileAndSendAll();
        assertThat(on(devices(digital, token), "VENTILATION")).isFalse();
    }

    @Test
    void roomsWithoutDigitalAccessHaveNoDevices() {
        Booking booking = reservation(open, uwe);
        String token = tokenFor("uwe@test.local");

        checkIn(booking, token);
        deviceService.reconcileAndSendAll();

        JsonNode state = devices(open, token);
        assertThat(state.get("controlled").asBoolean()).isFalse();
        assertThat(state.get("devices")).isEmpty();
        assertThat(eventLog(open)).isEmpty();
        assertThat(jdbc.queryForObject("SELECT count(*) FROM room_device_state", Integer.class)).isZero();
        assertThat(call(HttpMethod.POST, "/api/v1/rooms/" + open.getId() + "/devices/ventilation", token,
                Map.of("on", false)).getStatusCode()).isEqualTo(HttpStatus.CONFLICT);
    }

    @Test
    void ownerCanOverrideVentilationAndTheSystemKeepsItUntilTheEnd() {
        Booking booking = reservation(digital, uwe);
        String uweToken = tokenFor("uwe@test.local");
        checkIn(booking, uweToken);

        ResponseEntity<JsonNode> off = call(HttpMethod.POST, "/api/v1/rooms/" + digital.getId()
                + "/devices/ventilation", uweToken, Map.of("on", false));
        assertThat(off.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(on(off.getBody(), "VENTILATION")).isFalse();
        assertThat(device(off.getBody(), "VENTILATION").get("changedBy").asText()).isEqualTo("USER");

        clock.now = START.plus(Duration.ofMinutes(30));
        deviceService.reconcileAndSendAll();
        assertThat(on(devices(digital, uweToken), "VENTILATION")).isFalse();
        assertThat(eventLog(digital)).contains("VENTILATION OFF USER");

        // nach dem Ende übernimmt wieder das System; der nächste Check-in schaltet die Lüftung an
        clock.now = START.plus(Duration.ofHours(1));
        deviceService.reconcileAndSendAll();
        JsonNode ended = devices(digital, uweToken);
        assertThat(device(ended, "VENTILATION").get("changedBy").asText()).isEqualTo("SYSTEM");
        assertThat(ended.get("ventilationOverridable").asBoolean()).isFalse();
    }

    @Test
    void onlyTheCheckedInOwnerMayOverrideVentilation() {
        String path = "/api/v1/rooms/" + digital.getId() + "/devices/ventilation";
        String uweToken = tokenFor("uwe@test.local");
        String lenaToken = tokenFor("lena@test.local");
        Booking booking = reservation(digital, uwe);

        clock.now = START.plus(Duration.ofMinutes(1));
        assertThat(call(HttpMethod.POST, path, uweToken, Map.of("on", true)).getStatusCode())
                .isEqualTo(HttpStatus.CONFLICT);

        checkIn(booking, uweToken);
        assertThat(call(HttpMethod.POST, path, lenaToken, Map.of("on", false)).getStatusCode())
                .isEqualTo(HttpStatus.FORBIDDEN);
        assertThat(devices(digital, lenaToken).get("ventilationOverridable").asBoolean()).isFalse();
        assertThat(call(HttpMethod.POST, path, uweToken, Map.of()).getStatusCode())
                .isEqualTo(HttpStatus.BAD_REQUEST);
    }

    /** INT-101: Das Licht schaltet die buchende Person während der Buchung selbst; Auschecken macht es aus. */
    @Test
    void ownerCanSwitchTheLightDuringTheBookingAndCheckoutSwitchesItOff() {
        String path = "/api/v1/rooms/" + digital.getId() + "/devices/light";
        Booking booking = reservation(digital, uwe);
        String uweToken = tokenFor("uwe@test.local");
        String lenaToken = tokenFor("lena@test.local");

        clock.now = START.plus(Duration.ofMinutes(1));
        ResponseEntity<JsonNode> early = call(HttpMethod.POST, path, uweToken, Map.of("on", true));
        assertThat(early.getStatusCode()).isEqualTo(HttpStatus.CONFLICT);
        assertThat(early.getBody().get("detail").asText())
                .isEqualTo("Das Licht lässt sich nur während einer eingecheckten Buchung steuern.");

        checkIn(booking, uweToken);
        assertThat(devices(digital, uweToken).get("lightOverridable").asBoolean()).isTrue();
        assertThat(devices(digital, lenaToken).get("lightOverridable").asBoolean()).isFalse();
        assertThat(call(HttpMethod.POST, path, lenaToken, Map.of("on", false)).getStatusCode())
                .isEqualTo(HttpStatus.FORBIDDEN);

        ResponseEntity<JsonNode> off = call(HttpMethod.POST, path, uweToken, Map.of("on", false));
        assertThat(off.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(on(off.getBody(), "LIGHT")).isFalse();
        assertThat(device(off.getBody(), "LIGHT").get("changedBy").asText()).isEqualTo("USER");
        // Die Lüftung bleibt davon unberührt
        assertThat(on(off.getBody(), "VENTILATION")).isTrue();

        // Der Abgleich-Job dreht die Wahl während der Buchung nicht zurück
        clock.now = START.plus(Duration.ofMinutes(20));
        deviceService.reconcileAndSendAll();
        assertThat(on(devices(digital, uweToken), "LIGHT")).isFalse();

        assertThat(call(HttpMethod.POST, path, uweToken, Map.of("on", true)).getStatusCode())
                .isEqualTo(HttpStatus.OK);
        deviceService.reconcileAndSendAll();
        assertThat(on(devices(digital, uweToken), "LIGHT")).isTrue();
        assertThat(eventLog(digital)).containsSubsequence("LIGHT ON SYSTEM", "LIGHT OFF USER", "LIGHT ON USER");

        clock.now = START.plus(Duration.ofMinutes(30));
        assertThat(call(HttpMethod.POST, "/api/v1/bookings/" + booking.getId() + "/checkout", uweToken, null)
                .getStatusCode()).isEqualTo(HttpStatus.OK);
        JsonNode ended = devices(digital, uweToken);
        assertThat(on(ended, "LIGHT")).isFalse();
        assertThat(device(ended, "LIGHT").get("changedBy").asText()).isEqualTo("SYSTEM");
        assertThat(ended.get("lightOverridable").asBoolean()).isFalse();
        assertThat(eventLog(digital)).containsSubsequence("LIGHT ON USER", "LIGHT OFF SYSTEM");
    }

    @Test
    void studentsSeeOnlyTheirRoomsAndAdminsGetTheEventLog() {
        String studentToken = tokenFor("stella@test.local");
        assertThat(call(HttpMethod.GET, "/api/v1/rooms/" + staffOnly.getId() + "/devices", studentToken, null)
                .getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);
        assertThat(devices(digital, studentToken).get("controlled").asBoolean()).isTrue();
        assertThat(call(HttpMethod.GET, "/api/v1/rooms/999999/devices", studentToken, null).getStatusCode())
                .isEqualTo(HttpStatus.NOT_FOUND);

        checkIn(reservation(digital, uwe), tokenFor("uwe@test.local"));
        String adminToken = tokenFor("ada@test.local");
        JsonNode page = call(HttpMethod.GET, "/api/v1/admin/devices/events?room=" + digital.getId() + "&size=2",
                adminToken, null).getBody();
        assertThat(page.get("totalElements").asLong()).isEqualTo(3);
        assertThat(page.get("totalPages").asInt()).isEqualTo(2);
        assertThat(page.get("content")).hasSize(2);
        assertThat(page.get("content").get(0).get("roomName").asText()).isEqualTo("1.04 Meeting");
        assertThat(call(HttpMethod.GET, "/api/v1/admin/devices/events?room=" + open.getId(), adminToken, null)
                .getBody().get("content")).isEmpty();
        assertThat(call(HttpMethod.GET, "/api/v1/admin/devices/events?size=0", adminToken, null).getStatusCode())
                .isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(call(HttpMethod.GET, "/api/v1/admin/devices/events", studentToken, null).getStatusCode())
                .isEqualTo(HttpStatus.FORBIDDEN);
    }

    @Test
    void cancellingAnotherReservationDoesNotSwitchOffARoomInUse() {
        checkedInWithoutEvent(digital, uwe);
        clock.now = START.plus(Duration.ofMinutes(10));
        deviceService.reconcileAndSendAll();
        Booking later = bookings.save(new Booking(digital, lena, START.plus(Duration.ofHours(2)),
                START.plus(Duration.ofHours(3)), START.plus(Duration.ofMinutes(125))));

        assertThat(call(HttpMethod.DELETE, "/api/v1/bookings/" + later.getId(), tokenFor("lena@test.local"), null)
                .getStatusCode().is2xxSuccessful()).isTrue();

        JsonNode state = devices(digital, tokenFor("uwe@test.local"));
        assertThat(on(state, "DOOR")).isTrue();
        assertThat(on(state, "LIGHT")).isTrue();
    }

    @Test
    void unconfirmedCommandsAreRetriedButDifferingReportsAreNotForced() {
        lightRoute.roomId = digital.getId();
        lightRoute.failuresLeft = 2;
        Booking booking = reservation(digital, uwe);
        String token = tokenFor("uwe@test.local");

        checkIn(booking, token);
        assertThat(device(devices(digital, token), "LIGHT").get("pending").asBoolean()).isTrue();
        assertThat(eventLog(digital)).doesNotContain("LIGHT ON SYSTEM").contains("DOOR UNLOCK SYSTEM");

        deviceService.reconcileAndSendAll();
        assertThat(lightRoute.commands).isEmpty();
        deviceService.reconcileAndSendAll();
        assertThat(lightRoute.commands).containsExactly("ON");
        assertThat(device(devices(digital, token), "LIGHT").get("pending").asBoolean()).isFalse();

        // Gerät meldet AUS (z. B. Taster am Aktor): anzeigen und einmal loggen, aber nicht erneut senden
        lightRoute.reportedState = false;
        deviceService.reconcileAndSendAll();
        deviceService.reconcileAndSendAll();
        JsonNode light = device(devices(digital, token), "LIGHT");
        assertThat(light.get("on").asBoolean()).isTrue();
        assertThat(light.get("reported").asBoolean()).isFalse();
        assertThat(light.get("pending").asBoolean()).isFalse();
        assertThat(lightRoute.commands).containsExactly("ON");
        assertThat(eventLog(digital).stream().filter(e -> e.startsWith("LIGHT")).toList())
                .containsExactly("LIGHT ON SYSTEM", "LIGHT REPORTED_OFF SYSTEM");

        // die anderen Geräte desselben Raums laufen weiter über die Simulation
        List<String> doorEvents = new ArrayList<>(eventLog(digital));
        doorEvents.removeIf(e -> !e.startsWith("DOOR"));
        assertThat(doorEvents).containsExactly("DOOR UNLOCK SYSTEM");
    }
}
