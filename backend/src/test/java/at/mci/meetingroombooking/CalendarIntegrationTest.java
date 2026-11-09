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
import java.lang.reflect.InvocationTargetException;
import java.lang.reflect.Proxy;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Clock;
import java.time.DayOfWeek;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.time.temporal.TemporalAdjusters;
import java.util.HexFormat;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.config.BeanPostProcessor;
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
 * gespeichert), Zeitfenster des Abos, eigene und fremde Buchungen, Datei für eine Buchung, ein Abruf, der sich mit
 * „Neuen Link erstellen“ überschneidet, und HEAD ohne Anmeldung. Die Regeln im Einzelnen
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
    /** Läuft nach dem Lesen der Abo-Zeile ({@code findByTokenHash}), solange gesetzt; sonst nichts. */
    private static final AtomicReference<Runnable> AFTER_LOOKUP = new AtomicReference<>();

    @TestConfiguration(proxyBeanMethods = false)
    static class Config {

        @Bean
        @Primary
        Clock fixedClock() {
            return Clock.fixed(NOW, ZoneOffset.UTC);
        }

        /**
         * Legt eine Hülle um {@code CalendarFeedRepository}, die nach {@code findByTokenHash} {@link #AFTER_LOOKUP}
         * aufruft: So hält ein Abruf genau zwischen Lesen und Schreiben an, und der Test erstellt in dieser Lücke
         * einen neuen Link. Ohne gesetzten Haken reicht die Hülle nur weiter.
         */
        @Bean
        static BeanPostProcessor pausableFeedLookup() {
            return new BeanPostProcessor() {
                @Override
                public Object postProcessAfterInitialization(Object bean, String beanName) {
                    if (!(bean instanceof CalendarFeedRepository repository)) {
                        return bean;
                    }
                    return Proxy.newProxyInstance(CalendarFeedRepository.class.getClassLoader(),
                            new Class<?>[] {CalendarFeedRepository.class}, (proxy, method, args) -> {
                                Object result;
                                try {
                                    result = method.invoke(repository, args);
                                } catch (InvocationTargetException e) {
                                    throw e.getCause();
                                }
                                Runnable hook = AFTER_LOOKUP.get();
                                if (hook != null && method.getName().equals("findByTokenHash")) {
                                    hook.run();
                                }
                                return result;
                            });
                }
            };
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
        AFTER_LOOKUP.set(null);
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

    private String newFeedPath(String bearer) {
        return feedPath(call(HttpMethod.POST, "/api/v1/me/calendar-feed", bearer, JsonNode.class).getBody().get("url")
                .asText());
    }

    private static String sha256OfToken(String path) throws Exception {
        String token = path.substring(path.indexOf("token=") + "token=".length());
        return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256")
                .digest(token.getBytes(StandardCharsets.US_ASCII)));
    }

    @Test
    void ownerAndAdminDownloadABookingOthersMayNot() {
        Booking booking = stored(lena, at(0, 10), BookingStatus.RESERVED);
        String url = "/api/v1/bookings/" + booking.getId() + ".ics";

        ResponseEntity<String> own = call(HttpMethod.GET, url, tokenFor("lena@test.local"), String.class);
        assertThat(own.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(own.getHeaders().getContentType()).hasToString("text/calendar;charset=UTF-8");
        assertThat(own.getBody()).contains("UID:buchung-" + booking.getId() + "@raumbuchung.mci.edu",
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

    /** Deaktiviert ruht das Abo; die Zeile bleibt, nach dem Reaktivieren gilt der Link wieder (Offene Frage). */
    @Test
    void deactivatedAccountPausesTheFeed() {
        String path = newFeedPath(tokenFor("lena@test.local"));
        lena.setActive(false);
        users.saveAndFlush(lena);

        assertThat(call(HttpMethod.GET, path, null, String.class).getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);

        lena.setActive(true);
        users.saveAndFlush(lena);
        assertThat(call(HttpMethod.GET, path, null, String.class).getStatusCode()).isEqualTo(HttpStatus.OK);
    }

    @Test
    void headOnTheFeedNeedsNoLogin() {
        String path = newFeedPath(tokenFor("lena@test.local"));

        ResponseEntity<String> head = call(HttpMethod.HEAD, path, null, String.class);
        assertThat(head.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(head.getHeaders().getContentType()).hasToString("text/calendar;charset=UTF-8");
        assertThat(call(HttpMethod.HEAD, "/api/v1/bookings/me.ics?token=" + "A".repeat(43), null, String.class)
                .getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);
    }

    /**
     * Ein Abruf des alten Links liest die Zeile, dann erstellt Lena einen neuen Link, erst dann schreibt der Abruf
     * seinen Zeitpunkt. Der alte Link darf dadurch nicht wieder gelten: Vorher schrieb Hibernate beim Commit die ganze
     * gelesene Zeile zurück, mit dem alten Hash, und der neue Link war tot (Prüfung INT-41).
     */
    @Test
    void pollThatOverlapsANewLinkDoesNotBringTheOldLinkBack() throws Exception {
        String lenasToken = tokenFor("lena@test.local");
        String oldPath = newFeedPath(lenasToken);
        CountDownLatch looked = new CountDownLatch(1);
        CountDownLatch renewed = new CountDownLatch(1);
        AFTER_LOOKUP.set(() -> {
            AFTER_LOOKUP.set(null);
            looked.countDown();
            try {
                renewed.await(10, TimeUnit.SECONDS);
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
            }
        });
        ExecutorService calendarApp = Executors.newSingleThreadExecutor();
        try {
            Future<ResponseEntity<String>> poll = calendarApp.submit(() -> call(HttpMethod.GET, oldPath, null,
                    String.class));
            assertThat(looked.await(10, TimeUnit.SECONDS)).as("der Abruf hat die Zeile gelesen").isTrue();
            String newPath = newFeedPath(lenasToken);
            renewed.countDown();

            assertThat(poll.get(10, TimeUnit.SECONDS).getStatusCode()).as("überholter Abruf")
                    .isEqualTo(HttpStatus.NOT_FOUND);
            assertThat(jdbc.queryForObject("select token_hash from calendar_feed where user_id = ?", String.class,
                    lena.getId())).isEqualTo(sha256OfToken(newPath));
            assertThat(call(HttpMethod.GET, oldPath, null, String.class).getStatusCode()).as("alter Link")
                    .isEqualTo(HttpStatus.NOT_FOUND);
            assertThat(call(HttpMethod.GET, newPath, null, String.class).getStatusCode()).as("neuer Link")
                    .isEqualTo(HttpStatus.OK);
        } finally {
            AFTER_LOOKUP.set(null);
            renewed.countDown();
            calendarApp.shutdownNow();
        }
    }
}
