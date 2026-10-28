package at.mci.meetingroombooking;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import at.mci.meetingroombooking.booking.Booking;
import at.mci.meetingroombooking.booking.BookingReleaseService;
import at.mci.meetingroombooking.booking.BookingRepository;
import at.mci.meetingroombooking.booking.BookingStatus;
import at.mci.meetingroombooking.booking.CheckinSource;
import at.mci.meetingroombooking.booking.DoorPins;
import at.mci.meetingroombooking.config.LegacySecretEncryption;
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
import org.springframework.boot.DefaultApplicationArguments;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.test.web.client.TestRestTemplate;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.context.annotation.Primary;
import org.springframework.context.event.EventListener;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;

/**
 * INT-35: Tür-PIN (DIGITAL) pro Buchung, Boxcode (KEYBOX) pro Raum, verschlüsselt gespeichert, nur für die
 * buchende Person; PIN ungültig nach Storno, Freigabe und Ende, das simulierte Türsystem lehnt ihn dann ab.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@Import({TestcontainersConfiguration.class, DoorPinIntegrationTest.Config.class})
class DoorPinIntegrationTest {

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
        ProvisionRecorder provisionRecorder() {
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
    @Autowired BookingReleaseService releases;
    @Autowired DoorPins doorPins;
    @Autowired SecretCipher cipher;
    @Autowired SimulatedDoorSystem door;
    @Autowired LegacySecretEncryption legacyEncryption;
    @Autowired ProvisionRecorder provisions;

    private User uwe;
    private Floor floor;
    private Room digital;
    private Room otherDigital;
    private Room keybox;
    private Room open;

    @BeforeEach
    void setUp() {
        clearDatabase();
        provisions.events.clear();
        String hash = passwordEncoder.encode(PASSWORD);
        uwe = users.save(new User("Uwe User", "uwe@test.local", hash, Role.USER));
        users.save(new User("Lena Lehrende", "lena@test.local", hash, Role.USER));
        users.save(new User("Anna Admin", "anna@test.local", hash, Role.ADMIN));

        Building building = buildings.save(new Building("Testgebäude", "Teststraße 1"));
        openingHours.save(OpeningHours.forBuilding(building, DayOfWeek.MONDAY, LocalTime.of(7, 0),
                LocalTime.of(20, 0)));
        floor = floors.save(new Floor(building, 1, "1. Obergeschoss"));
        digital = rooms.save(new Room(floor, "1.01 Digital", 6, AccessType.DIGITAL));
        otherDigital = rooms.save(new Room(floor, "1.02 Digital", 6, AccessType.DIGITAL));
        keybox = new Room(floor, "1.03 Schlüsselbox", 8, AccessType.KEYBOX);
        keybox.setKeyboxPinEncrypted(cipher.encrypt("2580"));
        keybox.setKeyPickupInfo("Box links neben der Tür");
        keybox = rooms.save(keybox);
        open = rooms.save(new Room(floor, "1.04 Offen", 8, AccessType.OPEN));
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

    private ResponseEntity<JsonNode> call(HttpMethod method, String url, String token, Object body) {
        HttpHeaders headers = new HttpHeaders();
        headers.setBearerAuth(token);
        return rest.exchange(url, method, new HttpEntity<>(body, headers), JsonNode.class);
    }

    private ResponseEntity<JsonNode> get(String url, String token) {
        return call(HttpMethod.GET, url, token, null);
    }

    /** Buchung mit Tür-PIN direkt in der DB (wie beim Buchen über die API), z. B. für laufende Zeiträume. */
    private Booking withPin(Room room, Instant start, Instant end, BookingStatus status) {
        Booking booking = new Booking(room, uwe, start, end, start.plus(Duration.ofMinutes(5)));
        doorPins.assign(booking);
        if (status == BookingStatus.CHECKED_IN) {
            booking.checkIn(start.plus(Duration.ofMinutes(1)), CheckinSource.APP);
        }
        return bookings.saveAndFlush(booking);
    }

    private String pinOf(Booking booking) {
        return cipher.decrypt(bookings.findById(booking.getId()).orElseThrow().getDoorPinEncrypted());
    }

    private Booking reload(Booking booking) {
        return bookings.findById(booking.getId()).orElseThrow();
    }

    /** Vorgänge am Türsystem (ohne UNLOCK/LOCK der Geräte-Steuerung). */
    private List<String> doorLog(Room room) {
        return jdbc.queryForList("SELECT action FROM device_event WHERE room_id = ? AND device = 'DOOR' "
                + "AND action LIKE 'PIN%' ORDER BY id", String.class, room.getId());
    }

    // ---------- DIGITAL: PIN pro Buchung ----------

    @Test
    void digitalBookingGetsEncryptedPinVisibleOnlyToTheBooker() {
        String token = tokenFor("uwe@test.local");
        ResponseEntity<JsonNode> created = call(HttpMethod.POST, "/api/v1/bookings", token,
                Map.of("roomId", digital.getId(), "start", at(10, 0).toString(), "end", at(11, 0).toString()));
        assertThat(created.getStatusCode()).isEqualTo(HttpStatus.CREATED);
        // POST liefert bewusst keinen Zutritt (Entscheidung INT-24/INT-35)
        assertThat(created.getBody().has("access")).isFalse();
        long id = created.getBody().get("id").asLong();

        ResponseEntity<JsonNode> mine = get("/api/v1/bookings/" + id, token);
        assertThat(mine.getStatusCode()).isEqualTo(HttpStatus.OK);
        JsonNode access = mine.getBody().get("access");
        assertThat(access.get("type").asText()).isEqualTo("DIGITAL");
        String pin = access.get("code").asText();
        assertThat(pin).matches("\\d{6}");
        assertThat(access.has("keyPickupInfo")).isFalse();
        assertThat(mine.getBody().get("roomName").asText()).isEqualTo("1.01 Digital");
        // gleicher PIN in der Liste
        assertThat(get("/api/v1/bookings/me", token).getBody().get(0).path("access").path("code").asText())
                .isEqualTo(pin);

        // gespeichert verschlüsselt, nicht im Klartext
        Map<String, Object> row = jdbc.queryForMap(
                "SELECT door_pin_encrypted, door_pin_valid FROM booking WHERE id = ?", id);
        assertThat((String) row.get("door_pin_encrypted")).startsWith("v1:").doesNotContain(pin);
        assertThat(cipher.decrypt((String) row.get("door_pin_encrypted"))).isEqualTo(pin);
        assertThat(row.get("door_pin_valid")).isEqualTo(true);

        // nur die buchende Person, auch Admins nicht
        assertThat(get("/api/v1/bookings/" + id, tokenFor("lena@test.local")).getStatusCode())
                .isEqualTo(HttpStatus.FORBIDDEN);
        ResponseEntity<JsonNode> admin = get("/api/v1/bookings/" + id, tokenFor("anna@test.local"));
        assertThat(admin.getStatusCode()).isEqualTo(HttpStatus.FORBIDDEN);
        assertThat(admin.getBody().toString()).doesNotContain(pin);
        assertThat(get("/api/v1/admin/bookings", tokenFor("anna@test.local")).getBody().toString())
                .doesNotContain(pin);
        assertThat(get("/api/v1/bookings/999999", token).getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);

        // ans Türsystem übergeben: Ereignis für das Pop-up und Eintrag im Ereignislog, ohne PIN
        assertThat(provisions.events).singleElement().satisfies(event -> {
            assertThat(event.bookingId()).isEqualTo(id);
            assertThat(event.roomId()).isEqualTo(digital.getId());
            assertThat(event.userId()).isEqualTo(uwe.getId());
            assertThat(event.validFrom()).isEqualTo(at(10, 0));
            assertThat(event.validUntil()).isEqualTo(at(11, 0));
            assertThat(event.toString()).doesNotContain(pin);
        });
        assertThat(doorLog(digital)).containsExactly("PIN_PROVISIONED");
    }

    @Test
    void cancellingInvalidatesPinAndTheDoorRejectsIt() {
        String token = tokenFor("uwe@test.local");
        long id = call(HttpMethod.POST, "/api/v1/bookings", token, Map.of("roomId", digital.getId(),
                "start", at(10, 0).toString(), "end", at(11, 0).toString())).getBody().get("id").asLong();
        String pin = get("/api/v1/bookings/" + id, token).getBody().path("access").path("code").asText();

        assertThat(call(HttpMethod.DELETE, "/api/v1/bookings/" + id, token, null).getStatusCode())
                .isEqualTo(HttpStatus.NO_CONTENT);

        assertThat(jdbc.queryForObject("SELECT door_pin_valid FROM booking WHERE id = ?", Boolean.class, id))
                .isFalse();
        assertThat(get("/api/v1/bookings/" + id, token).getBody().path("access").has("code")).isFalse();
        assertThat(doorLog(digital)).containsExactly("PIN_PROVISIONED", "PIN_REVOKED");

        // vorher „noch nicht gültig“, storniert gar nicht mehr
        assertThat(door.enterPin(digital.getId(), pin)).isEqualTo(DoorEntryResult.REJECTED_INVALID);
        assertThat(doorLog(digital)).containsExactly("PIN_PROVISIONED", "PIN_REVOKED", "PIN_REJECTED");
    }

    @Test
    void releasedAndCompletedBookingsInvalidatePin() {
        // Frist 07:35 abgelaufen, noch nicht freigegeben
        Booking expired = withPin(digital, at(7, 30), at(9, 0), BookingStatus.RESERVED);
        // eingecheckt, Ende 08:00 erreicht
        Booking ended = withPin(otherDigital, at(7, 0), at(8, 0), BookingStatus.CHECKED_IN);
        String expiredPin = pinOf(expired);
        String endedPin = pinOf(ended);

        // vor dem Joblauf: Frist abgelaufen, der Code wird nicht mehr ausgeliefert und die Tür öffnet nicht
        String token = tokenFor("uwe@test.local");
        assertThat(get("/api/v1/bookings/" + expired.getId(), token).getBody().path("access").has("code")).isFalse();
        assertThat(door.enterPin(digital.getId(), expiredPin)).isEqualTo(DoorEntryResult.REJECTED_EXPIRED);
        assertThat(reload(expired).getStatus()).isEqualTo(BookingStatus.RESERVED);

        BookingReleaseService.Result result = releases.run();

        assertThat(result.released()).isEqualTo(1);
        assertThat(result.completed()).isEqualTo(1);
        assertThat(reload(expired).getStatus()).isEqualTo(BookingStatus.RELEASED);
        assertThat(reload(expired).isDoorPinValid()).isFalse();
        assertThat(reload(ended).getStatus()).isEqualTo(BookingStatus.COMPLETED);
        assertThat(reload(ended).isDoorPinValid()).isFalse();
        assertThat(door.enterPin(digital.getId(), expiredPin)).isEqualTo(DoorEntryResult.REJECTED_INVALID);
        assertThat(door.enterPin(otherDigital.getId(), endedPin)).isEqualTo(DoorEntryResult.REJECTED_INVALID);
        assertThat(doorLog(digital)).containsExactly("PIN_REJECTED", "PIN_REVOKED", "PIN_REJECTED");
        assertThat(doorLog(otherDigital)).containsExactly("PIN_REVOKED", "PIN_REJECTED");
    }

    @Test
    void checkoutInvalidatesPin() {
        Booking running = withPin(digital, at(7, 45), at(9, 0), BookingStatus.CHECKED_IN);
        String pin = pinOf(running);

        assertThat(call(HttpMethod.POST, "/api/v1/bookings/" + running.getId() + "/checkout",
                tokenFor("uwe@test.local"), null).getStatusCode()).isEqualTo(HttpStatus.OK);

        assertThat(reload(running).isDoorPinValid()).isFalse();
        assertThat(door.enterPin(digital.getId(), pin)).isEqualTo(DoorEntryResult.REJECTED_INVALID);
        assertThat(doorLog(digital)).containsExactly("PIN_REVOKED", "PIN_REJECTED");
    }

    @Test
    void doorOpensWithValidPinFromStartAndChecksIn() {
        Booking now = withPin(digital, at(8, 0), at(9, 0), BookingStatus.RESERVED);
        Booking later = withPin(digital, at(10, 0), at(11, 0), BookingStatus.RESERVED);
        String pin = pinOf(now);
        String wrong = pin.equals("000000") ? "000001" : "000000";

        assertThat(door.enterPin(digital.getId(), wrong)).isEqualTo(DoorEntryResult.REJECTED_INVALID);
        assertThat(door.enterPin(digital.getId(), null)).isEqualTo(DoorEntryResult.REJECTED_INVALID);
        // gilt erst ab Beginn der eigenen Buchung (INT-31)
        if (!pinOf(later).equals(pin)) {
            assertThat(door.enterPin(digital.getId(), pinOf(later)))
                    .isEqualTo(DoorEntryResult.REJECTED_NOT_YET_VALID);
        }
        assertThat(reload(now).getStatus()).isEqualTo(BookingStatus.RESERVED);

        assertThat(door.enterPin(digital.getId(), pin)).isEqualTo(DoorEntryResult.CHECKED_IN);
        Booking checkedIn = reload(now);
        assertThat(checkedIn.getStatus()).isEqualTo(BookingStatus.CHECKED_IN);
        assertThat(checkedIn.getCheckinSource()).isEqualTo(CheckinSource.DOOR_SYSTEM);
        assertThat(checkedIn.isDoorPinValid()).isTrue();
        // erneut: öffnet, ohne nochmals einzuchecken
        assertThat(door.enterPin(digital.getId(), pin)).isEqualTo(DoorEntryResult.OPENED);
        // anderer Raum: der PIN gilt nur an der eigenen Tür
        assertThat(door.enterPin(otherDigital.getId(), pin)).isEqualTo(DoorEntryResult.REJECTED_INVALID);

        assertThat(doorLog(digital)).startsWith("PIN_REJECTED", "PIN_REJECTED").endsWith("PIN_ACCEPTED", "PIN_ACCEPTED");
        assertThat(doorLog(otherDigital)).containsExactly("PIN_REJECTED");
        // der Check-in an der Tür hat die Tür entriegelt (Geräte, INT-37)
        assertThat(jdbc.queryForList("SELECT action FROM device_event WHERE room_id = ? AND device = 'DOOR'",
                String.class, digital.getId())).contains("UNLOCK");
    }

    @Test
    void doorSystemExistsOnlyInDigitalRooms() {
        assertThatThrownBy(() -> door.enterPin(keybox.getId(), "2580"))
                .hasMessageContaining("kein Türsystem");
        assertThatThrownBy(() -> door.enterPin(999_999, "123456")).hasMessageContaining("existiert nicht");
    }

    @Test
    void validPinOnEndedBookingIsRejectedByTheDatabase() {
        Booking booking = withPin(digital, at(10, 0), at(11, 0), BookingStatus.RESERVED);

        assertThatThrownBy(() -> jdbc.update("UPDATE booking SET status = 'CANCELLED' WHERE id = ?", booking.getId()))
                .isInstanceOf(DataIntegrityViolationException.class)
                .hasMessageContaining("ck_booking_door_pin_valid");
    }

    // ---------- KEYBOX: Boxcode pro Raum, OPEN: nichts ----------

    @Test
    void keyboxReturnsRoomCodeAndPickupInfoOpenReturnsNothing() {
        String token = tokenFor("uwe@test.local");
        long keyboxBooking = call(HttpMethod.POST, "/api/v1/bookings", token, Map.of("roomId", keybox.getId(),
                "start", at(10, 0).toString(), "end", at(11, 0).toString())).getBody().get("id").asLong();
        long openBooking = call(HttpMethod.POST, "/api/v1/bookings", token, Map.of("roomId", open.getId(),
                "start", at(12, 0).toString(), "end", at(13, 0).toString())).getBody().get("id").asLong();

        JsonNode keyboxAccess = get("/api/v1/bookings/" + keyboxBooking, token).getBody().get("access");
        assertThat(keyboxAccess.get("type").asText()).isEqualTo("KEYBOX");
        assertThat(keyboxAccess.get("code").asText()).isEqualTo("2580");
        assertThat(keyboxAccess.get("keyPickupInfo").asText()).isEqualTo("Box links neben der Tür");

        JsonNode openAccess = get("/api/v1/bookings/" + openBooking, token).getBody().get("access");
        assertThat(openAccess.get("type").asText()).isEqualTo("OPEN");
        assertThat(openAccess.has("code")).isFalse();
        assertThat(openAccess.has("keyPickupInfo")).isFalse();

        // kein Tür-PIN bei KEYBOX und OPEN, nichts im Ereignislog
        assertThat(jdbc.queryForObject("SELECT count(*) FROM booking WHERE door_pin_encrypted IS NOT NULL",
                Integer.class)).isZero();
        assertThat(provisions.events).isEmpty();
        assertThat(jdbc.queryForObject("SELECT count(*) FROM device_event", Integer.class)).isZero();

        // ein neuer Code des Admins gilt sofort für bestehende Buchungen
        Room changed = rooms.findById(keybox.getId()).orElseThrow();
        changed.setKeyboxPinEncrypted(cipher.encrypt("9876"));
        rooms.saveAndFlush(changed);
        assertThat(get("/api/v1/bookings/" + keyboxBooking, token).getBody().path("access").path("code").asText())
                .isEqualTo("9876");
    }

    @Test
    void adminStoresKeyboxCodeEncrypted() {
        Map<String, Object> request = new HashMap<>();
        request.put("floorId", floor.getId());
        request.put("name", "1.09 Neue Box");
        request.put("seats", 4);
        request.put("accessType", "KEYBOX");
        request.put("keyboxPin", "1357");
        request.put("keyPickupInfo", "Box rechts");
        String admin = tokenFor("anna@test.local");

        ResponseEntity<JsonNode> created = call(HttpMethod.POST, "/api/v1/admin/rooms", admin, request);

        assertThat(created.getStatusCode()).isEqualTo(HttpStatus.CREATED);
        assertThat(created.getBody().get("keyboxPin").asText()).isEqualTo("1357");
        String stored = jdbc.queryForObject("SELECT keybox_pin_encrypted FROM room WHERE id = ?", String.class,
                created.getBody().get("id").asLong());
        assertThat(stored).startsWith("v1:").doesNotContain("1357");
        assertThat(cipher.decrypt(stored)).isEqualTo("1357");

        request.put("keyboxPin", "13579");
        assertThat(call(HttpMethod.POST, "/api/v1/admin/rooms", admin, request).getStatusCode())
                .isEqualTo(HttpStatus.BAD_REQUEST);
    }

    @Test
    void plaintextCodesFromBeforeInt35AreEncryptedOnStart() {
        jdbc.update("UPDATE room SET keybox_pin_encrypted = '4711' WHERE id = ?", keybox.getId());
        String alreadyEncrypted = cipher.encrypt("1111");
        Room second = new Room(floor, "1.05 Zweite Box", 4, AccessType.KEYBOX);
        second.setKeyboxPinEncrypted(alreadyEncrypted);
        second = rooms.save(second);

        legacyEncryption.run(new DefaultApplicationArguments());
        legacyEncryption.run(new DefaultApplicationArguments());

        String stored = jdbc.queryForObject("SELECT keybox_pin_encrypted FROM room WHERE id = ?", String.class,
                keybox.getId());
        assertThat(stored).startsWith("v1:");
        assertThat(cipher.decrypt(stored)).isEqualTo("4711");
        // bereits verschlüsselte Werte bleiben unverändert
        assertThat(jdbc.queryForObject("SELECT keybox_pin_encrypted FROM room WHERE id = ?", String.class,
                second.getId())).isEqualTo(alreadyEncrypted);
    }
}
