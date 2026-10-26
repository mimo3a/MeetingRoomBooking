package at.mci.meetingroombooking;

import static org.assertj.core.api.Assertions.assertThat;

import at.mci.meetingroombooking.booking.Booking;
import at.mci.meetingroombooking.booking.BookingRepository;
import at.mci.meetingroombooking.devices.DeviceService;
import at.mci.meetingroombooking.devices.FakePi;
import at.mci.meetingroombooking.facility.Room;
import at.mci.meetingroombooking.facility.RoomRepository;
import at.mci.meetingroombooking.identity.LoginResponse;
import at.mci.meetingroombooking.identity.Role;
import at.mci.meetingroombooking.identity.User;
import at.mci.meetingroombooking.identity.UserRepository;
import com.fasterxml.jackson.databind.JsonNode;
import java.io.IOException;
import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.AfterAll;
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
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

/**
 * INT-89: Licht des KNX-Demoraums über einen nachgebauten Pi ({@link FakePi}), Tür und Lüftung simuliert. Der
 * Raum 9001 kommt aus {@code src/test/resources/db/knx-test}, damit die Startprüfung ihn findet. Geräte-Aufgaben
 * laufen synchron ({@link TestcontainersConfiguration#inlineDeviceTaskRunner()}), den Abgleich-Job ruft der Test.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
        "devices.knx.enabled=true",
        "devices.knx.room-id=9001",
        "devices.knx.connect-timeout=500ms",
        "devices.knx.read-timeout=500ms",
        "spring.flyway.locations=classpath:db/migration,classpath:db/knx-test"})
@Import(TestcontainersConfiguration.class)
class KnxDevicesIntegrationTest {

    private static final String PASSWORD = "geheim123";
    private static final FakePi PI = startPi();

    private static FakePi startPi() {
        try {
            return new FakePi();
        } catch (IOException e) {
            throw new IllegalStateException(e);
        }
    }

    @DynamicPropertySource
    static void piAddress(DynamicPropertyRegistry registry) {
        registry.add("devices.knx.base-url", PI::baseUrl);
    }

    @AfterAll
    static void stopPi() {
        PI.close();
    }

    @Autowired TestRestTemplate rest;
    @Autowired JdbcTemplate jdbc;
    @Autowired PasswordEncoder passwordEncoder;
    @Autowired UserRepository users;
    @Autowired RoomRepository rooms;
    @Autowired BookingRepository bookings;
    @Autowired DeviceService deviceService;

    private Room knxRoom;
    private User uwe;
    private String token;

    @BeforeEach
    void setUp() {
        clearDatabase();
        PI.reset();
        knxRoom = rooms.findById(9001L).orElseThrow();
        uwe = users.save(new User("Uwe User", "uwe@test.local", passwordEncoder.encode(PASSWORD), Role.USER));
        token = rest.postForEntity("/api/v1/auth/login", Map.of("email", "uwe@test.local", "password", PASSWORD),
                LoginResponse.class).getBody().accessToken();
    }

    @AfterEach
    void tearDown() {
        clearDatabase();
    }

    /** Alles außer dem Demoraum aus der Test-Migration. */
    private void clearDatabase() {
        jdbc.execute("TRUNCATE device_event, room_device_state, booking, app_user RESTART IDENTITY CASCADE");
    }

    // ---------- Hilfsmethoden ----------

    /** Reservierung, die vor einer Minute begann; Check-in ist also gerade möglich. */
    private Booking runningReservation() {
        Instant start = Instant.now().truncatedTo(ChronoUnit.SECONDS).minus(Duration.ofMinutes(1));
        return bookings.save(new Booking(knxRoom, uwe, start, start.plus(Duration.ofHours(1)),
                start.plus(Duration.ofMinutes(5))));
    }

    private ResponseEntity<JsonNode> post(String path) {
        HttpHeaders headers = new HttpHeaders();
        headers.setBearerAuth(token);
        return rest.exchange(path, HttpMethod.POST, new HttpEntity<>(headers), JsonNode.class);
    }

    private ResponseEntity<JsonNode> checkIn(Booking booking) {
        return post("/api/v1/bookings/" + booking.getId() + "/checkin");
    }

    private JsonNode light() {
        HttpHeaders headers = new HttpHeaders();
        headers.setBearerAuth(token);
        JsonNode body = rest.exchange("/api/v1/rooms/9001/devices", HttpMethod.GET, new HttpEntity<>(headers),
                JsonNode.class).getBody();
        for (JsonNode device : body.get("devices")) {
            if (device.get("device").asText().equals("LIGHT")) {
                return device;
            }
        }
        throw new AssertionError("LIGHT fehlt");
    }

    private List<String> eventLog() {
        return jdbc.queryForList("SELECT device || ' ' || action FROM device_event WHERE room_id = 9001 ORDER BY id",
                String.class);
    }

    // ---------- Tests ----------

    @Test
    void checkInSwitchesTheKnxLightAndSimulatesDoorAndVentilation() {
        PI.state = FakePi.state(1);

        assertThat(checkIn(runningReservation()).getStatusCode()).isEqualTo(HttpStatus.OK);

        assertThat(PI.sent).containsExactly(1);
        JsonNode light = light();
        assertThat(light.get("on").asBoolean()).isTrue();
        assertThat(light.get("pending").asBoolean()).isFalse();
        assertThat(light.get("reported").asBoolean()).isTrue();
        assertThat(eventLog()).containsExactlyInAnyOrder("DOOR UNLOCK", "LIGHT ON", "VENTILATION ON");
    }

    @Test
    void checkoutSwitchesTheKnxLightOff() {
        PI.state = FakePi.state(1);
        Booking booking = runningReservation();
        checkIn(booking);
        PI.state = FakePi.state(0);

        assertThat(post("/api/v1/bookings/" + booking.getId() + "/checkout").getStatusCode())
                .isEqualTo(HttpStatus.OK);

        assertThat(PI.sent).containsExactly(1, 0);
        assertThat(light().get("on").asBoolean()).isFalse();
        assertThat(light().get("reported").asBoolean()).isFalse();
    }

    @Test
    void badGatewayDoesNotBreakTheCheckInAndTheReconcileRetries() {
        PI.sendStatus = 502;
        PI.sendBody = "{\"ok\": false, \"error\": \"knxd nicht erreichbar\"}";

        assertThat(checkIn(runningReservation()).getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(light().get("pending").asBoolean()).isTrue();
        assertThat(eventLog()).doesNotContain("LIGHT ON").contains("DOOR UNLOCK");

        deviceService.reconcileAndSendAll();
        assertThat(PI.sendAttempts).containsExactly(1, 1);
        assertThat(light().get("pending").asBoolean()).isTrue();

        PI.sendStatus = 200;
        PI.sendBody = FakePi.OK;
        PI.state = FakePi.state(1);
        deviceService.reconcileAndSendAll();
        assertThat(PI.sent).containsExactly(1);
        assertThat(light().get("pending").asBoolean()).isFalse();
        assertThat(eventLog()).contains("LIGHT ON");

        deviceService.reconcileAndSendAll();
        assertThat(PI.sent).containsExactly(1);
    }

    @Test
    void timeoutDoesNotBreakTheCheckInAndTheReconcileRetries() {
        PI.sendDelayMillis = 1500;

        assertThat(checkIn(runningReservation()).getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(light().get("pending").asBoolean()).isTrue();

        PI.sendDelayMillis = 0;
        PI.state = FakePi.state(1);
        deviceService.reconcileAndSendAll();
        assertThat(light().get("pending").asBoolean()).isFalse();
    }

    @Test
    void staleFeedbackIsReadAgainUntilItMatches() {
        // Der Aktor meldet langsamer, als der Adapter nach dem Befehl nachliest: zuerst noch der alte Wert
        PI.state = FakePi.state(0);
        checkIn(runningReservation());
        assertThat(light().get("reported").asBoolean()).isFalse();
        assertThat(eventLog()).contains("LIGHT REPORTED_OFF");

        PI.state = FakePi.state(1);
        deviceService.reconcileAndSendAll();

        JsonNode light = light();
        assertThat(light.get("reported").asBoolean()).isTrue();
        assertThat(light.get("pending").asBoolean()).isFalse();
        assertThat(PI.sent).containsExactly(1);
    }
}
