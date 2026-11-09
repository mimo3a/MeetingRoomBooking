package at.mci.meetingroombooking.booking;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;

import at.mci.meetingroombooking.config.JwtConfig;
import at.mci.meetingroombooking.config.SecurityConfig;
import at.mci.meetingroombooking.identity.AccountLookup;
import at.mci.meetingroombooking.identity.AccountTokenValidator;
import at.mci.meetingroombooking.identity.JwtProperties;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springdoc.core.configuration.SpringDocConfiguration;
import org.springdoc.core.configuration.SpringDocSecurityConfiguration;
import org.springdoc.core.configuration.SpringDocSpecPropertiesConfiguration;
import org.springdoc.core.properties.SpringDocConfigProperties;
import org.springdoc.webmvc.core.configuration.SpringDocWebMvcConfiguration;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.autoconfigure.ImportAutoConfiguration;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

/**
 * Swagger beschreibt die Alternativvorschläge so, wie sie gelten (INT-25): {@code GET /bookings/alternatives} mit drei
 * Pflichtparametern und ihrem echten Typ (der Controller liest sie als Text, damit die 400er deutsch sind), die 409
 * von {@code POST /bookings} als Problem Details mit {@code code} und {@code alternatives}, und jeder Raumvorschlag mit
 * {@code missingTags}. Ohne den Test sähen Swagger-UI und Client-Generatoren optionale Texte und eine 409 ohne
 * Vorschläge.
 */
@WebMvcTest(controllers = BookingController.class)
@Import({SecurityConfig.class, JwtConfig.class, AccountTokenValidator.class})
@EnableConfigurationProperties(JwtProperties.class)
@ImportAutoConfiguration({SpringDocConfiguration.class, SpringDocConfigProperties.class,
        SpringDocSpecPropertiesConfiguration.class, SpringDocWebMvcConfiguration.class,
        SpringDocSecurityConfiguration.class})
class BookingApiDocsTest {

    @Autowired MockMvc mvc;
    @MockitoBean BookingService bookingService;
    @MockitoBean BookingListService bookingListService;
    @MockitoBean CheckInService checkInService;
    /** Kontostand für die Token-Prüfung (INT-14). */
    @MockitoBean AccountLookup accountLookup;
    @MockitoBean BookingAlternativesService alternativesService;

    private JsonNode docs;

    @BeforeEach
    void readDocs() throws Exception {
        docs = new ObjectMapper().readTree(mvc.perform(get("/v3/api-docs")).andReturn().getResponse()
                .getContentAsString());
    }

    private JsonNode parameter(String name) {
        for (JsonNode parameter : docs.path("paths").path("/api/v1/bookings/alternatives").path("get")
                .path("parameters")) {
            if (parameter.path("name").asText().equals(name)) {
                return parameter;
            }
        }
        throw new AssertionError("Parameter fehlt: " + name);
    }

    private JsonNode schema(String name) {
        JsonNode schema = docs.path("components").path("schemas").path(name);
        assertThat(schema.isMissingNode()).as("Schema " + name).isFalse();
        return schema;
    }

    private static List<String> names(JsonNode node) {
        List<String> names = new ArrayList<>();
        node.fieldNames().forEachRemaining(names::add);
        return names;
    }

    @Test
    void alternativesParametersAreRequiredWithTheirRealType() {
        assertThat(parameter("roomId").path("required").asBoolean()).isTrue();
        assertThat(parameter("roomId").path("in").asText()).isEqualTo("query");
        assertThat(parameter("roomId").path("schema").path("type").asText()).isEqualTo("integer");
        assertThat(parameter("roomId").path("schema").path("format").asText()).isEqualTo("int64");
        for (String name : List.of("start", "end")) {
            assertThat(parameter(name).path("required").asBoolean()).as(name).isTrue();
            assertThat(parameter(name).path("schema").path("type").asText()).as(name).isEqualTo("string");
            assertThat(parameter(name).path("schema").path("format").asText()).as(name).isEqualTo("date-time");
        }
        assertThat(parameter("X-Simulated-Location").path("in").asText()).isEqualTo("header");
    }

    @Test
    void conflictOfPostBookingsIsAProblemWithCodeAndAlternatives() {
        JsonNode conflict = docs.path("paths").path("/api/v1/bookings").path("post").path("responses").path("409")
                .path("content");
        assertThat(names(conflict)).containsExactly("application/problem+json");
        assertThat(conflict.path("application/problem+json").path("schema").path("$ref").asText())
                .isEqualTo("#/components/schemas/BookingConflictProblem");
        JsonNode problem = schema("BookingConflictProblem").path("properties");
        assertThat(names(problem)).contains("type", "title", "status", "detail", "code", "alternatives");
        assertThat(problem.path("code").path("enum")).extracting(JsonNode::asText)
                .containsExactly("ROOM_TAKEN", "LIMIT_REACHED");
        assertThat(problem.path("alternatives").path("$ref").asText())
                .isEqualTo("#/components/schemas/BookingAlternatives");
    }

    @Test
    void alternativesAnswerDescribesTheGroupsAndMissingTags() {
        assertThat(names(schema("BookingAlternatives").path("properties")))
                .containsExactly("sameRoom", "otherRooms", "largerRooms");
        JsonNode room = schema("RoomOption").path("properties");
        assertThat(names(room)).containsExactly("roomId", "roomName", "buildingName", "seats", "walkMinutes",
                "missingTags", "start", "end");
        assertThat(room.path("missingTags").path("type").asText()).isEqualTo("array");
        assertThat(docs.path("paths").path("/api/v1/bookings/alternatives").path("get").path("responses")
                .path("200").path("content").findValue("$ref").asText())
                .isEqualTo("#/components/schemas/BookingAlternatives");
    }
}
