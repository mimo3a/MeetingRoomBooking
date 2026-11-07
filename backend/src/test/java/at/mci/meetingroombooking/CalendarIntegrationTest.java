package at.mci.meetingroombooking;

import static org.assertj.core.api.Assertions.assertThat;

import at.mci.meetingroombooking.booking.Booking;
import at.mci.meetingroombooking.booking.BookingRepository;
import at.mci.meetingroombooking.booking.BookingStatus;
import at.mci.meetingroombooking.booking.CalendarFeedRepository;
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
import java.time.DayOfWeek;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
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
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;

/**
 * Kalenderexport (INT-41) gegen eine echte PostgreSQL: Migration V7, Abo-Link über die Datenbank (nur der Hash
 * gespeichert), Zeitfenster des Abos, eigene und fremde Buchungen, Datei für eine Buchung. Die Regeln im Einzelnen
 * prüfen {@code IcsWriterTest}, {@code BookingCalendarTest}, {@code CalendarFeedServiceTest} und
 * {@code CalendarControllerTest} ohne Docker.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = "calendar.app-url=https://raumbuchung.example.org")
@Import(TestcontainersConfiguration.class)
class CalendarIntegrationTest {

    private static final String PASSWORD = "geheim123";
    private static final ZoneId VIENNA = ZoneId.of("Europe/Vienna");
    /** Ein Montag in der Zukunft; die Uhr steht dort auf 08:00 Ortszeit. */
    private static final LocalDate MONDAY = LocalDate.now(VIENNA).plusDays(7)
            .with(TemporalAdjusters.next(DayOfWeek.MONDAY));
    private static final Instant NOW = MONDAY.atTime(8, 0).atZone(VIENNA).toInstant();
    private static final String BOX_CODE = "4711";

    @TestConfiguration(proxyBeanMethods = false)
    static class Config {

        @Bean
        @Primary
        Clock fixedClock() {
            return Clock.fixed(NOW, ZoneOffset.UTC);
        }
    }

    @Autowired TestRestTemplate rest;
    @Autowired BuildingRepository buildings;
    @Autowired FloorRepository floors;
    @Autowired RoomRepository rooms;
    @Autowired UserRepository users;
    @Autowired BookingRepository bookings;
    @Autowired CalendarFeedRepository feeds;
    @Autowired PasswordEncoder passwordEncoder;
    @Autowired SecretCipher cipher;
    @Autowired JdbcTemplate jdbc;

    private Room keyboxRoom;
    private User lena;
    private User uwe;

    @BeforeEach
    void setUp() {
        String hash = passwordEncoder.encode(PASSWORD);
        lena = users.save(new User("Lena Lehrende", "lena@test.local", hash, Role.USER));
        uwe = users.save(new User("Uwe User", "uwe@test.local", hash, Role.USER));
        users.save(new User("Anna Admin", "anna@test.local", hash, Role.ADMIN));
        Building building = buildings.save(new Building("Testgebäude", "Teststraße 1, 6020 Innsbruck"));
        Floor floor = floors.save(new Floor(building, 1, "1. Obergeschoss"));
        keyboxRoom = new Room(floor, "1.01 Schlüsselraum", 6, AccessType.KEYBOX);
        keyboxRoom.setKeyboxPinEncrypted(cipher.encrypt(BOX_CODE));
        keyboxRoom.setKeyPickupInfo("Box links neben der Tür");
        keyboxRoom = rooms.save(keyboxRoom);
    }

    @AfterEach
    void tearDown() {
        feeds.deleteAll();
        bookings.deleteAll();
        rooms.deleteAll();
        floors.deleteAll();
        buildings.deleteAll();
        users.deleteAll();
    }

    private static Instant at(int days, int hour) {
        return MONDAY.plusDays(days).atTime(hour, 0).atZone(VIENNA).toInstant();
    }

    private Booking stored(User user, Instant start, BookingStatus status) {
        Booking booking = new Booking(keyboxRoom, user, start, start.plus(Duration.ofHours(1)),
                start.plus(Duration.ofMinutes(5)));
        booking.setStatus(status);
        return bookings.saveAndFlush(booking);
    }

    private String tokenFor(String email) {
        return rest.postForEntity("/api/v1/auth/login", Map.of("email", email, "password", PASSWORD),
                LoginResponse.class).getBody().accessToken();
    }

    private <T> ResponseEntity<T> call(HttpMethod method, String url, String bearer, Class<T> type) {
        HttpHeaders headers = new HttpHeaders();
        if (bearer != null) {
            headers.setBearerAuth(bearer);
        }
        return rest.exchange(url, method, new HttpEntity<>(headers), type);
    }

    /** Pfad mit Schlüssel aus der Abo-Adresse (die App-Adresse davor ist die konfigurierte, nicht dieser Server). */
    private static String feedPath(String url) {
        assertThat(url).startsWith("https://raumbuchung.example.org/api/v1/bookings/me.ics?token=");
        return url.substring("https://raumbuchung.example.org".length());
    }

    @Test
    void ownerAndAdminDownloadABookingOthersMayNot() {
        Booking booking = stored(lena, at(0, 10), BookingStatus.RESERVED);
        String url = "/api/v1/bookings/" + booking.getId() + ".ics";

        ResponseEntity<String> own = call(HttpMethod.GET, url, tokenFor("lena@test.local"), String.class);
        assertThat(own.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(own.getHeaders().getContentType()).hasToString("text/calendar;charset=UTF-8");
        assertThat(own.getBody()).contains("UID:buchung-" + booking.getId() + "@raumbuchung.example.org",
                "SUMMARY:Raumbuchung 1.01 Schlüsselraum", "STATUS:CONFIRMED").doesNotContain(BOX_CODE);

        assertThat(call(HttpMethod.GET, url, tokenFor("anna@test.local"), String.class).getStatusCode())
                .isEqualTo(HttpStatus.OK);
        assertThat(call(HttpMethod.GET, url, tokenFor("uwe@test.local"), String.class).getStatusCode())
                .isEqualTo(HttpStatus.FORBIDDEN);
        assertThat(call(HttpMethod.GET, url, null, String.class).getStatusCode()).isEqualTo(HttpStatus.UNAUTHORIZED);
    }

    @Test
    void feedLinkIsStoredOnlyAsHashAndShowsOwnBookingsInTheWindow() {
        Booking upcoming = stored(lena, at(1, 10), BookingStatus.RESERVED);
        Booking cancelled = stored(lena, at(2, 10), BookingStatus.CANCELLED);
        Booking recent = stored(lena, at(-20, 10), BookingStatus.COMPLETED);
        Booking old = stored(lena, at(-40, 10), BookingStatus.COMPLETED);
        Booking foreign = stored(uwe, at(1, 12), BookingStatus.RESERVED);
        String lenasToken = tokenFor("lena@test.local");

        ResponseEntity<JsonNode> created = call(HttpMethod.POST, "/api/v1/me/calendar-feed", lenasToken,
                JsonNode.class);
        assertThat(created.getStatusCode()).isEqualTo(HttpStatus.CREATED);
        String path = feedPath(created.getBody().get("url").asText());
        String secret = path.substring(path.indexOf("token=") + "token=".length());

        List<String> stored = jdbc.queryForList("select token_hash from calendar_feed where user_id = ?", String.class,
                lena.getId());
        assertThat(stored).singleElement().asString().hasSize(64).doesNotContain(secret);

        ResponseEntity<String> feed = call(HttpMethod.GET, path, null, String.class);
        assertThat(feed.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(feed.getBody()).contains("X-WR-CALNAME:MCI Raumbuchung",
                "UID:buchung-" + upcoming.getId() + "@", "UID:buchung-" + cancelled.getId() + "@",
                "UID:buchung-" + recent.getId() + "@", "STATUS:CANCELLED")
                .doesNotContain("UID:buchung-" + old.getId() + "@", "UID:buchung-" + foreign.getId() + "@", BOX_CODE);

        ResponseEntity<JsonNode> status = call(HttpMethod.GET, "/api/v1/me/calendar-feed", lenasToken,
                JsonNode.class);
        assertThat(status.getBody().get("active").asBoolean()).isTrue();
        assertThat(status.getBody().get("lastUsedAt").asText()).isEqualTo(NOW.toString());
    }

    @Test
    void newLinkReplacesTheOldAndDeletingEndsTheFeed() {
        String lenasToken = tokenFor("lena@test.local");
        String first = feedPath(call(HttpMethod.POST, "/api/v1/me/calendar-feed", lenasToken, JsonNode.class)
                .getBody().get("url").asText());
        String second = feedPath(call(HttpMethod.POST, "/api/v1/me/calendar-feed", lenasToken, JsonNode.class)
                .getBody().get("url").asText());

        assertThat(jdbc.queryForObject("select count(*) from calendar_feed where user_id = ?", Integer.class,
                lena.getId())).isEqualTo(1);
        assertThat(call(HttpMethod.GET, first, null, String.class).getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);
        assertThat(call(HttpMethod.GET, second, null, String.class).getStatusCode()).isEqualTo(HttpStatus.OK);

        assertThat(call(HttpMethod.DELETE, "/api/v1/me/calendar-feed", lenasToken, String.class).getStatusCode())
                .isEqualTo(HttpStatus.NO_CONTENT);
        assertThat(call(HttpMethod.GET, second, null, String.class).getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);
    }

    @Test
    void deactivatedAccountClosesTheFeed() {
        String path = feedPath(call(HttpMethod.POST, "/api/v1/me/calendar-feed", tokenFor("lena@test.local"),
                JsonNode.class).getBody().get("url").asText());
        lena.setActive(false);
        users.saveAndFlush(lena);

        assertThat(call(HttpMethod.GET, path, null, String.class).getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);
    }
}
