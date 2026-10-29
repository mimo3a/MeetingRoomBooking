package at.mci.meetingroombooking;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import at.mci.meetingroombooking.booking.Booking;
import at.mci.meetingroombooking.booking.BookingRepository;
import at.mci.meetingroombooking.booking.BookingStatus;
import at.mci.meetingroombooking.booking.CheckinSource;
import at.mci.meetingroombooking.booking.DoorPins;
import at.mci.meetingroombooking.config.SecretCipher;
import at.mci.meetingroombooking.devices.DoorEntryResult;
import at.mci.meetingroombooking.devices.DoorPinProvisioned;
import at.mci.meetingroombooking.devices.SimulatedDoorSystem;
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
import java.util.HashMap;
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
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;

/**
 * INT-96: Ändert ein Admin die Zugangsart eines Raums, werden die Tür-PINs der Buchungen nachgezogen (ungültig und am
 * Türsystem gelöscht bzw. neu vergeben und übergeben), und die Personen mit aktiven Buchungen bekommen einen Hinweis.
 * Geräte-Aufgaben laufen in Tests synchron ({@link TestcontainersConfiguration#inlineDeviceTaskRunner()}).
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@Import({TestcontainersConfiguration.class, AccessTypeChangeIntegrationTest.Config.class})
class AccessTypeChangeIntegrationTest {

    private static final String PASSWORD = "geheim123";
    private static final ZoneId VIENNA = ZoneId.of("Europe/Vienna");
    /** Ein Montag in der Zukunft; die Uhr steht dort auf 08:00 Ortszeit. */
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
        ProvisionRecorder accessChangeProvisionRecorder() {
            return new ProvisionRecorder();
        }
    }

    static class ProvisionRecorder {

        final List<DoorPinProvisioned> events = new CopyOnWriteArrayList<>();

        @EventListener
        public void on(DoorPinProvisioned event) {
            events.add(event);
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
    @Autowired SimulatedDoorSystem door;
    @Autowired ProvisionRecorder provisions;

    private User uwe;
    private Floor floor;
    private Room room;

    @BeforeEach
    void setUp() {
        clearDatabase();
        provisions.events.clear();
        String hash = passwordEncoder.encode(PASSWORD);
        uwe = users.save(new User("Uwe User", "uwe@test.local", hash, Role.USER));
        users.save(new User("Anna Admin", "anna@test.local", hash, Role.ADMIN));

        Building building = buildings.save(new Building("Testgebäude", "Teststraße 1"));
        openingHours.save(OpeningHours.forBuilding(building, DayOfWeek.MONDAY, LocalTime.of(7, 0),
                LocalTime.of(20, 0)));
        floor = floors.save(new Floor(building, 1, "1. Obergeschoss"));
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

    private Room room(AccessType type) {
        Room created = new Room(floor, "1.01 Besprechung", 6, type);
        if (type == AccessType.KEYBOX) {
            created.setKeyboxPinEncrypted(cipher.encrypt("2580"));
            created.setKeyPickupInfo("Box links neben der Tür");
        }
        return rooms.save(created);
    }

    /** Buchung direkt in der DB, mit Tür-PIN, wenn der Raum DIGITAL ist (wie beim Buchen über die API). */
    private Booking booking(Instant start, Instant end, BookingStatus status) {
        Booking booking = new Booking(room, uwe, start, end, start.plus(Duration.ofMinutes(5)));
        if (room.getAccessType() == AccessType.DIGITAL) {
            doorPins.assign(booking);
        }
        if (status == BookingStatus.CHECKED_IN) {
            booking.checkIn(start.plus(Duration.ofMinutes(1)), CheckinSource.APP);
        } else if (status != BookingStatus.RESERVED) {
            booking.setStatus(status);
        }
        return bookings.saveAndFlush(booking);
    }

    private Booking reload(Booking booking) {
        return bookings.findById(booking.getId()).orElseThrow();
    }

    private String pinOf(Booking booking) {
        return cipher.decrypt(reload(booking).getDoorPinEncrypted());
    }

    private String tokenFor(String email) {
        return rest.postForEntity("/api/v1/auth/login", Map.of("email", email, "password", PASSWORD),
                LoginResponse.class).getBody().accessToken();
    }

    private ResponseEntity<JsonNode> call(HttpMethod method, String url, String token, Object body) {
        HttpHeaders headers = new HttpHeaders();
        headers.setBearerAuth(token);
        return rest.exchange(url, method, new HttpEntity<>(body, headers), JsonNode.class);
    }

    /** Raum in der Verwaltung mit neuer Zugangsart speichern (PUT ersetzt den ganzen Raum). */
    private ResponseEntity<JsonNode> changeAccessType(AccessType type) {
        return changeAccessType(type, List.of());
    }

    private ResponseEntity<JsonNode> changeAccessType(AccessType type, List<Long> tagIds) {
        Map<String, Object> request = new HashMap<>();
        request.put("floorId", floor.getId());
        request.put("name", "1.01 Besprechung");
        request.put("seats", 6);
        request.put("accessType", type.name());
        request.put("tagIds", tagIds);
        if (type == AccessType.KEYBOX) {
            request.put("keyboxPin", "2580");
            request.put("keyPickupInfo", "Box links neben der Tür");
        }
        ResponseEntity<JsonNode> response = call(HttpMethod.PUT, "/api/v1/admin/rooms/" + room.getId(),
                tokenFor("anna@test.local"), request);
        room = rooms.findById(room.getId()).orElseThrow();
        return response;
    }

    private JsonNode access(Booking booking) {
        return call(HttpMethod.GET, "/api/v1/bookings/" + booking.getId(), tokenFor("uwe@test.local"), null)
                .getBody().get("access");
    }

    /** Vorgänge am Türsystem (ohne UNLOCK/LOCK der Geräte-Steuerung). */
    private List<String> doorLog() {
        return jdbc.queryForList("SELECT action FROM device_event WHERE room_id = ? AND device = 'DOOR' "
                + "AND action LIKE 'PIN%' ORDER BY id", String.class, room.getId());
    }

    private List<Map<String, Object>> accessNotices() {
        return jdbc.queryForList("SELECT booking_id, user_id, title, body, url FROM notification "
                + "WHERE kind = 'ACCESS_CHANGED' ORDER BY booking_id");
    }

    // ---------- weg von DIGITAL ----------

    @Test
    void leavingDigitalInvalidatesPinsAndRevokesThemAtTheDoor() {
        room = room(AccessType.DIGITAL);
        Booking later = booking(at(10, 0), at(11, 0), BookingStatus.RESERVED);
        Booking running = booking(at(7, 45), at(9, 0), BookingStatus.CHECKED_IN);
        // Frist 07:35 abgelaufen, der Freigabe-Job war noch nicht da
        Booking expired = booking(at(7, 0), at(7, 30), BookingStatus.RESERVED);
        Booking cancelled = booking(at(12, 0), at(13, 0), BookingStatus.CANCELLED);
        String laterPin = pinOf(later);

        assertThat(changeAccessType(AccessType.KEYBOX).getStatusCode()).isEqualTo(HttpStatus.OK);

        // kein gültiger PIN mehr, auch nicht bei der abgelaufenen Reservierung
        for (Booking booking : List.of(later, running, expired, cancelled)) {
            assertThat(reload(booking).isDoorPinValid()).as("Buchung %s", booking.getId()).isFalse();
        }
        // am Türsystem gelöscht: die drei mit bis eben gültigem PIN, nicht die stornierte
        assertThat(doorLog()).containsExactly("PIN_REVOKED", "PIN_REVOKED", "PIN_REVOKED");
        // „Meine Buchungen“ zeigt jetzt den Boxcode des Raums
        JsonNode access = access(later);
        assertThat(access.get("type").asText()).isEqualTo("KEYBOX");
        assertThat(access.get("code").asText()).isEqualTo("2580");
        // die Tür hat kein Türsystem mehr
        assertThatThrownBy(() -> door.enterPin(room.getId(), laterPin)).hasMessageContaining("kein Türsystem");

        // Hinweis nur für die aktiven Buchungen, ohne Code
        List<Map<String, Object>> notices = accessNotices();
        assertThat(notices).extracting(n -> ((Number) n.get("booking_id")).longValue())
                .containsExactly(later.getId(), running.getId());
        assertThat(notices).allSatisfy(n -> {
            assertThat(((Number) n.get("user_id")).longValue()).isEqualTo(uwe.getId());
            assertThat(n.get("title")).isEqualTo("Neuer Zutritt zu 1.01 Besprechung");
            assertThat((String) n.get("body")).contains("Schlüsselbox", "Box links neben der Tür",
                    "bisheriger PIN für die Tür gilt nicht mehr").doesNotContain("2580");
            assertThat(n.get("url")).isEqualTo("/buchungen");
        });
        assertThat((String) notices.get(0).get("body")).doesNotContain(laterPin);

        // späteres Storno löscht den PIN nicht noch einmal
        assertThat(call(HttpMethod.DELETE, "/api/v1/bookings/" + later.getId(), tokenFor("uwe@test.local"), null)
                .getStatusCode()).isEqualTo(HttpStatus.NO_CONTENT);
        assertThat(doorLog()).hasSize(3);
    }

    @Test
    void digitalToOpenSaysNoCodeIsNeeded() {
        room = room(AccessType.DIGITAL);
        Booking later = booking(at(10, 0), at(11, 0), BookingStatus.RESERVED);

        changeAccessType(AccessType.OPEN);

        assertThat(reload(later).isDoorPinValid()).isFalse();
        assertThat(access(later).has("code")).isFalse();
        assertThat(accessNotices()).singleElement().satisfies(n -> assertThat((String) n.get("body"))
                .contains("unversperrt", "keinen Code", "bisheriger PIN für die Tür gilt nicht mehr"));
    }

    // ---------- hin zu DIGITAL ----------

    @Test
    void becomingDigitalGivesActiveBookingsAPinAndProvisionsIt() {
        room = room(AccessType.KEYBOX);
        Booking later = booking(at(10, 0), at(11, 0), BookingStatus.RESERVED);
        Booking running = booking(at(7, 45), at(9, 0), BookingStatus.CHECKED_IN);
        Booking expired = booking(at(7, 0), at(7, 30), BookingStatus.RESERVED);

        assertThat(changeAccessType(AccessType.DIGITAL).getStatusCode()).isEqualTo(HttpStatus.OK);

        // neuer, verschlüsselter PIN für die aktiven Buchungen; die abgelaufene bekommt keinen
        for (Booking booking : List.of(later, running)) {
            Booking reloaded = reload(booking);
            assertThat(reloaded.isDoorPinValid()).isTrue();
            assertThat(reloaded.getDoorPinEncrypted()).startsWith("v1:");
            assertThat(pinOf(booking)).matches("\\d{6}");
        }
        assertThat(reload(expired).getDoorPinEncrypted()).isNull();
        assertThat(reload(expired).isDoorPinValid()).isFalse();

        // ans Türsystem übergeben
        assertThat(doorLog()).containsExactly("PIN_PROVISIONED", "PIN_PROVISIONED");
        assertThat(provisions.events).extracting(DoorPinProvisioned::bookingId)
                .containsExactlyInAnyOrder(later.getId(), running.getId());

        // „Meine Buchungen“ zeigt den PIN, die Tür öffnet damit (eingecheckt: erneut öffnen)
        JsonNode access = access(later);
        assertThat(access.get("type").asText()).isEqualTo("DIGITAL");
        assertThat(access.get("code").asText()).isEqualTo(pinOf(later));
        assertThat(access.has("keyPickupInfo")).isFalse();
        assertThat(door.enterPin(room.getId(), pinOf(running))).isEqualTo(DoorEntryResult.OPENED);

        List<Map<String, Object>> notices = accessNotices();
        assertThat(notices).extracting(n -> ((Number) n.get("booking_id")).longValue())
                .containsExactly(later.getId(), running.getId());
        assertThat(notices).allSatisfy(n -> assertThat((String) n.get("body"))
                .contains("Türsystem", "Meine Buchungen").doesNotContain("gilt nicht mehr")
                .doesNotContain(pinOf(later)).doesNotContain(pinOf(running)));

        // ab jetzt wie jede DIGITAL-Buchung: Storno löscht den neuen PIN am Türsystem
        call(HttpMethod.DELETE, "/api/v1/bookings/" + later.getId(), tokenFor("uwe@test.local"), null);
        assertThat(reload(later).isDoorPinValid()).isFalse();
        assertThat(doorLog()).endsWith("PIN_REVOKED");
    }

    @Test
    void newBookingAfterTheChangeFollowsTheNewAccessType() {
        room = room(AccessType.KEYBOX);
        changeAccessType(AccessType.DIGITAL);

        ResponseEntity<JsonNode> created = call(HttpMethod.POST, "/api/v1/bookings", tokenFor("uwe@test.local"),
                Map.of("roomId", room.getId(), "start", at(14, 0).toString(), "end", at(15, 0).toString()));

        assertThat(created.getStatusCode()).isEqualTo(HttpStatus.CREATED);
        Booking booking = bookings.findById(created.getBody().get("id").asLong()).orElseThrow();
        assertThat(booking.isDoorPinValid()).isTrue();
        assertThat(doorLog()).containsExactly("PIN_PROVISIONED");
        // keine Buchung beim Wechsel, also kein Hinweis
        assertThat(accessNotices()).isEmpty();
    }

    @Test
    void switchingBackAndForthEndsWithOneValidPin() {
        room = room(AccessType.DIGITAL);
        Booking later = booking(at(10, 0), at(11, 0), BookingStatus.RESERVED);

        changeAccessType(AccessType.KEYBOX);
        changeAccessType(AccessType.DIGITAL);

        assertThat(reload(later).isDoorPinValid()).isTrue();
        assertThat(access(later).get("code").asText()).isEqualTo(pinOf(later));
        assertThat(doorLog()).containsExactly("PIN_REVOKED", "PIN_PROVISIONED");
        // ein Hinweis pro Wechsel
        assertThat(accessNotices()).hasSize(2);
    }

    // ---------- ohne PIN-Änderung ----------

    @Test
    void keyboxToOpenOnlyNotifies() {
        room = room(AccessType.KEYBOX);
        Booking later = booking(at(10, 0), at(11, 0), BookingStatus.RESERVED);

        changeAccessType(AccessType.OPEN);

        assertThat(reload(later).getDoorPinEncrypted()).isNull();
        assertThat(doorLog()).isEmpty();
        assertThat(accessNotices()).singleElement().satisfies(n -> assertThat((String) n.get("body"))
                .contains("unversperrt").doesNotContain("PIN"));
    }

    @Test
    void savingWithTheSameAccessTypeChangesNothing() {
        room = room(AccessType.DIGITAL);
        Booking later = booking(at(10, 0), at(11, 0), BookingStatus.RESERVED);
        String pin = pinOf(later);

        assertThat(changeAccessType(AccessType.DIGITAL).getStatusCode()).isEqualTo(HttpStatus.OK);

        assertThat(reload(later).isDoorPinValid()).isTrue();
        assertThat(pinOf(later)).isEqualTo(pin);
        assertThat(doorLog()).isEmpty();
        assertThat(accessNotices()).isEmpty();
    }

    @Test
    void failedRoomUpdateKeepsThePins() {
        room = room(AccessType.DIGITAL);
        Booking later = booking(at(10, 0), at(11, 0), BookingStatus.RESERVED);

        // unbekannter Tag: 400 erst nach dem Ereignis, die ganze Transaktion wird zurückgerollt
        assertThat(changeAccessType(AccessType.KEYBOX, List.of(999_999L)).getStatusCode())
                .isEqualTo(HttpStatus.BAD_REQUEST);

        assertThat(room.getAccessType()).isEqualTo(AccessType.DIGITAL);
        assertThat(reload(later).isDoorPinValid()).isTrue();
        assertThat(doorLog()).isEmpty();
        assertThat(accessNotices()).isEmpty();
    }
}
