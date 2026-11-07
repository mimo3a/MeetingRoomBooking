package at.mci.meetingroombooking;

import static org.assertj.core.api.Assertions.assertThat;

import at.mci.meetingroombooking.booking.Booking;
import at.mci.meetingroombooking.booking.BookingRepository;
import at.mci.meetingroombooking.booking.BookingStatus;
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
import at.mci.meetingroombooking.notification.NotificationRepository;
import at.mci.meetingroombooking.roomstate.RoomStateEventRepository;
import com.fasterxml.jackson.databind.JsonNode;
import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CyclicBarrier;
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
import org.springframework.security.crypto.password.PasswordEncoder;

/**
 * INT-14 gegen PostgreSQL: Konten anlegen, suchen, Rolle ändern, deaktivieren (mit Storno der Buchungen und sofort
 * ungültigem Token, das auch nach dem Wiederaktivieren ungültig bleibt), eigenes Passwort ändern, Schutzregeln
 * (eigenes Konto, letzter Admin auch bei gleichzeitigen Anfragen), E-Mail eindeutig über den Unique-Index.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@Import(TestcontainersConfiguration.class)
class UserAdminIntegrationTest {

    private static final String PASSWORD = "geheim123";

    @Autowired TestRestTemplate rest;
    @Autowired UserRepository users;
    @Autowired BuildingRepository buildings;
    @Autowired FloorRepository floors;
    @Autowired RoomRepository rooms;
    @Autowired BookingRepository bookings;
    @Autowired NotificationRepository notifications;
    @Autowired RoomStateEventRepository roomStateEvents;
    @Autowired PasswordEncoder passwordEncoder;

    private User ada;
    private User ben;
    private User lena;
    private Room room;

    @BeforeEach
    void setUp() {
        String hash = passwordEncoder.encode(PASSWORD);
        ada = users.save(new User("Ada Admin", "ada@test.local", hash, Role.ADMIN));
        ben = users.save(new User("Ben Admin", "ben@test.local", hash, Role.ADMIN));
        lena = users.save(new User("Lena Lehrende", "lena@test.local", hash, Role.USER));
        users.save(new User("Stella Student", "stella@test.local", hash, Role.STUDENT));
        Building building = buildings.save(new Building("Testgebäude", "Teststraße 1"));
        Floor floor = floors.save(new Floor(building, 0, "Erdgeschoss"));
        room = rooms.save(new Room(floor, "0.01 Offen", 6, AccessType.OPEN));
    }

    @AfterEach
    void tearDown() {
        notifications.deleteAll();
        roomStateEvents.deleteAll();
        bookings.deleteAll();
        rooms.deleteAll();
        floors.deleteAll();
        buildings.deleteAll();
        users.deleteAll();
    }

    private ResponseEntity<LoginResponse> login(String email, String password) {
        return rest.postForEntity("/api/v1/auth/login", Map.of("email", email, "password", password),
                LoginResponse.class);
    }

    private String tokenFor(String email) {
        return login(email, PASSWORD).getBody().accessToken();
    }

    private ResponseEntity<JsonNode> call(HttpMethod method, String url, String token, Object body) {
        HttpHeaders headers = new HttpHeaders();
        if (token != null) {
            headers.setBearerAuth(token);
        }
        return rest.exchange(url, method, new HttpEntity<>(body, headers), JsonNode.class);
    }

    private static Map<String, Object> update(User user, Role role, boolean active) {
        Map<String, Object> body = new HashMap<>();
        body.put("name", user.getName());
        body.put("email", user.getEmail());
        body.put("role", role.name());
        body.put("active", active);
        return body;
    }

    private Booking booking(Instant start, BookingStatus status) {
        Booking booking = new Booking(room, lena, start, start.plus(Duration.ofHours(1)),
                start.plus(Duration.ofMinutes(5)));
        booking.setStatus(status);
        return bookings.saveAndFlush(booking);
    }

    @Test
    void adminCreatesAnAccountAndThePersonCanLogIn() {
        ResponseEntity<JsonNode> created = call(HttpMethod.POST, "/api/v1/admin/users", tokenFor("ada@test.local"),
                Map.of("name", " Mia Muster ", "email", "Mia.Muster@Test.local", "role", "STUDENT",
                        "password", "start-geheim-1"));

        assertThat(created.getStatusCode()).isEqualTo(HttpStatus.CREATED);
        assertThat(created.getBody().get("email").asText()).isEqualTo("mia.muster@test.local");
        assertThat(created.getBody().get("active").asBoolean()).isTrue();
        assertThat(created.getBody().has("passwordHash")).isFalse();
        ResponseEntity<LoginResponse> login = login("mia.muster@test.local", "start-geheim-1");
        assertThat(login.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(login.getBody().user().role()).isEqualTo(Role.STUDENT);
    }

    @Test
    void emailIsUniqueIgnoringCaseAndPasswordFollowsThePolicy() {
        String admin = tokenFor("ada@test.local");

        ResponseEntity<JsonNode> taken = call(HttpMethod.POST, "/api/v1/admin/users", admin,
                Map.of("name", "Lena Zwei", "email", "LENA@test.local", "role", "USER", "password", "start-geheim-1"));
        assertThat(taken.getStatusCode()).isEqualTo(HttpStatus.CONFLICT);
        assertThat(taken.getBody().get("code").asText()).isEqualTo("EMAIL_TAKEN");

        ResponseEntity<JsonNode> weak = call(HttpMethod.POST, "/api/v1/admin/users", admin,
                Map.of("name", "Mia", "email", "mia@test.local", "role", "USER", "password", "kurz"));
        assertThat(weak.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(weak.getBody().path("errors").path("password").asText()).isEqualTo("Mindestens 10 Zeichen.");
    }

    @Test
    void listSearchesNameAndEmailAndFiltersRoleAndStatus() {
        User inactive = new User("Inge Inaktiv", "inge@test.local", passwordEncoder.encode(PASSWORD), Role.USER);
        inactive.setActive(false);
        users.save(inactive);
        String admin = tokenFor("ada@test.local");

        JsonNode all = call(HttpMethod.GET, "/api/v1/admin/users", admin, null).getBody();
        assertThat(names(all)).containsExactly("Ada Admin", "Ben Admin", "Inge Inaktiv", "Lena Lehrende",
                "Stella Student");
        assertThat(names(call(HttpMethod.GET, "/api/v1/admin/users?q=LEHR", admin, null).getBody()))
                .containsExactly("Lena Lehrende");
        assertThat(names(call(HttpMethod.GET, "/api/v1/admin/users?q=stella@", admin, null).getBody()))
                .containsExactly("Stella Student");
        assertThat(names(call(HttpMethod.GET, "/api/v1/admin/users?role=ADMIN", admin, null).getBody()))
                .containsExactly("Ada Admin", "Ben Admin");
        assertThat(names(call(HttpMethod.GET, "/api/v1/admin/users?active=false", admin, null).getBody()))
                .containsExactly("Inge Inaktiv");
        assertThat(names(call(HttpMethod.GET, "/api/v1/admin/users?q=%25", admin, null).getBody())).isEmpty();
        JsonNode page = call(HttpMethod.GET, "/api/v1/admin/users?size=2&page=1", admin, null).getBody();
        assertThat(names(page)).containsExactly("Inge Inaktiv", "Lena Lehrende");
        assertThat(page.get("totalElements").asLong()).isEqualTo(5);
        assertThat(page.get("totalPages").asInt()).isEqualTo(3);
    }

    /** Kriterium 4 und die Lücke mit dem noch gültigen Token; dazu werden ihre Buchungen storniert. */
    @Test
    void deactivatingEndsTheSessionBlocksLoginAndCancelsActiveBookings() {
        String lenaToken = tokenFor("lena@test.local");
        Instant now = Instant.now();
        Booking future = booking(now.plus(Duration.ofDays(1)).truncatedTo(ChronoUnit.HOURS), BookingStatus.RESERVED);
        Booking past = booking(now.minus(Duration.ofDays(1)).truncatedTo(ChronoUnit.HOURS), BookingStatus.COMPLETED);
        assertThat(call(HttpMethod.GET, "/api/v1/bookings/me", lenaToken, null).getStatusCode())
                .isEqualTo(HttpStatus.OK);

        ResponseEntity<JsonNode> response = call(HttpMethod.PUT, "/api/v1/admin/users/" + lena.getId(),
                tokenFor("ada@test.local"), update(lena, Role.USER, false));

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(response.getBody().get("active").asBoolean()).isFalse();
        assertThat(call(HttpMethod.GET, "/api/v1/bookings/me", lenaToken, null).getStatusCode())
                .isEqualTo(HttpStatus.UNAUTHORIZED);
        assertThat(call(HttpMethod.GET, "/api/v1/me", lenaToken, null).getStatusCode())
                .isEqualTo(HttpStatus.UNAUTHORIZED);
        assertThat(login("lena@test.local", PASSWORD).getStatusCode()).isEqualTo(HttpStatus.UNAUTHORIZED);
        assertThat(bookings.findById(future.getId()).orElseThrow().getStatus()).isEqualTo(BookingStatus.CANCELLED);
        assertThat(bookings.findById(past.getId()).orElseThrow().getStatus()).isEqualTo(BookingStatus.COMPLETED);

        // Wieder aktiv: Anmelden geht mit dem bisherigen Passwort, die Buchung bleibt storniert
        call(HttpMethod.PUT, "/api/v1/admin/users/" + lena.getId(), tokenFor("ada@test.local"),
                update(lena, Role.USER, true));
        assertThat(login("lena@test.local", PASSWORD).getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(bookings.findById(future.getId()).orElseThrow().getStatus()).isEqualTo(BookingStatus.CANCELLED);
    }

    /**
     * Beendet heißt beendet: Ein Token von vor dem Deaktivieren gilt nach dem Wiederaktivieren nicht wieder, eines von
     * vor einem Rollenwechsel nicht, wenn die Rolle zurückgesetzt wird (Sitzungsstand, V8).
     */
    @Test
    void endedSessionsStayEndedAfterReactivatingOrRestoringTheRole() {
        String admin = tokenFor("ada@test.local");
        String before = tokenFor("lena@test.local");

        assertThat(call(HttpMethod.POST, "/api/v1/admin/users/" + lena.getId() + "/deactivate", admin, null)
                .getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(call(HttpMethod.POST, "/api/v1/admin/users/" + lena.getId() + "/activate", admin, null)
                .getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(call(HttpMethod.GET, "/api/v1/me", before, null).getStatusCode())
                .isEqualTo(HttpStatus.UNAUTHORIZED);

        String second = tokenFor("lena@test.local");
        assertThat(call(HttpMethod.GET, "/api/v1/me", second, null).getStatusCode()).isEqualTo(HttpStatus.OK);
        call(HttpMethod.PUT, "/api/v1/admin/users/" + lena.getId(), admin, update(lena, Role.STUDENT, true));
        call(HttpMethod.PUT, "/api/v1/admin/users/" + lena.getId(), admin, update(lena, Role.USER, true));
        assertThat(call(HttpMethod.GET, "/api/v1/me", second, null).getStatusCode())
                .isEqualTo(HttpStatus.UNAUTHORIZED);
        assertThat(call(HttpMethod.GET, "/api/v1/me", tokenFor("lena@test.local"), null).getStatusCode())
                .isEqualTo(HttpStatus.OK);
    }

    /** Nur den Status ändern: was ein anderer Admin inzwischen gespeichert hat, bleibt. */
    @Test
    void deactivatingKeepsNewerChangesOfAnotherAdmin() {
        Map<String, Object> promoted = update(lena, Role.ADMIN, true);
        promoted.put("email", "lena.neu@test.local");
        call(HttpMethod.PUT, "/api/v1/admin/users/" + lena.getId(), tokenFor("ada@test.local"), promoted);

        ResponseEntity<JsonNode> response = call(HttpMethod.POST,
                "/api/v1/admin/users/" + lena.getId() + "/deactivate", tokenFor("ben@test.local"), null);

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.OK);
        User stored = users.findById(lena.getId()).orElseThrow();
        assertThat(stored.isActive()).isFalse();
        assertThat(stored.getRole()).isEqualTo(Role.ADMIN);
        assertThat(stored.getEmail()).isEqualTo("lena.neu@test.local");
    }

    /** Die neue Rolle gilt sofort: das alte Token nicht mehr, das nächste hat die neue Rolle. */
    @Test
    void roleChangeEndsTheSessionAndTheNextLoginHasTheNewRole() {
        String benToken = tokenFor("ben@test.local");

        call(HttpMethod.PUT, "/api/v1/admin/users/" + ben.getId(), tokenFor("ada@test.local"),
                update(ben, Role.USER, true));

        assertThat(call(HttpMethod.GET, "/api/v1/admin/users", benToken, null).getStatusCode())
                .isEqualTo(HttpStatus.UNAUTHORIZED);
        String fresh = tokenFor("ben@test.local");
        assertThat(call(HttpMethod.GET, "/api/v1/admin/users", fresh, null).getStatusCode())
                .isEqualTo(HttpStatus.FORBIDDEN);
    }

    @Test
    void adminCannotDeactivateOrDemoteThemselves() {
        String admin = tokenFor("ada@test.local");

        ResponseEntity<JsonNode> deactivate = call(HttpMethod.PUT, "/api/v1/admin/users/" + ada.getId(), admin,
                update(ada, Role.ADMIN, false));
        ResponseEntity<JsonNode> demote = call(HttpMethod.PUT, "/api/v1/admin/users/" + ada.getId(), admin,
                update(ada, Role.USER, true));

        assertThat(deactivate.getStatusCode()).isEqualTo(HttpStatus.CONFLICT);
        assertThat(deactivate.getBody().get("code").asText()).isEqualTo("OWN_ACCOUNT");
        assertThat(demote.getBody().get("code").asText()).isEqualTo("OWN_ACCOUNT");
        assertThat(users.findById(ada.getId()).orElseThrow().getRole()).isEqualTo(Role.ADMIN);
    }

    /**
     * Zwei Admins nehmen sich gleichzeitig gegenseitig die Rolle: Ohne Sperre gelängen beide, und es gäbe keinen
     * Admin mehr. Mit {@code lockActiveAdminIds} wartet die zweite Änderung und bekommt LAST_ADMIN.
     */
    @Test
    void twoAdminsDemotingEachOtherAtOnceLeaveOneAdmin() throws Exception {
        String adaToken = tokenFor("ada@test.local");
        String benToken = tokenFor("ben@test.local");
        CyclicBarrier start = new CyclicBarrier(2);

        CompletableFuture<ResponseEntity<JsonNode>> adaDemotesBen = CompletableFuture.supplyAsync(() -> {
            await(start);
            return call(HttpMethod.PUT, "/api/v1/admin/users/" + ben.getId(), adaToken, update(ben, Role.USER, true));
        });
        CompletableFuture<ResponseEntity<JsonNode>> benDemotesAda = CompletableFuture.supplyAsync(() -> {
            await(start);
            return call(HttpMethod.PUT, "/api/v1/admin/users/" + ada.getId(), benToken, update(ada, Role.USER, true));
        });

        List<HttpStatus> statuses = new ArrayList<>();
        for (ResponseEntity<JsonNode> response : List.of(adaDemotesBen.get(), benDemotesAda.get())) {
            statuses.add(HttpStatus.valueOf(response.getStatusCode().value()));
        }
        long admins = users.findAll().stream().filter(u -> u.getRole() == Role.ADMIN && u.isActive()).count();
        assertThat(admins).isEqualTo(1);
        // Die zweite scheitert am letzten Admin (409) oder, falls die erste schon durch war, an ihrem Token (401)
        assertThat(statuses).containsOnlyOnce(HttpStatus.OK);
    }

    @Test
    void personChangesOwnPasswordOtherSessionsEndAndOnlyTheNewOneWorks() {
        String otherDevice = tokenFor("lena@test.local");
        String thisDevice = tokenFor("lena@test.local");

        ResponseEntity<JsonNode> wrong = call(HttpMethod.POST, "/api/v1/me/password", thisDevice,
                Map.of("currentPassword", "falsch-1234", "newPassword", "ganz-neu-geheim"));
        assertThat(wrong.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(wrong.getBody().path("errors").path("currentPassword").asText())
                .isEqualTo("Das aktuelle Passwort stimmt nicht.");

        ResponseEntity<JsonNode> changed = call(HttpMethod.POST, "/api/v1/me/password", thisDevice,
                Map.of("currentPassword", PASSWORD, "newPassword", "ganz-neu-geheim"));
        assertThat(changed.getStatusCode()).isEqualTo(HttpStatus.OK);
        String newToken = changed.getBody().get("accessToken").asText();

        assertThat(call(HttpMethod.GET, "/api/v1/me", newToken, null).getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(call(HttpMethod.GET, "/api/v1/me", otherDevice, null).getStatusCode())
                .isEqualTo(HttpStatus.UNAUTHORIZED);
        assertThat(call(HttpMethod.GET, "/api/v1/me", thisDevice, null).getStatusCode())
                .isEqualTo(HttpStatus.UNAUTHORIZED);
        assertThat(login("lena@test.local", PASSWORD).getStatusCode()).isEqualTo(HttpStatus.UNAUTHORIZED);
        assertThat(login("lena@test.local", "ganz-neu-geheim").getStatusCode()).isEqualTo(HttpStatus.OK);
    }

    @Test
    void adminSetsANewPasswordForSomeoneWhoForgotIt() {
        String lenaToken = tokenFor("lena@test.local");
        Map<String, Object> body = update(lena, Role.USER, true);
        body.put("password", "vom-admin-neu-1");

        assertThat(call(HttpMethod.PUT, "/api/v1/admin/users/" + lena.getId(), tokenFor("ada@test.local"), body)
                .getStatusCode()).isEqualTo(HttpStatus.OK);

        assertThat(call(HttpMethod.GET, "/api/v1/me", lenaToken, null).getStatusCode())
                .isEqualTo(HttpStatus.UNAUTHORIZED);
        assertThat(login("lena@test.local", "vom-admin-neu-1").getStatusCode()).isEqualTo(HttpStatus.OK);
    }

    private static List<String> names(JsonNode page) {
        List<String> result = new ArrayList<>();
        page.get("content").forEach(node -> result.add(node.get("name").asText()));
        return result;
    }

    private static void await(CyclicBarrier barrier) {
        try {
            barrier.await();
        } catch (Exception e) {
            throw new IllegalStateException(e);
        }
    }
}
