package at.mci.meetingroombooking.booking;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import at.mci.meetingroombooking.config.JwtConfig;
import at.mci.meetingroombooking.config.SecurityConfig;
import at.mci.meetingroombooking.identity.AccountLookup;
import at.mci.meetingroombooking.identity.AccountTokenValidator;
import at.mci.meetingroombooking.identity.JwtProperties;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.web.server.ResponseStatusException;

/**
 * Web-Schicht der Serien (INT-93) mit der echten Sicherheitskonfiguration, ohne Datenbank (läuft ohne Docker): Pflicht
 * zur Anmeldung, Bean Validation vor dem Header {@code X-Simulated-Location}, Standort und Person bis zum Dienst, die
 * Fehler des Dienstes (403 für Students, 403/404 bei fremden Serien) als Problem Details, die 409
 * {@code SERIES_NOTHING_FREE} mit allen Terminen und die Form der Antworten (Zeiten ohne Millisekunden, Felder mit
 * {@code null}, fehlende Felder). Die Regeln selbst prüfen {@code BookingSeriesServiceTest} und die Integrationstests.
 */
@WebMvcTest(controllers = BookingSeriesController.class)
@Import({SecurityConfig.class, JwtConfig.class, AccountTokenValidator.class})
@EnableConfigurationProperties(JwtProperties.class)
class BookingSeriesControllerTest {

    private static final String BODY = """
            {"roomId": 1, "start": "2026-11-10T09:00:00Z", "end": "2026-11-10T10:00:00Z", "rhythm": "WEEKLY",
             "until": "2026-12-01"}""";
    private static final Instant FIRST = Instant.parse("2026-11-10T09:00:00Z");
    private static final Instant SECOND = Instant.parse("2026-11-17T09:00:00Z");

    @Autowired MockMvc mvc;
    @MockitoBean BookingSeriesService seriesService;
    /** Kontostand für die Token-Prüfung (INT-14). */
    @MockitoBean AccountLookup accountLookup;

    private static MockHttpServletRequestBuilder asLena(MockHttpServletRequestBuilder request) {
        return request.with(jwt().jwt(token -> token.subject("2")));
    }

    private static MockHttpServletRequestBuilder postJson(String path, String body) {
        return asLena(post(path)).contentType(MediaType.APPLICATION_JSON).content(body);
    }

    private static SeriesOccurrencePreview free(int number, Instant start) {
        return new SeriesOccurrencePreview(number, start, start.plusSeconds(3600), OccurrenceStatus.FREE, null, null,
                null);
    }

    private static SeriesOccurrencePreview taken(int number, Instant start, BookingAlternatives alternatives) {
        return new SeriesOccurrencePreview(number, start, start.plusSeconds(3600), OccurrenceStatus.TAKEN,
                OccurrenceReason.ROOM_TAKEN, BookingRules.ROOM_TAKEN_MESSAGE, alternatives);
    }

    private static BookingSeriesResponse series(SeriesStatus status, Instant endedAt) {
        return new BookingSeriesResponse(7L, 1L, "I-0.12 Besprechung", "MCI I", null, null, SeriesRhythm.WEEKLY,
                FIRST, FIRST.plusSeconds(3600), LocalDate.of(2026, 11, 17), status,
                Instant.parse("2026-11-09T08:51:12Z"), endedAt, 1, List.of(
                        new SeriesOccurrence(1, FIRST, FIRST.plusSeconds(3600), 812L, BookingStatus.RESERVED),
                        new SeriesOccurrence(2, SECOND, SECOND.plusSeconds(3600), null, null)));
    }

    // ---------- Anmeldung und Prüfung der Anfrage ----------

    @Test
    void everyEndpointNeedsALogin() throws Exception {
        mvc.perform(post("/api/v1/booking-series/preview").contentType(MediaType.APPLICATION_JSON).content(BODY))
                .andExpect(status().isUnauthorized());
        mvc.perform(post("/api/v1/booking-series").contentType(MediaType.APPLICATION_JSON).content(BODY))
                .andExpect(status().isUnauthorized());
        mvc.perform(get("/api/v1/booking-series/7")).andExpect(status().isUnauthorized());
        mvc.perform(delete("/api/v1/booking-series/7")).andExpect(status().isUnauthorized());

        verifyNoInteractions(seriesService);
    }

    @Test
    void missingFieldsAreNamedAllAtOnceBeforeTheHeaderIsRead() throws Exception {
        for (String path : List.of("/api/v1/booking-series/preview", "/api/v1/booking-series")) {
            mvc.perform(postJson(path, "{}").header("X-Simulated-Location", "im MCI I"))
                    .andExpect(status().isBadRequest())
                    .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                    .andExpect(jsonPath("$.title").value("Ungültige Eingabe"))
                    .andExpect(jsonPath("$.detail").value("Die Eingaben sind ungültig."))
                    .andExpect(jsonPath("$.errors.roomId").value("Raum fehlt."))
                    .andExpect(jsonPath("$.errors.start").value("Beginn fehlt."))
                    .andExpect(jsonPath("$.errors.end").value("Ende fehlt."))
                    .andExpect(jsonPath("$.errors.rhythm").value("Rhythmus fehlt."))
                    .andExpect(jsonPath("$.errors.until").value("Enddatum fehlt."))
                    .andExpect(jsonPath("$.errors['X-Simulated-Location']").doesNotExist());
        }
        verifyNoInteractions(seriesService);
    }

    @Test
    void unknownRhythmAndUnreadableDateAreBadRequestsWithoutFieldErrors() throws Exception {
        for (String body : List.of(BODY.replace("WEEKLY", "MONTHLY"), BODY.replace("2026-12-01", "2026-13-01"),
                BODY.replace("2026-12-01", "1.12.2026"), "{\"roomId\": ")) {
            mvc.perform(postJson("/api/v1/booking-series/preview", body))
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.detail").value("Failed to read request"))
                    .andExpect(jsonPath("$.errors").doesNotExist());
        }
        verifyNoInteractions(seriesService);
    }

    @Test
    void invalidLocationHeaderIsABadRequestAtTheHeader() throws Exception {
        mvc.perform(postJson("/api/v1/booking-series", BODY).header("X-Simulated-Location", "Building:1"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors['X-Simulated-Location']").value(SimulatedLocation.INVALID_MESSAGE));

        verifyNoInteractions(seriesService);
    }

    @Test
    void passesThePersonFromTheTokenAndTheLocationFromTheHeader() throws Exception {
        when(seriesService.preview(any(), any(), any())).thenReturn(new BookingSeriesPreview(1L,
                "I-0.12 Besprechung", SeriesRhythm.WEEKLY, LocalDate.of(2026, 12, 1), List.of()));
        when(seriesService.create(any(), any(), any())).thenReturn(new BookingSeriesCreated(
                series(SeriesStatus.ACTIVE, null), List.of()));

        mvc.perform(postJson("/api/v1/booking-series/preview", BODY).header("X-Simulated-Location", "building:1"))
                .andExpect(status().isOk());
        mvc.perform(postJson("/api/v1/booking-series", BODY)).andExpect(status().isCreated())
                .andExpect(header().doesNotExist("Location"));

        BookingSeriesRequest request = new BookingSeriesRequest(1L, FIRST, FIRST.plusSeconds(3600),
                SeriesRhythm.WEEKLY, LocalDate.of(2026, 12, 1));
        verify(seriesService).preview(2L, request, SimulatedLocation.inBuilding(1));
        // Ohne Header: nicht im MCI-Netz
        verify(seriesService).create(2L, request, SimulatedLocation.REMOTE);
    }

    // ---------- Fehler des Dienstes ----------

    @Test
    void studentsGetForbiddenAsProblemDetails() throws Exception {
        when(seriesService.preview(any(), any(), any())).thenThrow(new ResponseStatusException(HttpStatus.FORBIDDEN,
                "Serienbuchungen sind für Studierende nicht möglich."));

        mvc.perform(postJson("/api/v1/booking-series/preview", BODY))
                .andExpect(status().isForbidden())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.title").value("Forbidden"))
                .andExpect(jsonPath("$.detail").value("Serienbuchungen sind für Studierende nicht möglich."));
    }

    @Test
    void otherPeoplesSeriesAreForbiddenAndUnknownOnesNotFound() throws Exception {
        when(seriesService.get(eq(7L), eq(2L))).thenThrow(new ResponseStatusException(HttpStatus.FORBIDDEN,
                "Nur die buchende Person und die Verwaltung sehen diese Serie."));
        when(seriesService.get(eq(8L), eq(2L))).thenThrow(new ResponseStatusException(HttpStatus.NOT_FOUND,
                "Serie 8 existiert nicht."));
        when(seriesService.cancel(eq(7L), eq(2L), any())).thenThrow(new ResponseStatusException(
                HttpStatus.FORBIDDEN, "Nur eigene Serien können storniert werden."));

        mvc.perform(asLena(get("/api/v1/booking-series/7"))).andExpect(status().isForbidden())
                .andExpect(jsonPath("$.detail").value("Nur die buchende Person und die Verwaltung sehen diese Serie."));
        mvc.perform(asLena(get("/api/v1/booking-series/8"))).andExpect(status().isNotFound())
                .andExpect(jsonPath("$.detail").value("Serie 8 existiert nicht."));
        mvc.perform(asLena(delete("/api/v1/booking-series/7"))).andExpect(status().isForbidden())
                .andExpect(jsonPath("$.detail").value("Nur eigene Serien können storniert werden."));
    }

    @Test
    void idAndFromMustBeReadable() throws Exception {
        mvc.perform(asLena(get("/api/v1/booking-series/abc"))).andExpect(status().isBadRequest());
        mvc.perform(asLena(delete("/api/v1/booking-series/7").param("from", "morgen")))
                .andExpect(status().isBadRequest());

        verifyNoInteractions(seriesService);
    }

    @Test
    void nothingFreeIsAConflictWithEveryOccurrenceButNoAlternatives() throws Exception {
        when(seriesService.create(any(), any(), any())).thenThrow(new SeriesNothingFreeException(List.of(
                taken(1, FIRST, null), taken(2, SECOND, null))));

        mvc.perform(postJson("/api/v1/booking-series", BODY))
                .andExpect(status().isConflict())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.type").value("about:blank"))
                .andExpect(jsonPath("$.title").value("Kein Termin frei"))
                .andExpect(jsonPath("$.status").value(409))
                .andExpect(jsonPath("$.detail").value("Kein Termin der Serie ist frei. Es wurde nichts gebucht."))
                .andExpect(jsonPath("$.instance").value("/api/v1/booking-series"))
                .andExpect(jsonPath("$.code").value("SERIES_NOTHING_FREE"))
                .andExpect(jsonPath("$.occurrences.length()").value(2))
                .andExpect(jsonPath("$.occurrences[1].number").value(2))
                .andExpect(jsonPath("$.occurrences[1].start").value("2026-11-17T09:00:00Z"))
                .andExpect(jsonPath("$.occurrences[1].status").value("TAKEN"))
                .andExpect(jsonPath("$.occurrences[1].reason").value("ROOM_TAKEN"))
                .andExpect(jsonPath("$.occurrences[1].message").value(BookingRules.ROOM_TAKEN_MESSAGE))
                .andExpect(jsonPath("$.occurrences[1].alternatives").doesNotExist());
    }

    // ---------- Form der Antworten ----------

    @Test
    void previewLeavesOutReasonOfFreeOccurrencesAndCarriesAlternatives() throws Exception {
        BookingAlternatives alternatives = new BookingAlternatives(
                List.of(new BookingAlternatives.TimeOption(SECOND.plusSeconds(5400), SECOND.plusSeconds(9000))),
                List.of(), List.of());
        when(seriesService.preview(any(), any(), any())).thenReturn(new BookingSeriesPreview(1L,
                "I-0.12 Besprechung", SeriesRhythm.WEEKLY, LocalDate.of(2026, 11, 17),
                List.of(free(1, FIRST), taken(2, SECOND, alternatives))));

        mvc.perform(postJson("/api/v1/booking-series/preview", BODY))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.roomName").value("I-0.12 Besprechung"))
                .andExpect(jsonPath("$.rhythm").value("WEEKLY"))
                .andExpect(jsonPath("$.until").value("2026-11-17"))
                .andExpect(jsonPath("$.occurrences[0].start").value("2026-11-10T09:00:00Z"))
                .andExpect(jsonPath("$.occurrences[0].status").value("FREE"))
                .andExpect(jsonPath("$.occurrences[0].reason").doesNotExist())
                .andExpect(jsonPath("$.occurrences[0].message").doesNotExist())
                .andExpect(jsonPath("$.occurrences[0].alternatives").doesNotExist())
                .andExpect(jsonPath("$.occurrences[1].alternatives.sameRoom[0].start").value("2026-11-17T10:30:00Z"))
                .andExpect(jsonPath("$.occurrences[1].alternatives.otherRooms").isEmpty());
    }

    @Test
    void createdSeriesShowsEveryOccurrenceWithNullsAndTheSkippedOnes() throws Exception {
        when(seriesService.create(any(), any(), any())).thenReturn(new BookingSeriesCreated(
                series(SeriesStatus.ACTIVE, null), List.of(taken(2, SECOND, null))));

        mvc.perform(postJson("/api/v1/booking-series", BODY))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.series.id").value(7))
                .andExpect(jsonPath("$.series.buildingName").value("MCI I"))
                // Nach der Anonymisierung leer, aber im JSON
                .andExpect(jsonPath("$.series.userId").hasJsonPath())
                .andExpect(jsonPath("$.series.userId").isEmpty())
                .andExpect(jsonPath("$.series.userName").hasJsonPath())
                .andExpect(jsonPath("$.series.createdAt").value("2026-11-09T08:51:12Z"))
                .andExpect(jsonPath("$.series.endedAt").doesNotExist())
                .andExpect(jsonPath("$.series.remaining").value(1))
                .andExpect(jsonPath("$.series.occurrences[0].bookingId").value(812))
                .andExpect(jsonPath("$.series.occurrences[0].status").value("RESERVED"))
                .andExpect(jsonPath("$.series.occurrences[1].bookingId").hasJsonPath())
                .andExpect(jsonPath("$.series.occurrences[1].bookingId").isEmpty())
                .andExpect(jsonPath("$.series.occurrences[1].status").hasJsonPath())
                .andExpect(jsonPath("$.skipped[0].number").value(2))
                .andExpect(jsonPath("$.skipped[0].reason").value("ROOM_TAKEN"))
                .andExpect(jsonPath("$.skipped[0].alternatives").doesNotExist());
    }

    @Test
    void cancelPassesFromAndAnswersWithTheCancelledIdsAndTheSeries() throws Exception {
        when(seriesService.cancel(eq(7L), eq(2L), any())).thenReturn(new BookingSeriesCancelResponse(
                List.of(813L, 815L), series(SeriesStatus.CANCELLED, Instant.parse("2026-11-24T09:05:30Z"))));

        mvc.perform(asLena(delete("/api/v1/booking-series/7").param("from", "2026-11-17T09:00:00Z")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.cancelledBookingIds[0]").value(813))
                .andExpect(jsonPath("$.cancelledBookingIds[1]").value(815))
                .andExpect(jsonPath("$.series.status").value("CANCELLED"))
                .andExpect(jsonPath("$.series.endedAt").value("2026-11-24T09:05:30Z"));
        mvc.perform(asLena(delete("/api/v1/booking-series/7"))).andExpect(status().isOk());

        verify(seriesService).cancel(7L, 2L, SECOND);
        verify(seriesService).cancel(eq(7L), eq(2L), isNull());
    }
}
