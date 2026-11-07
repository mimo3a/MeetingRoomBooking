package at.mci.meetingroombooking;

import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import at.mci.meetingroombooking.booking.DisplayController;
import at.mci.meetingroombooking.booking.DisplayRoomResponse;
import at.mci.meetingroombooking.booking.DisplayService;
import at.mci.meetingroombooking.config.JwtConfig;
import at.mci.meetingroombooking.config.SecurityConfig;
import at.mci.meetingroombooking.identity.AccountLookup;
import at.mci.meetingroombooking.identity.AccountTokenValidator;
import at.mci.meetingroombooking.identity.JwtProperties;
import at.mci.meetingroombooking.roomstate.RoomState;
import java.time.Instant;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.web.server.ResponseStatusException;

/**
 * Türanzeige (INT-43): Die echte Sicherheitskonfiguration lässt nur das Lesen der Türanzeige ohne Anmeldung zu.
 * Web-Schicht ohne Datenbank (der Dienst ist ersetzt), läuft deshalb auch ohne Docker.
 */
@WebMvcTest(controllers = DisplayController.class)
@Import({SecurityConfig.class, JwtConfig.class, AccountTokenValidator.class})
@EnableConfigurationProperties(JwtProperties.class)
class DisplaySecurityTest {

    @Autowired MockMvc mvc;
    @MockitoBean DisplayService displayService;
    /** Kontostand für die Token-Prüfung (INT-14); die Türanzeige braucht kein Token. */
    @MockitoBean AccountLookup accountLookup;

    private static DisplayRoomResponse freeRoom() {
        Instant now = Instant.parse("2026-10-19T08:42:00Z");
        return new DisplayRoomResponse(11L, "I-1.04 Meeting", "MCI I", "1. Obergeschoss", RoomState.FREE,
                null, null, null, null, null, null, Instant.parse("2026-10-20T05:00:00Z"), List.of(), now);
    }

    @Test
    void displayCanBeReadWithoutLogin() throws Exception {
        when(displayService.forRoom(11L)).thenReturn(freeRoom());

        mvc.perform(get("/api/v1/display/rooms/11"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.roomName").value("I-1.04 Meeting"))
                .andExpect(jsonPath("$.status").value("FREE"))
                .andExpect(jsonPath("$.nextOpening").value("2026-10-20T05:00:00Z"));
    }

    @Test
    void unknownRoomIsNotFoundAsProblemDetails() throws Exception {
        when(displayService.forRoom(99L))
                .thenThrow(new ResponseStatusException(HttpStatus.NOT_FOUND, "Raum 99 existiert nicht."));

        mvc.perform(get("/api/v1/display/rooms/99"))
                .andExpect(status().isNotFound())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.detail").value("Raum 99 existiert nicht."));
    }

    @Test
    void writingToTheDisplayAndAllOtherEndpointsStillNeedLogin() throws Exception {
        mvc.perform(post("/api/v1/display/rooms/11")).andExpect(status().isUnauthorized());
        mvc.perform(delete("/api/v1/display/rooms/11")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/v1/rooms/11")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/v1/rooms/11/timeline?date=2026-10-19")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/v1/display-admin")).andExpect(status().isUnauthorized());
    }

    /** Öffentlich ist nur die Anzeige eines Raums, nicht alles, was später unter /display dazukommt. */
    @Test
    void otherPathsUnderDisplayStillNeedLogin() throws Exception {
        mvc.perform(get("/api/v1/display/rooms")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/v1/display/rooms/11/bookings")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/v1/display/buildings/1")).andExpect(status().isUnauthorized());
    }

    /** Ein mitgeschicktes, ungültiges Token lehnt der Resource Server auch hier ab; das Frontend schickt keins. */
    @Test
    void invalidTokenIsRejectedEvenOnThePublicDisplay() throws Exception {
        mvc.perform(get("/api/v1/display/rooms/11").header(HttpHeaders.AUTHORIZATION, "Bearer kaputt"))
                .andExpect(status().isUnauthorized());
    }
}
