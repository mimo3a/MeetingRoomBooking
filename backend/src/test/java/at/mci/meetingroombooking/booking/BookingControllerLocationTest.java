package at.mci.meetingroombooking.booking;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import at.mci.meetingroombooking.config.JwtConfig;
import at.mci.meetingroombooking.config.SecurityConfig;
import at.mci.meetingroombooking.identity.AccountLookup;
import at.mci.meetingroombooking.identity.AccountTokenValidator;
import at.mci.meetingroombooking.identity.JwtProperties;
import java.time.Instant;
import org.junit.jupiter.api.BeforeEach;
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
 * {@code POST /api/v1/bookings} mit dem Header {@code X-Simulated-Location} (INT-29): Der Controller gibt den
 * Standort an den Dienst weiter, der Header geht dem veralteten Body-Feld vor, ein ungültiger Wert ist 400 als
 * Problem Details. Web-Schicht mit der echten Sicherheitskonfiguration, ohne Datenbank (läuft ohne Docker).
 */
@WebMvcTest(controllers = BookingController.class)
@Import({SecurityConfig.class, JwtConfig.class, AccountTokenValidator.class})
@EnableConfigurationProperties(JwtProperties.class)
class BookingControllerLocationTest {

    private static final String BODY = """
            {"roomId": 11, "start": "2026-11-02T10:00:00Z", "end": "2026-11-02T11:00:00Z"}""";
    private static final String BODY_WITH_FIELD = """
            {"roomId": 11, "start": "2026-11-02T10:00:00Z", "end": "2026-11-02T11:00:00Z", "networkBuildingId": 4}""";

    @Autowired MockMvc mvc;
    @MockitoBean BookingService bookingService;
    @MockitoBean BookingListService bookingListService;
    @MockitoBean CheckInService checkInService;
    @MockitoBean BookingAlternativesService alternativesService;
    /** Kontostand für die Token-Prüfung (INT-14); `jwt()` umgeht den Decoder, gebraucht wird nur die Bean. */
    @MockitoBean AccountLookup accountLookup;

    @BeforeEach
    void answer() {
        BookingResponse booked = new BookingResponse(7L, 11L, "I-1.04 Meeting", Instant.parse("2026-11-02T10:00:00Z"),
                Instant.parse("2026-11-02T11:00:00Z"), BookingStatus.RESERVED, Instant.parse("2026-11-02T10:05:00Z"),
                null, null);
        when(bookingService.create(any(), any(), any())).thenReturn(booked);
    }

    private static MockHttpServletRequestBuilder book(String body) {
        return post("/api/v1/bookings").with(jwt().jwt(token -> token.subject("2")))
                .contentType(MediaType.APPLICATION_JSON).content(body);
    }

    @Test
    void passesTheBuildingFromTheHeader() throws Exception {
        mvc.perform(book(BODY).header("X-Simulated-Location", "building:1")).andExpect(status().isCreated());

        verify(bookingService).create(eq(2L), any(CreateBookingRequest.class), eq(SimulatedLocation.inBuilding(1)));
    }

    @Test
    void withoutHeaderTheDeviceIsNotInTheMciNetwork() throws Exception {
        mvc.perform(book(BODY)).andExpect(status().isCreated());

        verify(bookingService).create(eq(2L), any(CreateBookingRequest.class), eq(SimulatedLocation.REMOTE));
    }

    @Test
    void headerTakesPrecedenceOverTheDeprecatedBodyField() throws Exception {
        mvc.perform(book(BODY_WITH_FIELD).header("X-Simulated-Location", "remote")).andExpect(status().isCreated());

        verify(bookingService).create(eq(2L), any(CreateBookingRequest.class), eq(SimulatedLocation.REMOTE));
    }

    @Test
    void bodyFieldStillCountsWithoutHeader() throws Exception {
        mvc.perform(book(BODY_WITH_FIELD)).andExpect(status().isCreated());

        verify(bookingService).create(eq(2L), any(CreateBookingRequest.class), eq(SimulatedLocation.inBuilding(4)));
    }

    @Test
    void invalidHeaderIsBadRequestAsProblemDetailsBeforeAnyRuleIsChecked() throws Exception {
        mvc.perform(book(BODY_WITH_FIELD).header("X-Simulated-Location", "im MCI I"))
                .andExpect(status().isBadRequest())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.title").value("Ungültige Eingabe"))
                .andExpect(jsonPath("$.errors['X-Simulated-Location']").value(SimulatedLocation.INVALID_MESSAGE));

        verifyNoInteractions(bookingService);
    }
}
