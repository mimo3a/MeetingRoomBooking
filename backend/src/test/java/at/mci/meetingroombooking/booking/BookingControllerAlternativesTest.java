package at.mci.meetingroombooking.booking;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import at.mci.meetingroombooking.booking.BookingAlternatives.RoomOption;
import at.mci.meetingroombooking.booking.BookingAlternatives.TimeOption;
import at.mci.meetingroombooking.booking.BookingConflictException.Code;
import at.mci.meetingroombooking.config.InvalidFieldException;
import at.mci.meetingroombooking.config.JwtConfig;
import at.mci.meetingroombooking.config.SecurityConfig;
import at.mci.meetingroombooking.identity.AccountLookup;
import at.mci.meetingroombooking.identity.AccountTokenValidator;
import at.mci.meetingroombooking.identity.JwtProperties;
import java.time.Instant;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

/**
 * Alternativvorschläge über HTTP (INT-25): {@code GET /api/v1/bookings/alternatives} prüft seine Parameter (400 als
 * Problem Details mit {@code errors}), liest den Standort aus dem Header und gibt die Vorschläge weiter; ein 409
 * {@code ROOM_TAKEN} oder {@code LIMIT_REACHED} von {@code POST /bookings} trägt dieselbe Form als
 * {@code alternatives}. Web-Schicht mit der echten Sicherheitskonfiguration, ohne Datenbank.
 */
@WebMvcTest(controllers = BookingController.class)
@Import({SecurityConfig.class, JwtConfig.class, AccountTokenValidator.class})
@EnableConfigurationProperties(JwtProperties.class)
class BookingControllerAlternativesTest {

    private static final Instant START = Instant.parse("2026-11-09T09:00:00Z");
    private static final Instant END = Instant.parse("2026-11-09T10:00:00Z");
    private static final BookingAlternatives SUGGESTIONS = new BookingAlternatives(
            List.of(new TimeOption(Instant.parse("2026-11-09T10:00:00Z"), Instant.parse("2026-11-09T11:00:00Z"))),
            List.of(),
            List.of(new RoomOption(22L, "I-0.15 Projektraum", "MCI I", 10, 3, List.of("Whiteboard"), START, END)));
    /** Beim Limit gibt es nur andere Zeiten: andere und größere Räume gingen zur Wunschzeit ebenso wenig. */
    private static final BookingAlternatives OTHER_TIMES = new BookingAlternatives(
            List.of(new TimeOption(Instant.parse("2026-11-09T11:00:00Z"), Instant.parse("2026-11-09T12:00:00Z"))),
            List.of(), List.of());
    private static final String TAKEN = "Der Raum ist in diesem Zeitraum bereits gebucht.";
    private static final String BODY = """
            {"roomId": 20, "start": "2026-11-09T09:00:00Z", "end": "2026-11-09T10:00:00Z"}""";

    @Autowired MockMvc mvc;
    @MockitoBean BookingService bookingService;
    @MockitoBean BookingListService bookingListService;
    @MockitoBean CheckInService checkInService;
    /** Kontostand für die Token-Prüfung (INT-14). */
    @MockitoBean AccountLookup accountLookup;
    @MockitoBean BookingAlternativesService alternativesService;

    private static MockHttpServletRequestBuilder alternatives(String query) {
        return get("/api/v1/bookings/alternatives" + query).with(jwt().jwt(token -> token.subject("2")));
    }

    private static MockHttpServletRequestBuilder book() {
        return post("/api/v1/bookings").with(jwt().jwt(token -> token.subject("2")))
                .contentType(MediaType.APPLICATION_JSON).content(BODY);
    }

    @Test
    void answersWithTheThreeGroupsAndPassesTheLocation() throws Exception {
        when(alternativesService.find(2L, 20L, START, END, SimulatedLocation.inBuilding(1))).thenReturn(SUGGESTIONS);

        mvc.perform(alternatives("?roomId=20&start=2026-11-09T09:00:00Z&end=2026-11-09T10:00:00Z")
                        .header("X-Simulated-Location", "building:1"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.sameRoom[0].start").value("2026-11-09T10:00:00Z"))
                .andExpect(jsonPath("$.sameRoom[0].end").value("2026-11-09T11:00:00Z"))
                .andExpect(jsonPath("$.otherRooms").isEmpty())
                .andExpect(jsonPath("$.largerRooms[0].roomId").value(22))
                .andExpect(jsonPath("$.largerRooms[0].roomName").value("I-0.15 Projektraum"))
                .andExpect(jsonPath("$.largerRooms[0].buildingName").value("MCI I"))
                .andExpect(jsonPath("$.largerRooms[0].seats").value(10))
                .andExpect(jsonPath("$.largerRooms[0].walkMinutes").value(3))
                .andExpect(jsonPath("$.largerRooms[0].start").value("2026-11-09T09:00:00Z"));
    }

    @Test
    void withoutHeaderTheDeviceIsNotInTheMciNetwork() throws Exception {
        when(alternativesService.find(any(), eq(20L), any(), any(), any())).thenReturn(BookingAlternatives.NONE);

        mvc.perform(alternatives("?roomId=20&start=2026-11-09T09:00:00Z&end=2026-11-09T10:00:00Z"))
                .andExpect(status().isOk());

        verify(alternativesService).find(2L, 20L, START, END, SimulatedLocation.REMOTE);
    }

    @Test
    void offsetsAreReadAsInstants() throws Exception {
        when(alternativesService.find(any(), eq(20L), any(), any(), any())).thenReturn(BookingAlternatives.NONE);

        // In einer Adresse muss „+“ kodiert sein (%2B), sonst wird es zum Leerzeichen; hier direkt als Parameter
        mvc.perform(alternatives("").param("roomId", "20").param("start", "2026-11-09T10:00:00+01:00")
                        .param("end", "2026-11-09T11:00:00+01:00"))
                .andExpect(status().isOk());

        verify(alternativesService).find(2L, 20L, START, END, SimulatedLocation.REMOTE);
    }

    @Test
    void missingOrUnreadableParametersAreBadRequestsWithErrors() throws Exception {
        expectFieldError("", "roomId", "Raum fehlt.");
        expectFieldError("?roomId=abc&start=2026-11-09T09:00:00Z&end=2026-11-09T10:00:00Z", "roomId",
                "Raum muss eine ganze Zahl größer als 0 sein.");
        expectFieldError("?roomId=0&start=2026-11-09T09:00:00Z&end=2026-11-09T10:00:00Z", "roomId",
                "Raum muss eine ganze Zahl größer als 0 sein.");
        expectFieldError("?roomId=20&end=2026-11-09T10:00:00Z", "start", "Beginn fehlt.");
        expectFieldError("?roomId=20&start=morgen&end=2026-11-09T10:00:00Z", "start",
                "Beginn muss ein Zeitpunkt mit Zone sein, z. B. 2026-11-09T09:00:00Z.");
        expectFieldError("?roomId=20&start=2026-11-09T09:00:00Z", "end", "Ende fehlt.");
        expectFieldError("?roomId=20&start=2026-11-09T09:00:00Z&end=2026-11-09T10:00", "end",
                "Ende muss ein Zeitpunkt mit Zone sein, z. B. 2026-11-09T09:00:00Z.");
        verifyNoInteractions(alternativesService);
    }

    @Test
    void invalidHeaderIsABadRequestAfterTheParameters() throws Exception {
        expectFieldError("?roomId=20&start=2026-11-09T09:00:00Z&end=2026-11-09T10:00:00Z", "X-Simulated-Location",
                SimulatedLocation.INVALID_MESSAGE, "im MCI I");
        // Parameter zuerst, wie beim Buchen der Body vor dem Header
        expectFieldError("?start=2026-11-09T09:00:00Z&end=2026-11-09T10:00:00Z", "roomId", "Raum fehlt.", "im MCI I");
        verifyNoInteractions(alternativesService);
    }

    @Test
    void ruleViolationsOfTheServiceAreBadRequests() throws Exception {
        when(alternativesService.find(any(), eq(20L), any(), any(), any()))
                .thenThrow(new InvalidFieldException("end", "Ende muss nach dem Beginn liegen."));

        expectFieldError("?roomId=20&start=2026-11-09T09:00:00Z&end=2026-11-09T09:00:00Z", "end",
                "Ende muss nach dem Beginn liegen.");
    }

    @Test
    void withoutTokenUnauthorized() throws Exception {
        mvc.perform(get("/api/v1/bookings/alternatives?roomId=20&start=2026-11-09T09:00:00Z&end=2026-11-09T10:00:00Z"))
                .andExpect(status().isUnauthorized());
        verifyNoInteractions(alternativesService);
    }

    @Test
    void roomTakenConflictCarriesTheAlternatives() throws Exception {
        when(bookingService.create(any(), any(), any()))
                .thenThrow(new BookingConflictException(Code.ROOM_TAKEN, TAKEN));
        when(alternativesService.forConflict(eq(2L), any(CreateBookingRequest.class),
                eq(SimulatedLocation.inBuilding(1)))).thenReturn(SUGGESTIONS);

        mvc.perform(book().header("X-Simulated-Location", "building:1"))
                .andExpect(status().isConflict())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.code").value("ROOM_TAKEN"))
                .andExpect(jsonPath("$.title").value("Raum bereits gebucht"))
                .andExpect(jsonPath("$.detail").value(TAKEN))
                .andExpect(jsonPath("$.alternatives.sameRoom[0].start").value("2026-11-09T10:00:00Z"))
                .andExpect(jsonPath("$.alternatives.otherRooms").isEmpty())
                .andExpect(jsonPath("$.alternatives.largerRooms[0].roomId").value(22))
                .andExpect(jsonPath("$.alternatives.largerRooms[0].missingTags[0]").value("Whiteboard"));
    }

    @Test
    void limitConflictCarriesTheOtherTimes() throws Exception {
        when(bookingService.create(any(), any(), any())).thenThrow(new BookingConflictException(Code.LIMIT_REACHED,
                "In diesem Zeitraum sind höchstens 2 Buchungen gleichzeitig möglich."));
        when(alternativesService.forConflict(eq(2L), any(CreateBookingRequest.class), eq(SimulatedLocation.REMOTE)))
                .thenReturn(OTHER_TIMES);

        mvc.perform(book())
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("LIMIT_REACHED"))
                .andExpect(jsonPath("$.title").value("Buchungslimit erreicht"))
                .andExpect(jsonPath("$.alternatives.sameRoom[0].start").value("2026-11-09T11:00:00Z"))
                .andExpect(jsonPath("$.alternatives.otherRooms").isEmpty())
                .andExpect(jsonPath("$.alternatives.largerRooms").isEmpty());
    }

    @Test
    void statusConflictsCarryNoAlternatives() throws Exception {
        when(bookingService.create(any(), any(), any())).thenThrow(new BookingConflictException(Code.INVALID_STATUS,
                "Im aktuellen Status nicht möglich."));

        mvc.perform(book())
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("INVALID_STATUS"))
                .andExpect(jsonPath("$.alternatives").doesNotExist());
        verifyNoInteractions(alternativesService);
    }

    @Test
    void failingSearchStillAnswersTheConflict() throws Exception {
        when(bookingService.create(any(), any(), any()))
                .thenThrow(new BookingConflictException(Code.ROOM_TAKEN, TAKEN));
        when(alternativesService.forConflict(any(), any(), any()))
                .thenThrow(new IllegalStateException("Datenbank weg"));

        mvc.perform(book())
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("ROOM_TAKEN"))
                .andExpect(jsonPath("$.alternatives").doesNotExist());
    }

    private void expectFieldError(String query, String field, String message) throws Exception {
        expectFieldError(query, field, message, null);
    }

    private void expectFieldError(String query, String field, String message, String header) throws Exception {
        MockHttpServletRequestBuilder request = alternatives(query);
        if (header != null) {
            request.header("X-Simulated-Location", header);
        }
        mvc.perform(request)
                .andExpect(status().isBadRequest())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.title").value("Ungültige Eingabe"))
                .andExpect(jsonPath("$.errors['" + field + "']").value(message));
    }
}
