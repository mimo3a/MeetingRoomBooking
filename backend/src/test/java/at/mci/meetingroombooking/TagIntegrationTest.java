package at.mci.meetingroombooking;

import static org.assertj.core.api.Assertions.assertThat;

import at.mci.meetingroombooking.facility.Tag;
import at.mci.meetingroombooking.facility.TagRepository;
import at.mci.meetingroombooking.identity.LoginResponse;
import at.mci.meetingroombooking.identity.Role;
import at.mci.meetingroombooking.identity.User;
import at.mci.meetingroombooking.identity.UserRepository;
import com.fasterxml.jackson.databind.JsonNode;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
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

/** INT-16: Tag-Verwaltung (Kernset + Admin-Tags) und Zuordnung über das Raum-Update. */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@Import(TestcontainersConfiguration.class)
class TagIntegrationTest {

    private static final String PASSWORD = "geheim123";

    @Autowired TestRestTemplate rest;
    @Autowired JdbcTemplate jdbc;
    @Autowired PasswordEncoder passwordEncoder;
    @Autowired UserRepository users;
    @Autowired TagRepository tags;

    private String admin;
    private String user;
    private String student;
    private long beamerId;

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
        beamerId = tags.save(new Tag("Beamer", true)).getId();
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

    private long createTag(String name) {
        ResponseEntity<JsonNode> response = call(HttpMethod.POST, "/api/v1/admin/tags", admin, Map.of("name", name));
        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.CREATED);
        return response.getBody().get("id").asLong();
    }

    private long createFloor() {
        long buildingId = call(HttpMethod.POST, "/api/v1/admin/buildings", admin, Map.of("name", "MCI I"))
                .getBody().get("id").asLong();
        return call(HttpMethod.POST, "/api/v1/admin/floors", admin, Map.of("buildingId", buildingId, "level", 0))
                .getBody().get("id").asLong();
    }

    private static Map<String, Object> room(long floorId, List<Long> tagIds) {
        Map<String, Object> room = new HashMap<>();
        room.put("floorId", floorId);
        room.put("name", "Raum 1");
        room.put("seats", 12);
        room.put("accessType", "OPEN");
        room.put("tagIds", tagIds);
        return room;
    }

    private static List<String> tagNames(JsonNode room) {
        List<String> names = new ArrayList<>();
        room.get("tags").forEach(tag -> names.add(tag.get("name").asText()));
        return names;
    }

    // ---------- Tests ----------

    @Test
    void allRolesCanListTagsSortedByName() {
        createTag("Whiteboard");
        createTag("Flipchart");

        for (String token : List.of(admin, user, student)) {
            ResponseEntity<JsonNode> response = call(HttpMethod.GET, "/api/v1/tags", token, null);
            assertThat(response.getStatusCode()).isEqualTo(HttpStatus.OK);
            List<String> names = new ArrayList<>();
            response.getBody().forEach(tag -> names.add(tag.get("name").asText()));
            assertThat(names).containsExactly("Beamer", "Flipchart", "Whiteboard");
        }
    }

    @Test
    void adminCreatesRenamesAndDeletesOwnTags() {
        ResponseEntity<JsonNode> created = call(HttpMethod.POST, "/api/v1/admin/tags", admin, Map.of("name", " Flipchart "));
        assertThat(created.getStatusCode()).isEqualTo(HttpStatus.CREATED);
        assertThat(created.getBody().get("name").asText()).isEqualTo("Flipchart");
        assertThat(created.getBody().get("predefined").asBoolean()).isFalse();
        long id = created.getBody().get("id").asLong();

        ResponseEntity<JsonNode> renamed = call(HttpMethod.PUT, "/api/v1/admin/tags/" + id, admin, Map.of("name", "Flipchart groß"));
        assertThat(renamed.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(renamed.getBody().get("name").asText()).isEqualTo("Flipchart groß");

        assertThat(call(HttpMethod.DELETE, "/api/v1/admin/tags/" + id, admin, null).getStatusCode())
                .isEqualTo(HttpStatus.NO_CONTENT);
        assertThat(tags.findById(id)).isEmpty();
    }

    @Test
    void usersAndStudentsCannotManageTags() {
        assertThat(call(HttpMethod.POST, "/api/v1/admin/tags", user, Map.of("name", "X")).getStatusCode())
                .isEqualTo(HttpStatus.FORBIDDEN);
        assertThat(call(HttpMethod.PUT, "/api/v1/admin/tags/" + beamerId, student, Map.of("name", "X")).getStatusCode())
                .isEqualTo(HttpStatus.FORBIDDEN);
        assertThat(call(HttpMethod.DELETE, "/api/v1/admin/tags/" + beamerId, user, null).getStatusCode())
                .isEqualTo(HttpStatus.FORBIDDEN);
    }

    @Test
    void predefinedTagsCannotBeDeleted() {
        assertThat(call(HttpMethod.DELETE, "/api/v1/admin/tags/" + beamerId, admin, null).getStatusCode())
                .isEqualTo(HttpStatus.CONFLICT);
        assertThat(tags.findById(beamerId)).isPresent();
    }

    @Test
    void tagNamesAreUniqueIgnoringCase() {
        long flipchart = createTag("Flipchart");

        assertThat(call(HttpMethod.POST, "/api/v1/admin/tags", admin, Map.of("name", "beamer")).getStatusCode())
                .isEqualTo(HttpStatus.CONFLICT);
        assertThat(call(HttpMethod.PUT, "/api/v1/admin/tags/" + flipchart, admin, Map.of("name", "BEAMER")).getStatusCode())
                .isEqualTo(HttpStatus.CONFLICT);
    }

    @Test
    void invalidTagIsRejectedWithFieldErrors() {
        ResponseEntity<JsonNode> response = call(HttpMethod.POST, "/api/v1/admin/tags", admin, Map.of("name", " "));

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(response.getBody().get("errors").has("name")).isTrue();
    }

    @Test
    void tagsAreAssignedAndRemovedViaRoomUpdate() {
        long flipchart = createTag("Flipchart");
        long floorId = createFloor();

        ResponseEntity<JsonNode> created = call(HttpMethod.POST, "/api/v1/admin/rooms", admin,
                room(floorId, List.of(beamerId, flipchart)));
        assertThat(created.getStatusCode()).isEqualTo(HttpStatus.CREATED);
        assertThat(tagNames(created.getBody())).containsExactly("Beamer", "Flipchart");
        long roomId = created.getBody().get("id").asLong();

        ResponseEntity<JsonNode> updated = call(HttpMethod.PUT, "/api/v1/admin/rooms/" + roomId, admin,
                room(floorId, List.of(flipchart)));
        assertThat(updated.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(tagNames(updated.getBody())).containsExactly("Flipchart");

        JsonNode visible = call(HttpMethod.GET, "/api/v1/rooms/" + roomId, user, null).getBody();
        assertThat(tagNames(visible)).containsExactly("Flipchart");

        JsonNode cleared = call(HttpMethod.PUT, "/api/v1/admin/rooms/" + roomId, admin, room(floorId, List.of()))
                .getBody();
        assertThat(cleared.get("tags")).isEmpty();
    }

    @Test
    void unknownTagIdIsRejected() {
        long floorId = createFloor();

        ResponseEntity<JsonNode> response = call(HttpMethod.POST, "/api/v1/admin/rooms", admin,
                room(floorId, List.of(beamerId, 9999L)));

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(response.getBody().get("errors").get("tagIds").asText()).contains("9999");
    }

    @Test
    void deletingTagRemovesItsRoomAssignments() {
        long flipchart = createTag("Flipchart");
        long roomId = call(HttpMethod.POST, "/api/v1/admin/rooms", admin, room(createFloor(), List.of(beamerId, flipchart)))
                .getBody().get("id").asLong();

        assertThat(call(HttpMethod.DELETE, "/api/v1/admin/tags/" + flipchart, admin, null).getStatusCode())
                .isEqualTo(HttpStatus.NO_CONTENT);

        assertThat(tagNames(call(HttpMethod.GET, "/api/v1/admin/rooms/" + roomId, admin, null).getBody()))
                .containsExactly("Beamer");
        assertThat(jdbc.queryForObject("SELECT count(*) FROM room_tag WHERE tag_id = ?", Long.class, flipchart))
                .isZero();
    }
}
