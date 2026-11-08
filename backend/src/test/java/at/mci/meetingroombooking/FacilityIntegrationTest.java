package at.mci.meetingroombooking;

import static org.assertj.core.api.Assertions.assertThat;

import at.mci.meetingroombooking.booking.Booking;
import at.mci.meetingroombooking.booking.BookingRepository;
import at.mci.meetingroombooking.facility.AccessType;
import at.mci.meetingroombooking.facility.Building;
import at.mci.meetingroombooking.facility.BuildingRepository;
import at.mci.meetingroombooking.facility.Floor;
import at.mci.meetingroombooking.facility.FloorRepository;
import at.mci.meetingroombooking.facility.Room;
import at.mci.meetingroombooking.facility.RoomRepository;
import at.mci.meetingroombooking.facility.Tag;
import at.mci.meetingroombooking.facility.TagRepository;
import at.mci.meetingroombooking.identity.LoginResponse;
import at.mci.meetingroombooking.identity.Role;
import at.mci.meetingroombooking.identity.User;
import at.mci.meetingroombooking.identity.UserRepository;
import com.fasterxml.jackson.databind.JsonNode;
import jakarta.persistence.EntityManagerFactory;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.hibernate.SessionFactory;
import org.hibernate.stat.Statistics;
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

/** INT-15: CRUD für Gebäude, Stockwerke und Räume inkl. Rollen, Validierung, Löschregeln und N+1-Prüfung. */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@Import(TestcontainersConfiguration.class)
class FacilityIntegrationTest {

    private static final String PASSWORD = "geheim123";

    @Autowired TestRestTemplate rest;
    @Autowired JdbcTemplate jdbc;
    @Autowired PasswordEncoder passwordEncoder;
    @Autowired UserRepository users;
    @Autowired BuildingRepository buildings;
    @Autowired FloorRepository floors;
    @Autowired RoomRepository rooms;
    @Autowired TagRepository tags;
    @Autowired BookingRepository bookings;
    @Autowired EntityManagerFactory entityManagerFactory;

    private String admin;
    private String user;
    private String student;

    @BeforeEach
    void setUp() {
        clearDatabase();
        String hash = passwordEncoder.encode(PASSWORD);
        users.save(new User("Ada Admin", "ada@test.local", hash, Role.ADMIN));
        users.save(new User("Uwe User", "uwe@test.local", hash, Role.USER));
        users.save(new User("Stella Student", "stella@test.local", hash, Role.STUDENT));
        admin = tokenFor("ada@test.local");
        user = tokenFor("uwe@test.local");
        student = tokenFor("stella@test.local");
    }

    @AfterEach
    void tearDown() {
        clearDatabase();
    }

    private void clearDatabase() {
        jdbc.execute("TRUNCATE booking, opening_hours, room_tag, room, floor, building, tag, app_user RESTART IDENTITY CASCADE");
    }

    // ---------- Hilfsmethoden ----------

    private String tokenFor(String email) {
        return rest.postForEntity("/api/v1/auth/login", Map.of("email", email, "password", PASSWORD),
                LoginResponse.class).getBody().accessToken();
    }

    private ResponseEntity<JsonNode> call(HttpMethod method, String path, String token, Object body) {
        HttpHeaders headers = new HttpHeaders();
        headers.setBearerAuth(token);
        return rest.exchange(path, method, new HttpEntity<>(body, headers), JsonNode.class);
    }

    private long createBuilding(String name) {
        ResponseEntity<JsonNode> response = call(HttpMethod.POST, "/api/v1/admin/buildings", admin,
                Map.of("name", name, "address", "Teststraße 1",
                        "openingHours", List.of(Map.of("weekday", "MONDAY", "open", "07:00", "close", "22:00"))));
        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.CREATED);
        return response.getBody().get("id").asLong();
    }

    private long createFloor(long buildingId, int level) {
        ResponseEntity<JsonNode> response = call(HttpMethod.POST, "/api/v1/admin/floors", admin,
                Map.of("buildingId", buildingId, "level", level, "name", level + ". OG"));
        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.CREATED);
        return response.getBody().get("id").asLong();
    }

    private static Map<String, Object> room(long floorId, String name) {
        Map<String, Object> room = new HashMap<>();
        room.put("floorId", floorId);
        room.put("name", name);
        room.put("seats", 12);
        room.put("accessType", "OPEN");
        return room;
    }

    private long createRoom(Map<String, Object> body) {
        ResponseEntity<JsonNode> response = call(HttpMethod.POST, "/api/v1/admin/rooms", admin, body);
        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.CREATED);
        return response.getBody().get("id").asLong();
    }

    private static List<String> names(JsonNode array) {
        List<String> names = new ArrayList<>();
        array.forEach(node -> names.add(node.get("name").asText()));
        return names;
    }

    // ---------- Tests ----------

    @Test
    void adminCreatesBuildingFloorAndRoomWithAllFields() {
        long buildingId = createBuilding("MCI IV");
        long floorId = createFloor(buildingId, 4);
        Map<String, Object> body = room(floorId, "Seminarraum 4.12");
        body.putAll(Map.of("doors", 2, "displayType", "SCREEN", "hasVentilation", true, "hasShading", true,
                "orientation", "S", "accessible", true, "walkMinutes", 5, "accessType", "KEYBOX",
                "studentBookable", true, "keyPickupInfo", "Box links neben der Tür"));
        body.put("keyboxPin", "4711");
        body.put("openingHours", List.of(Map.of("weekday", "FRIDAY", "open", "08:00", "close", "12:00")));

        ResponseEntity<JsonNode> created = call(HttpMethod.POST, "/api/v1/admin/rooms", admin, body);

        assertThat(created.getStatusCode()).isEqualTo(HttpStatus.CREATED);
        JsonNode room = created.getBody();
        assertThat(room.get("buildingName").asText()).isEqualTo("MCI IV");
        assertThat(room.get("floorLevel").asInt()).isEqualTo(4);
        assertThat(room.get("seats").asInt()).isEqualTo(12);
        assertThat(room.get("doors").asInt()).isEqualTo(2);
        assertThat(room.get("displayType").asText()).isEqualTo("SCREEN");
        assertThat(room.get("hasVentilation").asBoolean()).isTrue();
        assertThat(room.get("hasShading").asBoolean()).isTrue();
        assertThat(room.get("orientation").asText()).isEqualTo("S");
        assertThat(room.get("accessible").asBoolean()).isTrue();
        assertThat(room.get("walkMinutes").asInt()).isEqualTo(5);
        assertThat(room.get("accessType").asText()).isEqualTo("KEYBOX");
        assertThat(room.get("studentBookable").asBoolean()).isTrue();
        assertThat(room.get("keyPickupInfo").asText()).isEqualTo("Box links neben der Tür");
        assertThat(room.get("keyboxPin").asText()).isEqualTo("4711");
        assertThat(room.get("openingHours").get(0).get("weekday").asText()).isEqualTo("FRIDAY");

        JsonNode building = call(HttpMethod.GET, "/api/v1/admin/buildings/" + buildingId, admin, null).getBody();
        assertThat(building.get("floors").get(0).get("level").asInt()).isEqualTo(4);
        assertThat(building.get("openingHours").get(0).get("weekday").asText()).isEqualTo("MONDAY");
    }

    @Test
    void adminEndpointsAreForbiddenForUsersAndStudents() {
        long buildingId = createBuilding("MCI I");

        assertThat(call(HttpMethod.GET, "/api/v1/admin/rooms", user, null).getStatusCode())
                .isEqualTo(HttpStatus.FORBIDDEN);
        assertThat(call(HttpMethod.POST, "/api/v1/admin/buildings", student, Map.of("name", "X")).getStatusCode())
                .isEqualTo(HttpStatus.FORBIDDEN);
        assertThat(call(HttpMethod.DELETE, "/api/v1/admin/buildings/" + buildingId, user, null).getStatusCode())
                .isEqualTo(HttpStatus.FORBIDDEN);
        assertThat(call(HttpMethod.GET, "/api/v1/buildings", student, null).getStatusCode())
                .isEqualTo(HttpStatus.OK);
    }

    @Test
    void invalidRoomIsRejectedWithFieldErrors() {
        Map<String, Object> body = new HashMap<>();
        body.put("name", " ");
        body.put("seats", 0);
        body.put("walkMinutes", -1);
        body.put("keyboxPin", "12");

        ResponseEntity<JsonNode> response = call(HttpMethod.POST, "/api/v1/admin/rooms", admin, body);

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        JsonNode errors = response.getBody().get("errors");
        assertThat(errors.has("floorId")).isTrue();
        assertThat(errors.has("name")).isTrue();
        assertThat(errors.get("seats").asText()).isEqualTo("Mindestens 1 Sitzplatz.");
        assertThat(errors.has("walkMinutes")).isTrue();
        assertThat(errors.has("accessType")).isTrue();
        assertThat(errors.has("keyboxPin")).isTrue();
    }

    @Test
    void keyboxPinIsOnlyAllowedForKeyboxRooms() {
        long floorId = createFloor(createBuilding("MCI II"), 0);
        Map<String, Object> body = room(floorId, "Raum 1");
        body.put("keyboxPin", "4711");

        ResponseEntity<JsonNode> response = call(HttpMethod.POST, "/api/v1/admin/rooms", admin, body);

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(response.getBody().get("errors").has("keyboxPin")).isTrue();
    }

    @Test
    void invalidOpeningHoursAreRejected() {
        long floorId = createFloor(createBuilding("MCI II"), 0);
        Map<String, Object> body = room(floorId, "Raum 1");
        body.put("openingHours", List.of(Map.of("weekday", "MONDAY", "open", "18:00", "close", "08:00")));

        ResponseEntity<JsonNode> response = call(HttpMethod.POST, "/api/v1/admin/rooms", admin, body);

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(response.getBody().get("errors").has("openingHours")).isTrue();
    }

    @Test
    void keyboxPinIsOnlyVisibleToAdmins() {
        long floorId = createFloor(createBuilding("MCI III"), 1);
        Map<String, Object> body = room(floorId, "Keybox-Raum");
        body.put("accessType", "KEYBOX");
        body.put("keyboxPin", "4711");
        body.put("studentBookable", true);
        long roomId = createRoom(body);

        JsonNode forUser = call(HttpMethod.GET, "/api/v1/rooms/" + roomId, user, null).getBody();
        JsonNode forStudentList = call(HttpMethod.GET, "/api/v1/rooms", student, null).getBody().get("content");
        JsonNode forAdmin = call(HttpMethod.GET, "/api/v1/admin/rooms/" + roomId, admin, null).getBody();

        assertThat(forUser.has("keyboxPin")).isFalse();
        assertThat(forStudentList.get(0).has("keyboxPin")).isFalse();
        assertThat(forAdmin.get("keyboxPin").asText()).isEqualTo("4711");
    }

    @Test
    void studentsOnlySeeStudentBookableRooms() {
        long floorId = createFloor(createBuilding("MCI I"), 0);
        Map<String, Object> forStudents = room(floorId, "Lernraum");
        forStudents.put("studentBookable", true);
        createRoom(forStudents);
        long staffOnly = createRoom(room(floorId, "Besprechungsraum"));

        assertThat(names(call(HttpMethod.GET, "/api/v1/rooms", student, null).getBody().get("content")))
                .containsExactly("Lernraum");
        assertThat(names(call(HttpMethod.GET, "/api/v1/rooms", user, null).getBody().get("content")))
                .containsExactlyInAnyOrder("Lernraum", "Besprechungsraum");
        assertThat(call(HttpMethod.GET, "/api/v1/rooms/" + staffOnly, student, null).getStatusCode())
                .isEqualTo(HttpStatus.NOT_FOUND);
    }

    @Test
    void roomWithActiveBookingCannotBeDeleted() {
        long roomId = createRoom(room(createFloor(createBuilding("MCI I"), 0), "Raum 1"));
        Room room = rooms.findById(roomId).orElseThrow();
        User booker = users.findByEmailIgnoreCase("uwe@test.local").orElseThrow();
        Instant start = Instant.now().plus(Duration.ofHours(1));
        bookings.save(new Booking(room, booker, start, start.plus(Duration.ofHours(1)), start.plus(Duration.ofMinutes(5))));

        assertThat(call(HttpMethod.DELETE, "/api/v1/admin/rooms/" + roomId, admin, null).getStatusCode())
                .isEqualTo(HttpStatus.CONFLICT);
        assertThat(rooms.findById(roomId).orElseThrow().isActive()).isTrue();
    }

    @Test
    void deletingRoomWithoutActiveBookingsDeactivatesIt() {
        long roomId = createRoom(room(createFloor(createBuilding("MCI I"), 0), "Raum 1"));

        assertThat(call(HttpMethod.DELETE, "/api/v1/admin/rooms/" + roomId, admin, null).getStatusCode())
                .isEqualTo(HttpStatus.NO_CONTENT);

        assertThat(rooms.findById(roomId)).hasValueSatisfying(r -> assertThat(r.isActive()).isFalse());
        assertThat(call(HttpMethod.GET, "/api/v1/rooms", user, null).getBody().get("content")).isEmpty();
        assertThat(call(HttpMethod.GET, "/api/v1/rooms/" + roomId, user, null).getStatusCode())
                .isEqualTo(HttpStatus.NOT_FOUND);
        assertThat(call(HttpMethod.GET, "/api/v1/admin/rooms", admin, null).getBody().get(0).get("active").asBoolean())
                .isFalse();
    }

    @Test
    void updateReplacesFieldsAndOpeningHours() {
        long floorId = createFloor(createBuilding("MCI I"), 0);
        Map<String, Object> body = room(floorId, "Raum 1");
        body.put("openingHours", List.of(Map.of("weekday", "MONDAY", "open", "08:00", "close", "12:00")));
        long roomId = createRoom(body);

        body.put("name", "Raum 1a");
        body.put("seats", 20);
        body.put("openingHours", List.of(
                Map.of("weekday", "MONDAY", "open", "09:00", "close", "13:00"),
                Map.of("weekday", "TUESDAY", "open", "09:00", "close", "13:00")));
        ResponseEntity<JsonNode> updated = call(HttpMethod.PUT, "/api/v1/admin/rooms/" + roomId, admin, body);

        assertThat(updated.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(updated.getBody().get("name").asText()).isEqualTo("Raum 1a");
        assertThat(updated.getBody().get("seats").asInt()).isEqualTo(20);
        assertThat(updated.getBody().get("openingHours")).hasSize(2);
        assertThat(updated.getBody().get("openingHours").get(0).get("open").asText()).startsWith("09:00");
    }

    @Test
    void duplicatesAreConflicts() {
        long buildingId = createBuilding("MCI I");
        long floorId = createFloor(buildingId, 0);
        createRoom(room(floorId, "Raum 1"));

        assertThat(call(HttpMethod.POST, "/api/v1/admin/buildings", admin, Map.of("name", "MCI I")).getStatusCode())
                .isEqualTo(HttpStatus.CONFLICT);
        assertThat(call(HttpMethod.POST, "/api/v1/admin/floors", admin, Map.of("buildingId", buildingId, "level", 0))
                .getStatusCode()).isEqualTo(HttpStatus.CONFLICT);
        assertThat(call(HttpMethod.POST, "/api/v1/admin/rooms", admin, room(floorId, "Raum 1")).getStatusCode())
                .isEqualTo(HttpStatus.CONFLICT);
    }

    @Test
    void floorWithRoomsCannotBeDeleted() {
        long buildingId = createBuilding("MCI I");
        long usedFloor = createFloor(buildingId, 0);
        long emptyFloor = createFloor(buildingId, 1);
        createRoom(room(usedFloor, "Raum 1"));

        assertThat(call(HttpMethod.DELETE, "/api/v1/admin/floors/" + usedFloor, admin, null).getStatusCode())
                .isEqualTo(HttpStatus.CONFLICT);
        assertThat(call(HttpMethod.DELETE, "/api/v1/admin/floors/" + emptyFloor, admin, null).getStatusCode())
                .isEqualTo(HttpStatus.NO_CONTENT);
    }

    @Test
    void roomsOfDeactivatedBuildingsAreHidden() {
        long buildingId = createBuilding("MCI I");
        createRoom(room(createFloor(buildingId, 0), "Raum 1"));

        assertThat(call(HttpMethod.DELETE, "/api/v1/admin/buildings/" + buildingId, admin, null).getStatusCode())
                .isEqualTo(HttpStatus.NO_CONTENT);

        assertThat(call(HttpMethod.GET, "/api/v1/buildings", user, null).getBody()).isEmpty();
        assertThat(call(HttpMethod.GET, "/api/v1/rooms", user, null).getBody().get("content")).isEmpty();
        assertThat(call(HttpMethod.GET, "/api/v1/admin/buildings", admin, null).getBody()).hasSize(1);
    }

    /** Die Anzahl der SQL-Statements darf nicht mit der Zahl der Räume wachsen. */
    @Test
    void roomListDoesNotCauseNPlusOneQueries() {
        Tag beamer = tags.save(new Tag("Beamer", true));
        Tag whiteboard = tags.save(new Tag("Whiteboard", true));
        for (int b = 1; b <= 3; b++) {
            Building building = buildings.save(new Building("Gebäude " + b, null));
            for (int f = 0; f < 2; f++) {
                Floor floor = floors.save(new Floor(building, f, null));
                for (int r = 1; r <= 3; r++) {
                    Room room = new Room(floor, "Raum " + f + "." + r, 10, AccessType.OPEN);
                    room.getTags().add(beamer);
                    room.getTags().add(whiteboard);
                    rooms.save(room);
                }
            }
        }
        // Die Token-Prüfung (INT-14, ADR-019) liest das Konto beim ersten Aufruf je 30 s (`AccountLookup`); die
        // Konten entstehen in jedem Test neu. Einmal vorher anfragen, damit unten nur die Abfragen der Listen zählen
        assertThat(call(HttpMethod.GET, "/api/v1/me", admin, null).getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(call(HttpMethod.GET, "/api/v1/me", user, null).getStatusCode()).isEqualTo(HttpStatus.OK);
        Statistics statistics = entityManagerFactory.unwrap(SessionFactory.class).getStatistics();
        statistics.setStatisticsEnabled(true);

        try {
            statistics.clear();
            ResponseEntity<JsonNode> adminList = call(HttpMethod.GET, "/api/v1/admin/rooms", admin, null);
            long adminStatements = statistics.getPrepareStatementCount();

            statistics.clear();
            ResponseEntity<JsonNode> userList = call(HttpMethod.GET, "/api/v1/rooms", user, null);
            long userStatements = statistics.getPrepareStatementCount();

            assertThat(adminList.getBody()).hasSize(18);
            JsonNode userRooms = userList.getBody().get("content");
            assertThat(userRooms).hasSize(18);
            assertThat(userRooms.get(0).get("tags")).hasSize(2);
            assertThat(userRooms.get(0).get("buildingName").asText()).startsWith("Gebäude");
            // eine Abfrage für Räume mit Stockwerk, Gebäude und Tags, eine für die Öffnungszeiten; die native
            // Suchabfrage der Raumsuche (INT-19) läuft über JDBC und zählt in der Hibernate-Statistik nicht mit
            assertThat(adminStatements).isLessThanOrEqualTo(2);
            assertThat(userStatements).isLessThanOrEqualTo(2);
        } finally {
            statistics.setStatisticsEnabled(false);
        }
    }
}
