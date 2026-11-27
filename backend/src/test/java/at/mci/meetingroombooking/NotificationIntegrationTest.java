package at.mci.meetingroombooking;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyBoolean;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.reset;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import at.mci.meetingroombooking.booking.Booking;
import at.mci.meetingroombooking.booking.BookingReleaseService;
import at.mci.meetingroombooking.booking.BookingRepository;
import at.mci.meetingroombooking.booking.BookingService;
import at.mci.meetingroombooking.booking.CheckInService;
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
import at.mci.meetingroombooking.identity.PushSubscription;
import at.mci.meetingroombooking.identity.PushSubscriptionRepository;
import at.mci.meetingroombooking.identity.Role;
import at.mci.meetingroombooking.identity.User;
import at.mci.meetingroombooking.identity.UserRepository;
import at.mci.meetingroombooking.notification.Notification;
import at.mci.meetingroombooking.notification.NotificationKind;
import at.mci.meetingroombooking.notification.NotificationRepository;
import at.mci.meetingroombooking.notification.NotificationService;
import at.mci.meetingroombooking.notification.PushClient;
import at.mci.meetingroombooking.notification.ReminderService;
import at.mci.meetingroombooking.notification.VapidProperties;
import at.mci.meetingroombooking.notification.WebPushClientTest;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.IOException;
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
import java.util.concurrent.Callable;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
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
import org.springframework.test.context.bean.override.mockito.MockitoBean;

/**
 * INT-33: Web Push (mit gemocktem {@link PushClient}), Push-Subscriptions, Erinnerungs-Job, Hinweise auf
 * Buchungsereignisse, Marker gegen doppelte Nachrichten und die In-App-Liste. Die Uhr stellt der Test; Jobs ruft er
 * selbst auf (Zeitsteuerung im Profil {@code test} aus), Push läuft im Testthread ({@link TestcontainersConfiguration}).
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
        "app.vapid.public-key=" + WebPushClientTest.VAPID_PUBLIC,
        "app.vapid.private-key=" + WebPushClientTest.VAPID_PRIVATE})
@Import({TestcontainersConfiguration.class, NotificationIntegrationTest.Config.class})
class NotificationIntegrationTest {

    private static final String PASSWORD = "geheim123";
    private static final ZoneId VIENNA = ZoneId.of("Europe/Vienna");
    /** Ein Montag in der Zukunft; Zeiten im Test sind Wiener Ortszeit an diesem Tag. */
    private static final LocalDate MONDAY = LocalDate.now(VIENNA).plusDays(7)
            .with(TemporalAdjusters.next(DayOfWeek.MONDAY));
    /** Gültiger P-256-Punkt bzw. 16 Byte, wie sie ein Browser liefert. */
    private static final String P256DH = WebPushClientTest.VAPID_PUBLIC;
    private static final String AUTH = "c2VjcmV0LWF1dGgtMTIzNA";

    static class MutableClock extends Clock {

        volatile Instant now = at(8, 0);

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

    @TestConfiguration(proxyBeanMethods = false)
    static class Config {

        @Bean
        @Primary
        MutableClock mutableClock() {
            return new MutableClock();
        }
    }

    @MockitoBean PushClient pushClient;

    @Autowired TestRestTemplate rest;
    @Autowired JdbcTemplate jdbc;
    @Autowired ObjectMapper json;
    @Autowired PasswordEncoder passwordEncoder;
    @Autowired UserRepository users;
    @Autowired BuildingRepository buildings;
    @Autowired FloorRepository floors;
    @Autowired RoomRepository rooms;
    @Autowired OpeningHoursRepository openingHours;
    @Autowired BookingRepository bookings;
    @Autowired PushSubscriptionRepository subscriptions;
    @Autowired NotificationRepository notifications;
    @Autowired NotificationService notificationService;
    @Autowired ReminderService reminders;
    @Autowired BookingReleaseService releases;
    @Autowired BookingService bookingService;
    @Autowired CheckInService checkInService;
    @Autowired MutableClock clock;

    private User uwe;
    private User lena;
    private User anna;
    private Building building;
    private Room openRoom;
    private Room keyboxRoom;

    @BeforeEach
    void setUp() throws IOException {
        clearDatabase();
        clock.now = at(8, 0);
        reset(pushClient);
        when(pushClient.send(any(), any(), any(), any(), anyBoolean())).thenReturn(201);

        String hash = passwordEncoder.encode(PASSWORD);
        uwe = users.save(new User("Uwe User", "uwe@test.local", hash, Role.USER));
        lena = users.save(new User("Lena Lehrende", "lena@test.local", hash, Role.USER));
        anna = users.save(new User("Anna Admin", "anna@test.local", hash, Role.ADMIN));

        building = buildings.save(new Building("MCI I", "Universitätsstraße 15"));
        for (DayOfWeek day : DayOfWeek.values()) {
            openingHours.save(OpeningHours.forBuilding(building, day, LocalTime.of(7, 0), LocalTime.of(22, 0)));
        }
        Floor floor = floors.save(new Floor(building, 1, "1. OG"));
        openRoom = new Room(floor, "1.02 Offen", 8, AccessType.OPEN);
        openRoom.setWalkMinutes(4);
        openRoom = rooms.save(openRoom);
        keyboxRoom = new Room(floor, "1.01 Schlüsselraum", 6, AccessType.KEYBOX);
        keyboxRoom.setKeyPickupInfo("Box links neben der Tür.");
        keyboxRoom = rooms.save(keyboxRoom);
    }

    @AfterEach
    void tearDown() {
        clearDatabase();
    }

    private void clearDatabase() {
        jdbc.execute("TRUNCATE notification, push_subscription, room_state_event, device_event, room_device_state, "
                + "booking, opening_hours, room, floor, building, app_user RESTART IDENTITY CASCADE");
    }

    private static Instant at(int hour, int minute) {
        return MONDAY.atTime(hour, minute).atZone(VIENNA).toInstant();
    }

    // ---------- Hilfen ----------

    private String tokenFor(User user) {
        return rest.postForEntity("/api/v1/auth/login", Map.of("email", user.getEmail(), "password", PASSWORD),
                LoginResponse.class).getBody().accessToken();
    }

    private ResponseEntity<JsonNode> call(HttpMethod method, String url, String token, Object body) {
        HttpHeaders headers = new HttpHeaders();
        if (token != null) {
            headers.setBearerAuth(token);
        }
        return rest.exchange(url, method, new HttpEntity<>(body, headers), JsonNode.class);
    }

    private static Map<String, Object> subscription(String endpoint, String p256dh, String auth) {
        Map<String, Object> keys = new HashMap<>();
        keys.put("p256dh", p256dh);
        keys.put("auth", auth);
        Map<String, Object> body = new HashMap<>();
        body.put("endpoint", endpoint);
        body.put("keys", keys);
        body.put("expirationTime", null);
        return body;
    }

    private PushSubscription device(User user, String name) {
        return subscriptions.save(new PushSubscription(user, "https://fcm.googleapis.com/fcm/send/" + name, P256DH, AUTH));
    }

    private Booking reserved(Room room, User user, Instant start, Instant end) {
        return bookings.save(new Booking(room, user, start, end, start.plus(Duration.ofMinutes(5))));
    }

    private Booking checkedIn(Room room, User user, Instant start, Instant end) {
        Booking booking = new Booking(room, user, start, end, start.plus(Duration.ofMinutes(5)));
        booking.checkIn(start.plusSeconds(60), CheckinSource.APP);
        return bookings.save(booking);
    }

    private ReminderService.Result remindAt(Instant now) {
        clock.now = now;
        return reminders.run();
    }

    private List<Notification> notificationsOf(User user) {
        return notifications.findAll().stream()
                .filter(n -> n.getUserId().equals(user.getId()))
                .sorted((a, b) -> Long.compare(a.getId(), b.getId()))
                .toList();
    }

    private List<NotificationKind> kindsOf(User user) {
        return notificationsOf(user).stream().map(Notification::getKind).toList();
    }

    private Instant marker(Booking booking, String column) {
        return jdbc.queryForObject("SELECT " + column + " FROM booking WHERE id = ?", Instant.class, booking.getId());
    }

    /** Alle Push-Aufrufe: Inhalt (JSON), Zustellfrist, Topic, Dringlichkeit. */
    private record Sent(PushClient.Target target, JsonNode payload, Duration ttl, String topic, boolean urgent) {
    }

    private List<Sent> sentPushes() throws IOException {
        ArgumentCaptor<PushClient.Target> target = ArgumentCaptor.forClass(PushClient.Target.class);
        ArgumentCaptor<String> payload = ArgumentCaptor.forClass(String.class);
        ArgumentCaptor<Duration> ttl = ArgumentCaptor.forClass(Duration.class);
        ArgumentCaptor<String> topic = ArgumentCaptor.forClass(String.class);
        ArgumentCaptor<Boolean> urgent = ArgumentCaptor.forClass(Boolean.class);
        verify(pushClient, org.mockito.Mockito.atLeast(0))
                .send(target.capture(), payload.capture(), ttl.capture(), topic.capture(), urgent.capture());
        List<Sent> result = new ArrayList<>();
        for (int i = 0; i < payload.getAllValues().size(); i++) {
            result.add(new Sent(target.getAllValues().get(i), json.readTree(payload.getAllValues().get(i)),
                    ttl.getAllValues().get(i), topic.getAllValues().get(i), urgent.getAllValues().get(i)));
        }
        return result;
    }

    // ---------- Subscriptions ----------

    @Test
    void subscribeStoresTheDeviceAndAnotherAccountTakesItOver() {
        String endpoint = "https://fcm.googleapis.com/fcm/send/geraet-1";

        ResponseEntity<JsonNode> first = call(HttpMethod.POST, "/api/v1/push/subscriptions", tokenFor(uwe),
                subscription(endpoint, P256DH, AUTH));
        call(HttpMethod.POST, "/api/v1/push/subscriptions", tokenFor(uwe),
                subscription("https://updates.push.services.mozilla.com/wpush/v2/geraet-2", P256DH, AUTH));

        assertThat(first.getStatusCode()).isEqualTo(HttpStatus.NO_CONTENT);
        assertThat(subscriptions.findByUserId(uwe.getId())).hasSize(2);

        // Dasselbe Gerät, jetzt mit Lenas Konto angemeldet und neuen Schlüsseln
        String newAuth = "bmV1ZXMtZ2VoZWltbmlzMQ";
        ResponseEntity<JsonNode> takeover = call(HttpMethod.POST, "/api/v1/push/subscriptions", tokenFor(lena),
                subscription(endpoint, P256DH, newAuth));

        assertThat(takeover.getStatusCode()).isEqualTo(HttpStatus.NO_CONTENT);
        assertThat(subscriptions.count()).isEqualTo(2);
        PushSubscription moved = subscriptions.findByEndpoint(endpoint).orElseThrow();
        assertThat(subscriptions.findByUserId(lena.getId())).extracting(PushSubscription::getId)
                .containsExactly(moved.getId());
        assertThat(moved.getAuth()).isEqualTo(newAuth);
        assertThat(subscriptions.findByUserId(uwe.getId())).hasSize(1);
    }

    @Test
    void unsubscribeDeletesOnlyTheOwnDeviceAndIsIdempotent() {
        PushSubscription uwesDevice = device(uwe, "uwe");
        Map<String, String> body = Map.of("endpoint", uwesDevice.getEndpoint());

        ResponseEntity<JsonNode> byLena = call(HttpMethod.DELETE, "/api/v1/push/subscriptions", tokenFor(lena), body);
        assertThat(byLena.getStatusCode()).isEqualTo(HttpStatus.NO_CONTENT);
        assertThat(subscriptions.existsById(uwesDevice.getId())).isTrue();

        String token = tokenFor(uwe);
        assertThat(call(HttpMethod.DELETE, "/api/v1/push/subscriptions", token, body).getStatusCode())
                .isEqualTo(HttpStatus.NO_CONTENT);
        assertThat(subscriptions.existsById(uwesDevice.getId())).isFalse();
        assertThat(call(HttpMethod.DELETE, "/api/v1/push/subscriptions", token, body).getStatusCode())
                .isEqualTo(HttpStatus.NO_CONTENT);
    }

    @Test
    void subscribeValidatesEndpointAndKeys() {
        String token = tokenFor(uwe);

        ResponseEntity<JsonNode> http = call(HttpMethod.POST, "/api/v1/push/subscriptions", token,
                subscription("http://push.example.org/x", P256DH, AUTH));
        ResponseEntity<JsonNode> badKey = call(HttpMethod.POST, "/api/v1/push/subscriptions", token,
                subscription("https://fcm.googleapis.com/fcm/send/x", "AAAA", AUTH));
        ResponseEntity<JsonNode> badAuth = call(HttpMethod.POST, "/api/v1/push/subscriptions", token,
                subscription("https://fcm.googleapis.com/fcm/send/x", P256DH, "kurz"));
        ResponseEntity<JsonNode> noKeys = call(HttpMethod.POST, "/api/v1/push/subscriptions", token,
                Map.of("endpoint", "https://fcm.googleapis.com/fcm/send/x"));
        ResponseEntity<JsonNode> anonymous = call(HttpMethod.POST, "/api/v1/push/subscriptions", null,
                subscription("https://fcm.googleapis.com/fcm/send/x", P256DH, AUTH));

        assertThat(http.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(http.getBody().path("errors").has("endpoint")).isTrue();
        assertThat(badKey.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(badKey.getBody().path("errors").has("keys.p256dh")).isTrue();
        assertThat(badAuth.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(badAuth.getBody().path("errors").has("keys.auth")).isTrue();
        assertThat(noKeys.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(noKeys.getBody().path("errors").has("keys")).isTrue();
        assertThat(anonymous.getStatusCode()).isEqualTo(HttpStatus.UNAUTHORIZED);
        assertThat(subscriptions.count()).isZero();
    }

    @Test
    void subscribeAcceptsOnlyKnownPushServices() {
        // Bug INT-98: Der Server darf nur die Push-Dienste der Browser anschreiben, keine internen Adressen
        String token = tokenFor(uwe);
        List<String> rejected = List.of(
                "https://localhost/push",
                "https://10.0.0.1/push",
                "https://backend:8080/actuator",
                "https://push.example.org/x",
                "https://fcm.googleapis.com.example.org/fcm/send/x",
                "https://fcm.googleapis.com:8443/fcm/send/x",
                "https://jemand@fcm.googleapis.com/fcm/send/x",
                "https://push.services.mozilla.com.example.org/wpush/x");
        for (String endpoint : rejected) {
            ResponseEntity<JsonNode> response = call(HttpMethod.POST, "/api/v1/push/subscriptions", token,
                    subscription(endpoint, P256DH, AUTH));
            assertThat(response.getStatusCode()).as(endpoint).isEqualTo(HttpStatus.BAD_REQUEST);
            assertThat(response.getBody().path("errors").path("endpoint").asText()).as(endpoint)
                    .isEqualTo("ist kein bekannter Push-Dienst");
        }
        assertThat(subscriptions.count()).isZero();

        List<String> accepted = List.of(
                "https://fcm.googleapis.com/fcm/send/chrome",
                "https://FCM.googleapis.com/wp/chrome-gross",
                "https://updates.push.services.mozilla.com/wpush/v2/firefox",
                "https://wns2-db5p.notify.windows.com/w/?token=edge",
                "https://web.push.apple.com/safari",
                "https://web.push.apple.com:443/safari-port");
        for (String endpoint : accepted) {
            assertThat(call(HttpMethod.POST, "/api/v1/push/subscriptions", token,
                    subscription(endpoint, P256DH, AUTH)).getStatusCode()).as(endpoint)
                    .isEqualTo(HttpStatus.NO_CONTENT);
        }
        assertThat(subscriptions.findByUserId(uwe.getId())).hasSize(accepted.size());
    }

    @Test
    void publicKeyIsAvailableForTheBrowser() {
        ResponseEntity<JsonNode> response = call(HttpMethod.GET, "/api/v1/push/public-key", tokenFor(uwe), null);

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(response.getBody().get("enabled").asBoolean()).isTrue();
        assertThat(response.getBody().get("publicKey").asText()).isEqualTo(WebPushClientTest.VAPID_PUBLIC);
    }

    // ---------- NotificationService.send ----------

    @Test
    void sendReachesAllDevicesAndDeletesInvalidSubscriptions() throws IOException {
        PushSubscription ok = device(uwe, "ok");
        PushSubscription gone = device(uwe, "gone");
        PushSubscription notFound = device(uwe, "not-found");
        PushSubscription serverError = device(uwe, "server-error");
        PushSubscription offline = device(uwe, "offline");
        PushSubscription brokenKeys = device(uwe, "broken-keys");
        device(lena, "lena");
        when(pushClient.send(any(), any(), any(), any(), anyBoolean())).thenAnswer(invocation -> {
            PushClient.Target target = invocation.getArgument(0);
            String name = target.endpoint().substring(target.endpoint().lastIndexOf('/') + 1);
            return switch (name) {
                case "gone" -> 410;
                case "not-found" -> 404;
                case "server-error" -> 500;
                case "offline" -> throw new IOException("Zeitüberschreitung");
                case "broken-keys" -> throw new IllegalArgumentException("Schlüssel unbrauchbar");
                default -> 201;
            };
        });

        int delivered = notificationService.send(uwe.getId(), "Titel", "Text", "/buchungen");

        assertThat(delivered).isEqualTo(1);
        verify(pushClient, times(6)).send(any(), any(), any(), any(), anyBoolean());
        assertThat(subscriptions.findByUserId(uwe.getId())).extracting(PushSubscription::getId)
                .containsExactlyInAnyOrder(ok.getId(), serverError.getId(), offline.getId());
        assertThat(subscriptions.existsById(gone.getId())).isFalse();
        assertThat(subscriptions.existsById(notFound.getId())).isFalse();
        assertThat(subscriptions.existsById(brokenKeys.getId())).isFalse();
        assertThat(subscriptions.findByUserId(lena.getId())).hasSize(1);

        Sent first = sentPushes().get(0);
        assertThat(first.target().p256dh()).isEqualTo(P256DH);
        assertThat(first.target().auth()).isEqualTo(AUTH);
        assertThat(first.payload().get("title").asText()).isEqualTo("Titel");
        assertThat(first.payload().get("body").asText()).isEqualTo("Text");
        assertThat(first.payload().get("url").asText()).isEqualTo("/buchungen");
    }

    @Test
    void sendSkipsAndDeletesSubscriptionsOfUnknownHosts() throws IOException {
        // Vor INT-98 gespeichert, mit einer internen Adresse: wird nie angeschrieben, sondern gelöscht
        PushSubscription ok = device(uwe, "ok");
        PushSubscription internal = subscriptions.save(
                new PushSubscription(uwe, "https://backend:8080/actuator/x", P256DH, AUTH));
        when(pushClient.send(any(), any(), any(), any(), anyBoolean())).thenReturn(201);

        int delivered = notificationService.send(uwe.getId(), "Titel", "Text", "/buchungen");

        assertThat(delivered).isEqualTo(1);
        assertThat(sentPushes()).extracting(sent -> sent.target().endpoint()).containsExactly(ok.getEndpoint());
        assertThat(subscriptions.existsById(internal.getId())).isFalse();
        assertThat(subscriptions.existsById(ok.getId())).isTrue();
    }

    @Test
    void withoutVapidKeysNothingIsSent() {
        PushClient client = mock(PushClient.class);
        PushSubscriptionRepository repository = mock(PushSubscriptionRepository.class);
        NotificationService withoutKeys = new NotificationService(repository, notifications, client,
                new VapidProperties("", "", "mailto:a@b.c"), json, clock);

        assertThat(withoutKeys.send(uwe.getId(), "Titel", "Text", null)).isZero();
        verifyNoInteractions(client, repository);
    }

    // ---------- Erinnerungen ----------

    @Test
    void remindersBeforeStartAndBeforeDeadlineAreSentOnceEach() throws IOException {
        device(uwe, "uwe");
        Booking booking = reserved(openRoom, uwe, at(10, 0), at(11, 0));

        assertThat(remindAt(at(9, 55).minusSeconds(1)).startReminders()).isZero();
        assertThat(remindAt(at(9, 55)).startReminders()).isEqualTo(1);
        assertThat(remindAt(at(9, 56)).startReminders()).isZero();
        assertThat(remindAt(at(10, 0)).startReminders()).isZero();
        // Frist 10:05, Erinnerung 2 Minuten davor
        assertThat(remindAt(at(10, 3).minusSeconds(1)).deadlineReminders()).isZero();
        assertThat(remindAt(at(10, 3)).deadlineReminders()).isEqualTo(1);
        assertThat(remindAt(at(10, 4)).deadlineReminders()).isZero();

        assertThat(marker(booking, "reminder_start_sent_at")).isEqualTo(at(9, 55));
        assertThat(marker(booking, "reminder_deadline_sent_at")).isEqualTo(at(10, 3));

        List<Notification> inApp = notificationsOf(uwe);
        assertThat(inApp).extracting(Notification::getKind)
                .containsExactly(NotificationKind.REMINDER_START, NotificationKind.REMINDER_DEADLINE);
        assertThat(inApp.get(0).getTitle()).isEqualTo("Deine Buchung beginnt um 10:00");
        assertThat(inApp.get(0).getBody())
                .isEqualTo("1.02 Offen, 10:00–11:00. Check-in bis 10:05, sonst wird der Raum freigegeben.");
        assertThat(inApp.get(0).getBookingId()).isEqualTo(booking.getId());
        assertThat(inApp.get(1).getTitle()).isEqualTo("Check-in nur noch bis 10:05");
        assertThat(inApp.get(1).getUrl()).isEqualTo("/buchungen?ansicht=aktuell");

        // Push mit demselben Inhalt; Zustellfrist bis zum Ende der Check-in-Frist, dringend, ein Topic pro Buchung
        List<Sent> pushes = sentPushes();
        assertThat(pushes).hasSize(2);
        assertThat(pushes.get(0).payload().get("title").asText()).isEqualTo(inApp.get(0).getTitle());
        assertThat(pushes.get(0).payload().get("body").asText()).isEqualTo(inApp.get(0).getBody());
        assertThat(pushes.get(0).payload().get("notificationId").asLong()).isEqualTo(inApp.get(0).getId());
        assertThat(pushes.get(0).payload().get("tag").asText()).isEqualTo("booking-" + booking.getId());
        assertThat(pushes.get(0).ttl()).isEqualTo(Duration.ofMinutes(10));
        assertThat(pushes.get(0).topic()).isEqualTo("booking-" + booking.getId());
        assertThat(pushes.get(0).urgent()).isTrue();
        assertThat(pushes.get(1).ttl()).isEqualTo(Duration.ofMinutes(2));
    }

    @Test
    void noDeadlineReminderAfterCheckInAndNoRemindersForInactiveBookings() {
        Booking checkedInLater = reserved(openRoom, uwe, at(10, 0), at(11, 0));
        Booking cancelled = reserved(keyboxRoom, uwe, at(10, 0), at(11, 0));
        bookingService.cancel(cancelled.getId(), uwe.getId());

        remindAt(at(9, 55));
        clock.now = at(10, 1);
        checkInService.checkInAsOwner(checkedInLater.getId(), uwe.getId());
        ReminderService.Result atDeadline = remindAt(at(10, 3));

        assertThat(atDeadline.deadlineReminders()).isZero();
        assertThat(kindsOf(uwe)).containsExactly(NotificationKind.REMINDER_START);
        assertThat(notificationsOf(uwe).get(0).getBookingId()).isEqualTo(checkedInLater.getId());
    }

    @Test
    void missedStartReminderIsNotSentAfterTheStartButTheDeadlineReminderIs() {
        reserved(openRoom, uwe, at(10, 0), at(11, 0));

        // Job lief vor Beginn nicht
        ReminderService.Result late = remindAt(at(10, 1));
        ReminderService.Result deadline = remindAt(at(10, 4));

        assertThat(late.startReminders()).isZero();
        assertThat(deadline.deadlineReminders()).isEqualTo(1);
        assertThat(kindsOf(uwe)).containsExactly(NotificationKind.REMINDER_DEADLINE);
    }

    @Test
    void withoutDevicesTheReminderStillAppearsInTheApp() {
        reserved(openRoom, lena, at(10, 0), at(11, 0));

        remindAt(at(9, 57));

        assertThat(kindsOf(lena)).containsExactly(NotificationKind.REMINDER_START);
        verifyNoInteractions(pushClient);
    }

    @Test
    void parallelJobRunsCreateEachReminderOnlyOnce() throws Exception {
        device(uwe, "uwe");
        Booking booking = reserved(openRoom, uwe, at(10, 0), at(11, 0));
        clock.now = at(9, 56);
        int threads = 6;
        ExecutorService pool = Executors.newFixedThreadPool(threads);
        CountDownLatch start = new CountDownLatch(1);
        try {
            List<Future<ReminderService.Result>> results = new ArrayList<>();
            for (int i = 0; i < threads; i++) {
                Callable<ReminderService.Result> run = () -> {
                    start.await();
                    return reminders.run();
                };
                results.add(pool.submit(run));
            }
            start.countDown();
            int created = 0;
            for (Future<ReminderService.Result> result : results) {
                created += result.get().startReminders();
            }

            assertThat(created).isEqualTo(1);
        } finally {
            pool.shutdownNow();
        }
        assertThat(notifications.findByBookingIdOrderByIdAsc(booking.getId())).hasSize(1);
        verify(pushClient, times(1)).send(any(), any(), any(), any(), anyBoolean());
    }

    // ---------- Hinweise auf Ereignisse ----------

    @Test
    void noShowReleasedByTheJobIsNotifiedOnce() throws IOException {
        device(uwe, "uwe");
        Booking booking = reserved(openRoom, uwe, at(10, 0), at(11, 0));

        clock.now = at(10, 5);
        releases.run();
        releases.run();

        List<Notification> inApp = notificationsOf(uwe);
        assertThat(inApp).extracting(Notification::getKind).containsExactly(NotificationKind.RELEASED);
        assertThat(inApp.get(0).getTitle()).isEqualTo("Buchung freigegeben");
        assertThat(inApp.get(0).getBody())
                .isEqualTo("Kein Check-in bis 10:05: 1.02 Offen (10:00–11:00) ist wieder für alle frei.");
        assertThat(inApp.get(0).getUrl()).isEqualTo("/raeume/" + openRoom.getId());
        assertThat(marker(booking, "released_notice_sent_at")).isEqualTo(at(10, 5));
        List<Sent> pushes = sentPushes();
        assertThat(pushes).hasSize(1);
        assertThat(pushes.get(0).ttl()).isEqualTo(Duration.ofHours(1));
        assertThat(pushes.get(0).urgent()).isFalse();
    }

    @Test
    void bookingTheSameSlotReleasesTheExpiredReservationAndNotifiesItsOwner() {
        reserved(openRoom, uwe, at(9, 0), at(11, 0));
        clock.now = at(10, 0);

        bookingService.create(lena.getId(),
                new CreateBookingRequest(openRoom.getId(), at(10, 30), at(11, 0), building.getId()));

        assertThat(kindsOf(uwe)).containsExactly(NotificationKind.RELEASED);
        assertThat(kindsOf(lena)).isEmpty();
    }

    @Test
    void regularEndNotifiesEveryAccessTypeAndKeyboxAsksForTheKey() {
        checkedIn(openRoom, uwe, at(8, 0), at(9, 0));
        checkedIn(keyboxRoom, lena, at(8, 0), at(9, 0));

        clock.now = at(9, 0);
        releases.run();
        releases.run();

        List<Notification> uwes = notificationsOf(uwe);
        assertThat(uwes).extracting(Notification::getKind).containsExactly(NotificationKind.ENDED);
        assertThat(uwes.get(0).getTitle()).isEqualTo("Buchung beendet");
        assertThat(uwes.get(0).getBody()).isEqualTo("1.02 Offen, 08:00–09:00. Der Raum ist wieder frei.");
        List<Notification> lenas = notificationsOf(lena);
        assertThat(lenas).extracting(Notification::getKind).containsExactly(NotificationKind.ENDED);
        assertThat(lenas.get(0).getTitle()).isEqualTo("Schlüssel zurücklegen");
        assertThat(lenas.get(0).getBody()).isEqualTo("Deine Buchung in 1.01 Schlüsselraum ist um 09:00 zu Ende. "
                + "Bitte leg den Schlüssel zurück in die Schlüsselbox. Box links neben der Tür.");
    }

    @Test
    void earlyCheckoutNotifiesOnlyForKeybox() {
        Booking open = checkedIn(openRoom, uwe, at(8, 0), at(9, 0));
        Booking keybox = checkedIn(keyboxRoom, uwe, at(8, 0), at(9, 0));

        clock.now = at(8, 30);
        bookingService.checkout(open.getId(), uwe.getId());
        bookingService.checkout(keybox.getId(), uwe.getId());
        // Der Job sieht beide schon als COMPLETED und schickt nichts nach
        clock.now = at(9, 0);
        releases.run();

        List<Notification> inApp = notificationsOf(uwe);
        assertThat(inApp).extracting(Notification::getBookingId).containsExactly(keybox.getId());
        assertThat(inApp.get(0).getTitle()).isEqualTo("Schlüssel zurücklegen");
        assertThat(inApp.get(0).getBody()).startsWith("Deine Buchung in 1.01 Schlüsselraum ist um 08:30 zu Ende.");
        assertThat(marker(open, "ended_notice_sent_at")).isNull();
    }

    @Test
    void cancellationByAnAdminIsNotifiedButOwnCancellationIsNot() {
        Booking byAdmin = reserved(openRoom, uwe, at(14, 0), at(15, 0));
        Booking own = reserved(keyboxRoom, uwe, at(14, 0), at(15, 0));

        bookingService.cancel(byAdmin.getId(), anna.getId());
        bookingService.cancel(own.getId(), uwe.getId());

        List<Notification> inApp = notificationsOf(uwe);
        assertThat(inApp).extracting(Notification::getBookingId).containsExactly(byAdmin.getId());
        assertThat(inApp.get(0).getKind()).isEqualTo(NotificationKind.CANCELLED);
        assertThat(inApp.get(0).getBody()).isEqualTo(
                "Die Verwaltung hat deine Buchung 1.02 Offen am Montag, " + MONDAY.getDayOfMonth() + ". "
                        + MONDAY.getMonth().getDisplayName(java.time.format.TextStyle.FULL, java.util.Locale.GERMAN)
                        + ", 14:00–15:00 storniert.");
        assertThat(kindsOf(anna)).isEmpty();
    }

    // ---------- In-App-Liste ----------

    @Test
    void notificationsListShowsOwnEntriesNewestFirstAndMarksThemRead() {
        Notification older = notifications.save(new Notification(uwe.getId(), null, NotificationKind.RELEASED,
                "Alt", "Text", "/raeume/1", at(7, 0)));
        Notification newer = notifications.save(new Notification(uwe.getId(), null, NotificationKind.ENDED,
                "Neu", "Text", "/buchungen?ansicht=vergangen", at(7, 30)));
        notifications.save(new Notification(lena.getId(), null, NotificationKind.ENDED, "Lena", "Text", null,
                at(7, 45)));
        String token = tokenFor(uwe);

        ResponseEntity<JsonNode> list = call(HttpMethod.GET, "/api/v1/notifications", token, null);

        assertThat(list.getStatusCode()).isEqualTo(HttpStatus.OK);
        JsonNode body = list.getBody();
        assertThat(body.get("unreadCount").asLong()).isEqualTo(2);
        assertThat(body.get("items")).hasSize(2);
        JsonNode first = body.get("items").get(0);
        assertThat(first.get("id").asLong()).isEqualTo(newer.getId());
        assertThat(first.get("kind").asText()).isEqualTo("ENDED");
        assertThat(first.get("title").asText()).isEqualTo("Neu");
        assertThat(first.get("url").asText()).isEqualTo("/buchungen?ansicht=vergangen");
        assertThat(first.get("createdAt").asText()).isEqualTo(at(7, 30).toString());
        assertThat(first.get("read").asBoolean()).isFalse();
        assertThat(body.get("items").get(1).get("id").asLong()).isEqualTo(older.getId());

        ResponseEntity<JsonNode> read = call(HttpMethod.POST, "/api/v1/notifications/read", token, null);
        JsonNode after = call(HttpMethod.GET, "/api/v1/notifications", token, null).getBody();

        assertThat(read.getStatusCode()).isEqualTo(HttpStatus.NO_CONTENT);
        assertThat(after.get("unreadCount").asLong()).isZero();
        assertThat(after.get("items").get(0).get("read").asBoolean()).isTrue();
        assertThat(call(HttpMethod.GET, "/api/v1/notifications", tokenFor(lena), null).getBody()
                .get("unreadCount").asLong()).isEqualTo(1);
        assertThat(call(HttpMethod.GET, "/api/v1/notifications", null, null).getStatusCode())
                .isEqualTo(HttpStatus.UNAUTHORIZED);
    }

    @Test
    void jobDeletesEntriesOlderThanThirtyDays() {
        Instant now = at(8, 0);
        notifications.save(new Notification(uwe.getId(), null, NotificationKind.ENDED, "Alt", "Text", null,
                now.minus(Duration.ofDays(30)).minusSeconds(1)));
        Notification kept = notifications.save(new Notification(uwe.getId(), null, NotificationKind.ENDED, "Neu",
                "Text", null, now.minus(Duration.ofDays(29))));

        ReminderService.Result result = remindAt(now);

        assertThat(result.deletedNotifications()).isEqualTo(1);
        assertThat(notifications.findAll()).extracting(Notification::getId).containsExactly(kept.getId());
        verifyNoInteractions(pushClient);
    }
}
