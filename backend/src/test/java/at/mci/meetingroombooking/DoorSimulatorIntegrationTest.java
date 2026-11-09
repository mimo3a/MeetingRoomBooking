package at.mci.meetingroombooking;

import static org.assertj.core.api.Assertions.assertThat;

import at.mci.meetingroombooking.booking.Booking;
import at.mci.meetingroombooking.booking.BookingRepository;
import at.mci.meetingroombooking.booking.BookingStatus;
import at.mci.meetingroombooking.booking.CheckinSource;
import at.mci.meetingroombooking.booking.DoorPins;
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
import at.mci.meetingroombooking.identity.LoginResponse;
import at.mci.meetingroombooking.identity.Role;
import at.mci.meetingroombooking.identity.User;
import at.mci.meetingroombooking.identity.UserRepository;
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
import java.util.List;
import java.util.Map;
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
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;

/**
 * INT-36: Türsystem-Simulator über die API. Ein Admin gibt an der Tür eines DIGITAL-Raums einen PIN ein; ein gültiger
 * PIN im Check-in-Fenster checkt mit Quelle DOOR_SYSTEM ein, sonst kommt eine klare Meldung. Jede Eingabe an einer Tür
 * steht im Ereignislog des Raums. Uhr: ein Montag in der Zukunft, 08:00 Wiener Zeit.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@Import({TestcontainersConfiguration.class, DoorSimulatorIntegrationTest.Config.class})
class DoorSimulatorIntegrationTest {

    private static final String PASSWORD = "geheim123";
    private static final String URL = "/api/v1/admin/simulator/door-entry";
    private static final ZoneId VIENNA = ZoneId.of("Europe/Vienna");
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
    }

    @Autowired TestRestTemplate rest;
    @Autowired JdbcTemplate jdbc;
    @Autowired PasswordEncoder passwordEncoder;
    @Autowired UserRepository users;
    @Autowired BuildingRepository buildings;
    @Autowired FloorRepository floors;
    @Autowired RoomRepository rooms;
    @Autowired OpeningHoursRepository openingHours;
    @Autowired BookingRepository bookings;
    @Autowired DoorPins doorPins;
    @Autowired SecretCipher cipher;

    private User uwe;
    private Room digital;
    private Room keybox;

    @BeforeEach
    void setUp() {
        clearDatabase();
        String hash = passwordEncoder.encode(PASSWORD);
        uwe = users.save(new User("Uwe User", "uwe@test.local", hash, Role.USER));
        users.save(new User("Anna Admin", "anna@test.local", hash, Role.ADMIN));
        Building building = buildings.save(new Building("Testgebäude", "Teststraße 1"));
        openingHours.save(OpeningHours.forBuilding(building, DayOfWeek.MONDAY, LocalTime.of(7, 0),
                LocalTime.of(20, 0)));
        Floor floor = floors.save(new Floor(building, 0, "Erdgeschoss"));
        digital = rooms.save(new Room(floor, "0.01 Digital", 6, AccessType.DIGITAL));
        keybox = rooms.save(new Room(floor, "0.02 Schlüsselbox", 6, AccessType.KEYBOX));
    }

    @AfterEach
    void tearDown() {
        clearDatabase();
    }

    private void clearDatabase() {
        jdbc.execute("TRUNCATE device_event, room_device_state, room_state_event, notification, booking, "
                + "opening_hours, room, floor, building, app_user RESTART IDENTITY CASCADE");
    }

    // ---------- Hilfsmethoden ----------

    private static Instant at(int hour, int minute) {
        return MONDAY.atTime(hour, minute).atZone(VIENNA).toInstant();
    }

    private String tokenFor(String email) {
        return rest.postForEntity("/api/v1/auth/login", Map.of("email", email, "password", PASSWORD),
                LoginResponse.class).getBody().accessToken();
    }

    private ResponseEntity<JsonNode> enter(String email, Object body) {
        HttpHeaders headers = new HttpHeaders();
        headers.setBearerAuth(tokenFor(email));
        return rest.exchange(URL, HttpMethod.POST, new HttpEntity<>(body, headers), JsonNode.class);
    }

    private ResponseEntity<JsonNode> enterAsAdmin(Room room, String pin) {
        return enter("anna@test.local", Map.of("roomId", room.getId(), "pin", pin));
    }

    /** Buchung mit Tür-PIN direkt in der DB, wie sie `POST /bookings` anlegt, aber mit Beginn in der Vergangenheit. */
    private Booking withPin(Instant start, Instant end) {
        Booking booking = new Booking(digital, uwe, start, end, start.plus(Duration.ofMinutes(5)));
        doorPins.assign(booking);
        return bookings.saveAndFlush(booking);
    }

    private String pinOf(Booking booking) {
        return cipher.decrypt(bookings.findById(booking.getId()).orElseThrow().getDoorPinEncrypted());
    }

    /** Ein anderer PIN mit sechs Ziffern als die übergebenen. */
    private static String otherPin(String... taken) {
        for (int candidate = 0; ; candidate++) {
            String pin = String.format("%06d", candidate);
            if (!List.of(taken).contains(pin)) {
                return pin;
            }
        }
    }

    /** Aktionen der PIN-Eingaben an der Tür, älteste zuerst. */
    private List<String> doorEntries(Room room) {
        return jdbc.queryForList("SELECT action FROM device_event WHERE room_id = ? AND device = 'DOOR' "
                + "AND action IN ('PIN_ACCEPTED', 'PIN_REJECTED') ORDER BY id", String.class, room.getId());
    }

    // ---------- Tests ----------

    @Test
    void validPinInTheWindowChecksInFromTheDoorSystem() {
        Booking booking = withPin(at(8, 0), at(9, 0));

        ResponseEntity<JsonNode> response = enterAsAdmin(digital, pinOf(booking));

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.OK);
        JsonNode body = response.getBody();
        assertThat(body.get("result").asText()).isEqualTo("CHECKED_IN");
        assertThat(body.get("roomId").asLong()).isEqualTo(digital.getId());
        assertThat(body.get("roomName").asText()).isEqualTo("0.01 Digital");
        assertThat(body.get("bookingId").asLong()).isEqualTo(booking.getId());
        assertThat(body.get("userName").asText()).isEqualTo("Uwe User");
        assertThat(Instant.parse(body.get("start").asText())).isEqualTo(at(8, 0));
        assertThat(Instant.parse(body.get("checkedInAt").asText())).isEqualTo(NOW);
        assertThat(body.get("checkinSource").asText()).isEqualTo("DOOR_SYSTEM");
        assertThat(body.toString()).doesNotContain(pinOf(booking)).doesNotContain("uwe@test.local");

        Booking checkedIn = bookings.findById(booking.getId()).orElseThrow();
        assertThat(checkedIn.getStatus()).isEqualTo(BookingStatus.CHECKED_IN);
        assertThat(checkedIn.getCheckinSource()).isEqualTo(CheckinSource.DOOR_SYSTEM);

        // Ereignislog des Raums für die Seite des Simulators: neueste zuerst, die Geräte gingen nach dem Check-in an
        HttpHeaders headers = new HttpHeaders();
        headers.setBearerAuth(tokenFor("anna@test.local"));
        JsonNode log = rest.exchange("/api/v1/admin/devices/events?room=" + digital.getId() + "&size=20",
                HttpMethod.GET, new HttpEntity<>(headers), JsonNode.class).getBody();
        List<String> actions = log.get("content").findValuesAsText("action");
        // Feste Uhr: Alle Einträge haben dieselbe Zeit, die Reihenfolge kommt also aus der Reihenfolge des Schreibens
        assertThat(log.get("content").findValuesAsText("at")).allSatisfy(at -> assertThat(Instant.parse(at))
                .isEqualTo(NOW));
        assertThat(actions).contains("PIN_ACCEPTED", "UNLOCK");
        assertThat(actions.indexOf("UNLOCK")).isLessThan(actions.indexOf("PIN_ACCEPTED"));
        // Die Eingabe ist der älteste Eintrag: Tür, Licht und Lüftung reagierten alle erst danach
        assertThat(actions).containsExactlyInAnyOrder("PIN_ACCEPTED", "UNLOCK", "ON", "ON").endsWith("PIN_ACCEPTED");

        // Noch einmal: die Tür öffnet, ohne erneut einzuchecken
        ResponseEntity<JsonNode> again = enterAsAdmin(digital, pinOf(booking));
        assertThat(again.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(again.getBody().get("result").asText()).isEqualTo("OPENED");
        assertThat(Instant.parse(again.getBody().get("checkedInAt").asText())).isEqualTo(NOW);
        assertThat(doorEntries(digital)).containsExactly("PIN_ACCEPTED", "PIN_ACCEPTED");
    }

    @Test
    void rejectionsSayWhyAndAreLogged() {
        Booking expired = withPin(at(7, 0), at(7, 55));
        Booking running = withPin(at(7, 55), at(8, 30));
        Booking later = withPin(at(10, 0), at(11, 0));
        // Frist 07:55 + 5 = 08:00 = jetzt: exklusiv, also abgelaufen (INT-31); `expired` ist schon beendet
        String runningPin = pinOf(running);

        ResponseEntity<JsonNode> late = enterAsAdmin(digital, runningPin);
        assertThat(late.getStatusCode()).isEqualTo(HttpStatus.GONE);
        assertThat(late.getHeaders().getContentType()).isEqualTo(MediaType.APPLICATION_PROBLEM_JSON);
        assertThat(late.getBody().get("code").asText()).isEqualTo("CHECKIN_EXPIRED");
        assertThat(late.getBody().get("title").asText()).isEqualTo("Frist abgelaufen");
        assertThat(late.getBody().get("detail").asText())
                .isEqualTo("Frist abgelaufen: Einchecken ging nur bis 08:00, der Raum wird freigegeben.");

        if (!pinOf(later).equals(runningPin)) {
            ResponseEntity<JsonNode> early = enterAsAdmin(digital, pinOf(later));
            assertThat(early.getStatusCode()).isEqualTo(HttpStatus.CONFLICT);
            assertThat(early.getBody().get("code").asText()).isEqualTo("CHECKIN_NOT_OPEN");
            assertThat(early.getBody().get("detail").asText())
                    .isEqualTo("Zu früh: Der PIN gilt erst ab Beginn der Buchung um 10:00.");
        }

        ResponseEntity<JsonNode> wrong = enterAsAdmin(digital, otherPin(pinOf(expired), runningPin, pinOf(later)));
        assertThat(wrong.getStatusCode()).isEqualTo(HttpStatus.UNPROCESSABLE_ENTITY);
        assertThat(wrong.getBody().get("code").asText()).isEqualTo("PIN_INVALID");
        assertThat(wrong.getBody().get("detail").asText()).startsWith("PIN ungültig");

        // Jede Eingabe an der Tür steht im Log, nichts ist eingecheckt
        assertThat(doorEntries(digital)).hasSizeGreaterThanOrEqualTo(2).containsOnly("PIN_REJECTED");
        assertThat(bookings.findById(running.getId()).orElseThrow().getStatus()).isEqualTo(BookingStatus.RESERVED);
        assertThat(bookings.findById(later.getId()).orElseThrow().getStatus()).isEqualTo(BookingStatus.RESERVED);
    }

    @Test
    void releasedBookingSaysDeadlineExpiredWhileItsSlotRuns() {
        // 07:50 bis 09:00, Frist 07:55 vorbei, der Freigabe-Job hat schon freigegeben: PIN gilt nicht mehr
        Booking released = new Booking(digital, uwe, at(7, 50), at(9, 0), at(7, 55));
        doorPins.assign(released);
        released.setStatus(BookingStatus.RELEASED);
        released = bookings.saveAndFlush(released);
        // schon vorbei: Hier bleibt es bei „PIN ungültig“
        Booking past = new Booking(digital, uwe, at(7, 0), at(7, 45), at(7, 5));
        doorPins.assign(past);
        past.setStatus(BookingStatus.RELEASED);
        past = bookings.saveAndFlush(past);

        ResponseEntity<JsonNode> late = enterAsAdmin(digital, pinOf(released));

        assertThat(late.getStatusCode()).isEqualTo(HttpStatus.GONE);
        assertThat(late.getBody().get("code").asText()).isEqualTo("CHECKIN_EXPIRED");
        assertThat(late.getBody().get("detail").asText())
                .isEqualTo("Frist abgelaufen: Einchecken ging nur bis 07:55, der Raum wurde freigegeben.");
        assertThat(bookings.findById(released.getId()).orElseThrow().getStatus()).isEqualTo(BookingStatus.RELEASED);

        if (!pinOf(past).equals(pinOf(released))) {
            ResponseEntity<JsonNode> over = enterAsAdmin(digital, pinOf(past));
            assertThat(over.getStatusCode()).isEqualTo(HttpStatus.UNPROCESSABLE_ENTITY);
            assertThat(over.getBody().get("code").asText()).isEqualTo("PIN_INVALID");
        }
        assertThat(doorEntries(digital)).isNotEmpty().containsOnly("PIN_REJECTED");
    }

    @Test
    void onlyAdminsAndOnlyRoomsWithADoorSystem() {
        Booking booking = withPin(at(8, 0), at(9, 0));

        assertThat(enter("uwe@test.local", Map.of("roomId", digital.getId(), "pin", pinOf(booking)))
                .getStatusCode()).isEqualTo(HttpStatus.FORBIDDEN);
        assertThat(rest.postForEntity(URL, Map.of("roomId", digital.getId(), "pin", pinOf(booking)), String.class)
                .getStatusCode()).isEqualTo(HttpStatus.UNAUTHORIZED);

        ResponseEntity<JsonNode> noDoor = enterAsAdmin(keybox, "2580");
        assertThat(noDoor.getStatusCode()).isEqualTo(HttpStatus.CONFLICT);
        assertThat(noDoor.getBody().get("code").asText()).isEqualTo("NO_DOOR_SYSTEM");
        assertThat(noDoor.getBody().get("detail").asText()).contains("0.02 Schlüsselbox hat kein Türsystem");

        ResponseEntity<JsonNode> unknown = enter("anna@test.local", Map.of("roomId", 999_999, "pin", "123456"));
        assertThat(unknown.getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);
        assertThat(unknown.getBody().get("code").asText()).isEqualTo("ROOM_NOT_FOUND");

        ResponseEntity<JsonNode> letters = enterAsAdmin(digital, "12ab56");
        assertThat(letters.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(letters.getBody().path("errors").path("pin").asText()).isEqualTo("Der PIN besteht nur aus Ziffern.");

        // Ohne Tür (KEYBOX) und ohne gültige Anfrage kein Eintrag im Log; die Buchung ist unberührt
        assertThat(doorEntries(keybox)).isEmpty();
        assertThat(doorEntries(digital)).isEmpty();
        assertThat(bookings.findById(booking.getId()).orElseThrow().getStatus()).isEqualTo(BookingStatus.RESERVED);
    }
}
