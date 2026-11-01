package at.mci.meetingroombooking;

import static org.assertj.core.api.Assertions.assertThat;

import at.mci.meetingroombooking.booking.Booking;
import at.mci.meetingroombooking.booking.BookingRepository;
import at.mci.meetingroombooking.booking.BookingStatus;
import at.mci.meetingroombooking.booking.DoorPins;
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
import com.fasterxml.jackson.databind.JsonNode;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Map;
import org.junit.jupiter.api.AfterEach;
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

/**
 * INT-36: Mit {@code devices.door-simulator.enabled=false} nimmt der Türsystem-Simulator nichts an, auch keinen
 * gültigen PIN im Check-in-Fenster; die Tür sieht die Eingabe gar nicht (kein Eintrag im Ereignislog).
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = "devices.door-simulator.enabled=false")
@Import(TestcontainersConfiguration.class)
class DoorSimulatorSwitchedOffIntegrationTest {

    private static final String PASSWORD = "geheim123";

    @Autowired TestRestTemplate rest;
    @Autowired JdbcTemplate jdbc;
    @Autowired PasswordEncoder passwordEncoder;
    @Autowired UserRepository users;
    @Autowired BuildingRepository buildings;
    @Autowired FloorRepository floors;
    @Autowired RoomRepository rooms;
    @Autowired BookingRepository bookings;
    @Autowired DoorPins doorPins;
    @Autowired SecretCipher cipher;
    @Autowired Clock clock;

    @AfterEach
    void tearDown() {
        jdbc.execute("TRUNCATE device_event, room_device_state, room_state_event, notification, booking, "
                + "opening_hours, room, floor, building, app_user RESTART IDENTITY CASCADE");
    }

    @Test
    void simulatorAnswersNotFoundAndChecksNothingIn() {
        String hash = passwordEncoder.encode(PASSWORD);
        User uwe = users.save(new User("Uwe User", "uwe@test.local", hash, Role.USER));
        users.save(new User("Anna Admin", "anna@test.local", hash, Role.ADMIN));
        Building building = buildings.save(new Building("Testgebäude", "Teststraße 1"));
        Floor floor = floors.save(new Floor(building, 0, "Erdgeschoss"));
        Room digital = rooms.save(new Room(floor, "0.01 Digital", 6, AccessType.DIGITAL));
        // Läuft seit einer Minute, Frist noch vier Minuten: an einer echten Tür wäre das der Check-in
        Instant start = clock.instant().minus(Duration.ofMinutes(1)).truncatedTo(ChronoUnit.SECONDS);
        Booking booking = new Booking(digital, uwe, start, start.plus(Duration.ofHours(1)),
                start.plus(Duration.ofMinutes(5)));
        doorPins.assign(booking);
        booking = bookings.saveAndFlush(booking);
        String pin = cipher.decrypt(booking.getDoorPinEncrypted());

        HttpHeaders headers = new HttpHeaders();
        headers.setBearerAuth(rest.postForEntity("/api/v1/auth/login",
                Map.of("email", "anna@test.local", "password", PASSWORD), LoginResponse.class).getBody().accessToken());
        ResponseEntity<JsonNode> response = rest.exchange("/api/v1/admin/simulator/door-entry", HttpMethod.POST,
                new HttpEntity<>(Map.of("roomId", digital.getId(), "pin", pin), headers), JsonNode.class);

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);
        assertThat(response.getBody().get("code").asText()).isEqualTo("SIMULATOR_DISABLED");
        assertThat(response.getBody().get("detail").asText()).isEqualTo("Der Türsystem-Simulator ist ausgeschaltet.");
        assertThat(bookings.findById(booking.getId()).orElseThrow().getStatus()).isEqualTo(BookingStatus.RESERVED);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM device_event", Integer.class)).isZero();
    }
}
