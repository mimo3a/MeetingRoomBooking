package at.mci.meetingroombooking.devices;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import at.mci.meetingroombooking.booking.CheckinSource;
import at.mci.meetingroombooking.config.JwtConfig;
import at.mci.meetingroombooking.config.SecurityConfig;
import at.mci.meetingroombooking.devices.DoorEntryRejectedException.Code;
import at.mci.meetingroombooking.identity.AccountLookup;
import at.mci.meetingroombooking.identity.AccountLookup.Account;
import at.mci.meetingroombooking.identity.AccountTokenValidator;
import at.mci.meetingroombooking.identity.AuthService;
import at.mci.meetingroombooking.identity.JwtProperties;
import at.mci.meetingroombooking.identity.Role;
import java.time.Instant;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

/**
 * Türsystem-Simulator (INT-36) in der Web-Schicht mit der echten Sicherheitskonfiguration und echten Tokens: nur
 * Admins, Fehler als Problem Details mit {@code code}. Ohne Datenbank (der Dienst ist ersetzt), läuft deshalb auch
 * ohne Docker.
 */
@WebMvcTest(controllers = AdminDoorSimulatorController.class)
@Import({SecurityConfig.class, JwtConfig.class, AccountTokenValidator.class})
@EnableConfigurationProperties(JwtProperties.class)
class AdminDoorSimulatorControllerTest {

    private static final String URL = "/api/v1/admin/simulator/door-entry";

    @Autowired MockMvc mvc;
    @Autowired JwtEncoder jwtEncoder;
    @MockitoBean DoorSimulatorService simulator;
    /** Kontostand für die Token-Prüfung (INT-14), je Token mit dessen Rolle beantwortet. */
    @MockitoBean AccountLookup accounts;

    private static final String STAMP = "stamp";

    /** Token wie beim Login ({@code AuthService}), mit Rolle als Claim. */
    private String token(String role) {
        Instant now = Instant.now();
        JwtClaimsSet claims = JwtClaimsSet.builder().issuer("meetingroombooking").subject("1").issuedAt(now)
                .expiresAt(now.plusSeconds(600)).claim(AuthService.ROLE_CLAIM, role)
                .claim(AuthService.PASSWORD_STAMP_CLAIM, STAMP).claim(AuthService.SESSION_CLAIM, 0).build();
        // Ein Stub für alle Rollen machte aus den 403 für USER und STUDENT ein 401 (Rolle passt nicht)
        when(accounts.cached(1L)).thenReturn(Optional.of(new Account(Role.valueOf(role), true, STAMP, 0)));
        return jwtEncoder.encode(JwtEncoderParameters.from(JwsHeader.with(MacAlgorithm.HS256).build(), claims))
                .getTokenValue();
    }

    private MockHttpServletRequestBuilder entry(String role, String body) {
        MockHttpServletRequestBuilder request = post(URL).contentType(MediaType.APPLICATION_JSON).content(body);
        return role == null ? request : request.header(HttpHeaders.AUTHORIZATION, "Bearer " + token(role));
    }

    @Test
    void adminChecksInAtTheDoor() throws Exception {
        Instant start = Instant.parse("2026-11-02T09:00:00Z");
        when(simulator.enter(3, "123456")).thenReturn(new DoorEntryResponse(DoorEntryResult.CHECKED_IN, 3,
                "I-0.12 Besprechung", 41, "Lena Lehrende", start, start.plusSeconds(3600),
                Instant.parse("2026-11-02T09:01:12Z"), CheckinSource.DOOR_SYSTEM));

        mvc.perform(entry("ADMIN", "{\"roomId\": 3, \"pin\": \"123456\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.result").value("CHECKED_IN"))
                .andExpect(jsonPath("$.roomName").value("I-0.12 Besprechung"))
                .andExpect(jsonPath("$.bookingId").value(41))
                .andExpect(jsonPath("$.userName").value("Lena Lehrende"))
                .andExpect(jsonPath("$.checkedInAt").value("2026-11-02T09:01:12Z"))
                .andExpect(jsonPath("$.checkinSource").value("DOOR_SYSTEM"))
                // Den PIN schreibt die Antwort nicht zurück
                .andExpect(jsonPath("$.pin").doesNotExist());
    }

    @Test
    void onlyAdminsMayUseTheSimulator() throws Exception {
        String body = "{\"roomId\": 3, \"pin\": \"123456\"}";
        mvc.perform(entry(null, body)).andExpect(status().isUnauthorized());
        mvc.perform(entry("USER", body)).andExpect(status().isForbidden());
        mvc.perform(entry("STUDENT", body)).andExpect(status().isForbidden());
        verify(simulator, never()).enter(anyLong(), anyString());
    }

    @Test
    void rejectionsAreProblemDetailsWithCode() throws Exception {
        record Case(Code code, int status, String title, String detail) {
        }
        for (Case rejected : new Case[] {
                new Case(Code.PIN_INVALID, 422, "PIN ungültig", "PIN ungültig: Er gehört zu keiner Buchung."),
                new Case(Code.CHECKIN_NOT_OPEN, 409, "Zu früh", "Zu früh: Der PIN gilt erst ab 11:00."),
                new Case(Code.CHECKIN_EXPIRED, 410, "Frist abgelaufen", "Frist abgelaufen: bis 09:50."),
                new Case(Code.NO_DOOR_SYSTEM, 409, "Kein Türsystem", "Raum X hat kein Türsystem."),
                new Case(Code.ROOM_NOT_FOUND, 404, "Raum nicht gefunden", "Raum 3 existiert nicht."),
                new Case(Code.SIMULATOR_DISABLED, 404, "Simulator ausgeschaltet",
                        "Der Türsystem-Simulator ist ausgeschaltet.")}) {
            doThrow(new DoorEntryRejectedException(rejected.code(), rejected.detail())).when(simulator)
                    .enter(3, "123456");

            mvc.perform(entry("ADMIN", "{\"roomId\": 3, \"pin\": \"123456\"}"))
                    .andExpect(status().is(rejected.status()))
                    .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                    .andExpect(jsonPath("$.code").value(rejected.code().name()))
                    .andExpect(jsonPath("$.title").value(rejected.title()))
                    .andExpect(jsonPath("$.detail").value(rejected.detail()));
        }
    }

    @Test
    void requestNeverWritesThePinIntoTheLog() {
        // Spring schreibt den gelesenen Body mit DEBUG über toString ins Log
        assertThat(new DoorEntryRequest(3L, "482913").toString())
                .isEqualTo("DoorEntryRequest[roomId=3, pin=***]")
                .doesNotContain("482913");
    }

    @Test
    void missingOrNonNumericInputIsBadRequestWithFieldErrors() throws Exception {
        mvc.perform(entry("ADMIN", "{\"pin\": \"12ab56\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.errors.roomId").value("Raum fehlt."))
                .andExpect(jsonPath("$.errors.pin").value("Der PIN besteht nur aus Ziffern."));
        mvc.perform(entry("ADMIN", "{\"roomId\": 3}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.pin").value("PIN fehlt."));
        mvc.perform(entry("ADMIN", "{\"roomId\": 3, \"pin\": \"\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.pin").value("Der PIN besteht nur aus Ziffern."));
        verify(simulator, never()).enter(anyLong(), anyString());
    }
}
