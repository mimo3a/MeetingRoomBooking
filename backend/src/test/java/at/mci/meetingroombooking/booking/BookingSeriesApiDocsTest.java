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
 * Swagger beschreibt die Serien so, wie sie gelten (INT-93, Kriterium 1 „OpenAPI“): vier Endpunkte unter dem Tag
 * „Serien“, die Anfrage mit fünf Pflichtfeldern und ihren Typen, der Standort-Header, {@code from} beim Stornieren,
 * Status und Grund je Termin als Aufzählung, die 409 als {@code SeriesConflictProblem}, die Fehler 400 bis 404 als
 * {@code SeriesProblem} (nicht mit dem Schema der erfolgreichen Antwort) und die neuen Felder an den
 * Antworten von {@code /bookings} und {@code /admin/bookings}. Wie {@code BookingApiDocsTest} für INT-25.
 */
@WebMvcTest(controllers = {BookingSeriesController.class, BookingController.class, AdminBookingController.class})
@Import({SecurityConfig.class, JwtConfig.class, AccountTokenValidator.class})
@EnableConfigurationProperties(JwtProperties.class)
@ImportAutoConfiguration({SpringDocConfiguration.class, SpringDocConfigProperties.class,
        SpringDocSpecPropertiesConfiguration.class, SpringDocWebMvcConfiguration.class,
        SpringDocSecurityConfiguration.class})
class BookingSeriesApiDocsTest {

    private static final String SERIES = "/api/v1/booking-series";

    @Autowired MockMvc mvc;
    @MockitoBean BookingSeriesService seriesService;
    @MockitoBean BookingService bookingService;
    @MockitoBean BookingListService bookingListService;
    @MockitoBean CheckInService checkInService;
    @MockitoBean BookingAlternativesService alternativesService;
    /** Kontostand für die Token-Prüfung (INT-14). */
    @MockitoBean AccountLookup accountLookup;

    private JsonNode docs;

    @BeforeEach
    void readDocs() throws Exception {
        docs = new ObjectMapper().readTree(mvc.perform(get("/v3/api-docs")).andReturn().getResponse()
                .getContentAsString());
    }

    private JsonNode operation(String path, String method) {
        JsonNode operation = docs.path("paths").path(path).path(method);
        assertThat(operation.isMissingNode()).as(method + " " + path).isFalse();
        return operation;
    }

    private JsonNode schema(String name) {
        JsonNode schema = docs.path("components").path("schemas").path(name);
        assertThat(schema.isMissingNode()).as("Schema " + name).isFalse();
        return schema;
    }

    private static JsonNode parameter(JsonNode operation, String name) {
        for (JsonNode parameter : operation.path("parameters")) {
            if (parameter.path("name").asText().equals(name)) {
                return parameter;
            }
        }
        throw new AssertionError("Parameter fehlt: " + name);
    }

    private static List<String> names(JsonNode node) {
        List<String> names = new ArrayList<>();
        node.fieldNames().forEachRemaining(names::add);
        return names;
    }

    private static List<String> texts(JsonNode array) {
        List<String> texts = new ArrayList<>();
        array.forEach(item -> texts.add(item.asText()));
        return texts;
    }

    private static String ref(JsonNode content) {
        return content.findValue("$ref").asText();
    }

    @Test
    void fourEndpointsUnderTheTagSeries() {
        for (JsonNode operation : List.of(operation(SERIES + "/preview", "post"), operation(SERIES, "post"),
                operation(SERIES + "/{id}", "get"), operation(SERIES + "/{id}", "delete"))) {
            assertThat(texts(operation.path("tags"))).containsExactly("Serien");
        }
        assertThat(ref(operation(SERIES + "/preview", "post").path("responses").path("200")))
                .isEqualTo("#/components/schemas/BookingSeriesPreview");
        assertThat(ref(operation(SERIES, "post").path("responses").path("201")))
                .isEqualTo("#/components/schemas/BookingSeriesCreated");
        assertThat(ref(operation(SERIES + "/{id}", "get").path("responses").path("200")))
                .isEqualTo("#/components/schemas/BookingSeriesResponse");
        assertThat(ref(operation(SERIES + "/{id}", "delete").path("responses").path("200")))
                .isEqualTo("#/components/schemas/BookingSeriesCancelResponse");
        assertThat(names(operation(SERIES, "post").path("responses")))
                .contains("201", "400", "401", "403", "404", "409");
    }

    @Test
    void requestHasFiveRequiredFieldsWithTheirTypesAndTheLocationHeader() {
        for (String path : List.of(SERIES + "/preview", SERIES)) {
            JsonNode post = operation(path, "post");
            assertThat(post.path("requestBody").path("required").asBoolean()).as(path).isTrue();
            assertThat(ref(post.path("requestBody"))).isEqualTo("#/components/schemas/BookingSeriesRequest");
            assertThat(parameter(post, "X-Simulated-Location").path("in").asText()).isEqualTo("header");
            assertThat(parameter(post, "X-Simulated-Location").path("required").asBoolean()).isFalse();
        }
        JsonNode request = schema("BookingSeriesRequest");
        assertThat(texts(request.path("required"))).containsExactlyInAnyOrder("roomId", "start", "end", "rhythm",
                "until");
        JsonNode properties = request.path("properties");
        assertThat(properties.path("start").path("format").asText()).isEqualTo("date-time");
        assertThat(properties.path("until").path("format").asText()).isEqualTo("date");
        assertThat(texts(properties.path("rhythm").path("enum"))).containsExactly("WEEKLY", "BIWEEKLY");
    }

    @Test
    void cancelTakesAnOptionalFromAsDateTime() {
        JsonNode from = parameter(operation(SERIES + "/{id}", "delete"), "from");
        assertThat(from.path("in").asText()).isEqualTo("query");
        assertThat(from.path("required").asBoolean()).isFalse();
        assertThat(from.path("schema").path("format").asText()).isEqualTo("date-time");
    }

    @Test
    void everyOccurrenceHasStatusAndReasonAsEnumsAndOptionalAlternatives() {
        JsonNode occurrence = schema("SeriesOccurrencePreview").path("properties");
        assertThat(names(occurrence)).containsExactly("number", "start", "end", "status", "reason", "message",
                "alternatives");
        assertThat(texts(occurrence.path("status").path("enum"))).containsExactly("FREE", "TAKEN", "NOT_POSSIBLE");
        assertThat(texts(occurrence.path("reason").path("enum"))).containsExactly("ROOM_TAKEN", "LIMIT_REACHED",
                "LEAD_TIME", "CLOSED", "OPENING_HOURS");
        assertThat(ref(occurrence.path("alternatives"))).isEqualTo("#/components/schemas/BookingAlternatives");

        assertThat(names(schema("BookingSeriesResponse").path("properties"))).containsExactly("id", "roomId",
                "roomName", "buildingName", "userId", "userName", "rhythm", "start", "end", "until", "status",
                "createdAt", "endedAt", "remaining", "occurrences");
        assertThat(texts(schema("BookingSeriesResponse").path("properties").path("status").path("enum")))
                .containsExactly("ACTIVE", "CANCELLED", "AUTO_CANCELLED");
        assertThat(names(schema("SeriesOccurrence").path("properties"))).containsExactly("number", "start", "end",
                "bookingId", "status");
        assertThat(names(schema("BookingSeriesCreated").path("properties"))).containsExactly("series", "skipped");
        assertThat(names(schema("BookingSeriesCancelResponse").path("properties")))
                .containsExactly("cancelledBookingIds", "series");
    }

    @Test
    void conflictOfPostSeriesIsAProblemWithCodeAndOccurrences() {
        JsonNode conflict = operation(SERIES, "post").path("responses").path("409").path("content");
        assertThat(names(conflict)).containsExactly("application/problem+json");
        assertThat(ref(conflict)).isEqualTo("#/components/schemas/SeriesConflictProblem");
        JsonNode problem = schema("SeriesConflictProblem").path("properties");
        assertThat(names(problem)).containsExactly("type", "title", "status", "detail", "instance", "code",
                "occurrences");
        assertThat(texts(problem.path("code").path("enum"))).containsExactly("SERIES_NOTHING_FREE", "ROOM_TAKEN");
        assertThat(problem.path("occurrences").path("items").path("$ref").asText())
                .isEqualTo("#/components/schemas/SeriesOccurrencePreview");
    }

    @Test
    void errorsAreProblemDetailsNotTheSchemaOfTheSuccess() {
        // Ohne eigene Angabe nennt springdoc für jeden Fehler das Schema der erfolgreichen Antwort
        List<String> checked = new ArrayList<>();
        for (String[] endpoint : List.of(new String[] {SERIES + "/preview", "post"}, new String[] {SERIES, "post"},
                new String[] {SERIES + "/{id}", "get"}, new String[] {SERIES + "/{id}", "delete"})) {
            JsonNode responses = operation(endpoint[0], endpoint[1]).path("responses");
            for (String code : List.of("400", "401", "403", "404")) {
                JsonNode content = responses.path(code).path("content");
                String label = endpoint[1] + " " + endpoint[0] + " " + code;
                assertThat(names(content)).as(label).containsExactly("application/problem+json");
                assertThat(ref(content)).as(label).isEqualTo("#/components/schemas/SeriesProblem");
                checked.add(label);
            }
        }
        assertThat(checked).hasSize(16);
        assertThat(names(schema("SeriesProblem").path("properties"))).containsExactly("type", "title", "status",
                "detail", "instance", "errors");
    }

    @Test
    void bookingAnswersNameTheirSeries() {
        assertThat(names(schema("BookingResponse").path("properties"))).last().isEqualTo("seriesId");
        assertThat(names(schema("AdminBookingResponse").path("properties"))).last().isEqualTo("seriesId");
        JsonNode mine = schema("MyBookingResponse").path("properties");
        assertThat(names(mine)).last().isEqualTo("series");
        assertThat(ref(mine.path("series"))).isEqualTo("#/components/schemas/BookingSeriesRef");
        assertThat(names(schema("BookingSeriesRef").path("properties"))).containsExactly("id", "rhythm", "number",
                "count", "status");
    }
}
