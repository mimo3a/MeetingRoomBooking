package at.mci.meetingroombooking.identity;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import at.mci.meetingroombooking.config.InvalidFieldException;
import at.mci.meetingroombooking.config.JwtConfig;
import at.mci.meetingroombooking.config.SecurityConfig;
import at.mci.meetingroombooking.identity.AccountLookup.Account;
import at.mci.meetingroombooking.identity.UserConflictException.Code;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Optional;
import org.hamcrest.Matchers;
import org.junit.jupiter.api.BeforeEach;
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
import org.springframework.test.web.servlet.ResultActions;

/**
 * Nutzerverwaltung und Passwort ändern über HTTP (INT-14), mit der echten Sicherheitskonfiguration und der echten
 * Token-Prüfung ({@link AccountTokenValidator}); Dienste und Kontostand ersetzt, läuft deshalb ohne Docker.
 */
@WebMvcTest(controllers = {AdminUserController.class, AuthController.class})
@Import({SecurityConfig.class, JwtConfig.class, AccountTokenValidator.class})
@EnableConfigurationProperties(JwtProperties.class)
class UserWebLayerTest {

    private static final String STAMP = "AbCdEfGhIjKlMnOp";

    @Autowired MockMvc mvc;
    @Autowired JwtEncoder jwtEncoder;
    @MockitoBean UserAdminService userAdminService;
    @MockitoBean AuthService authService;
    @MockitoBean AccountLookup accounts;

    @BeforeEach
    void setUp() {
        when(accounts.cached(1L)).thenReturn(Optional.of(new Account(Role.ADMIN, true, STAMP, 0)));
        when(accounts.cached(2L)).thenReturn(Optional.of(new Account(Role.USER, true, STAMP, 0)));
    }

    /** Token wie aus {@code AuthService.issue}. */
    private String token(long userId, Role role) {
        Instant now = Instant.now().truncatedTo(ChronoUnit.SECONDS);
        return token(userId, role, now, now.plusSeconds(3600));
    }

    private String token(long userId, Role role, Instant issuedAt, Instant expiresAt) {
        JwtClaimsSet claims = JwtClaimsSet.builder().subject(String.valueOf(userId)).issuedAt(issuedAt)
                .expiresAt(expiresAt).claim(AuthService.ROLE_CLAIM, role.name())
                .claim(AuthService.PASSWORD_STAMP_CLAIM, STAMP).claim(AuthService.SESSION_CLAIM, 0).build();
        return jwtEncoder.encode(JwtEncoderParameters.from(JwsHeader.with(MacAlgorithm.HS256).build(), claims))
                .getTokenValue();
    }

    private String admin() {
        return "Bearer " + token(1L, Role.ADMIN);
    }

    private ResultActions putUser(String json) throws Exception {
        return mvc.perform(put("/api/v1/admin/users/2").header(HttpHeaders.AUTHORIZATION, admin())
                .contentType(MediaType.APPLICATION_JSON).content(json));
    }

    // ---------- Zugriff ----------

    @Test
    void onlyAdminsReachTheUserAdministration() throws Exception {
        mvc.perform(get("/api/v1/admin/users")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/v1/admin/users").header(HttpHeaders.AUTHORIZATION, "Bearer " + token(2L, Role.USER)))
                .andExpect(status().isForbidden());
    }

    /** Kriterium 4 und die Lücke beim noch gültigen Token: deaktiviert heißt sofort 401, auch für Admins. */
    @Test
    void tokenOfADeactivatedAccountIsRejectedEverywhere() throws Exception {
        Account inactive = new Account(Role.ADMIN, false, STAMP, 0);
        when(accounts.cached(1L)).thenReturn(Optional.of(inactive));
        when(accounts.fresh(1L)).thenReturn(Optional.of(inactive));

        mvc.perform(get("/api/v1/admin/users").header(HttpHeaders.AUTHORIZATION, admin()))
                .andExpect(status().isUnauthorized())
                .andExpect(header().string(HttpHeaders.WWW_AUTHENTICATE, Matchers.containsString("invalid_token")));
        mvc.perform(get("/api/v1/me").header(HttpHeaders.AUTHORIZATION, admin()))
                .andExpect(status().isUnauthorized());
        verify(userAdminService, never()).list(any(), any(), any(), anyInt(), anyInt());
    }

    /**
     * Die Kontoprüfung kommt zu den Standardprüfungen dazu, sie ersetzt sie nicht: Ein abgelaufenes Token eines
     * aktiven Kontos ist 401, auch wenn Rolle, Passwort und Sitzungsstand passen.
     */
    @Test
    void expiredTokenIsRejectedEvenIfTheAccountFits() throws Exception {
        Instant twoHoursAgo = Instant.now().truncatedTo(ChronoUnit.SECONDS).minusSeconds(7200);
        String expired = token(1L, Role.ADMIN, twoHoursAgo.minusSeconds(3600), twoHoursAgo);

        mvc.perform(get("/api/v1/admin/users").header(HttpHeaders.AUTHORIZATION, "Bearer " + expired))
                .andExpect(status().isUnauthorized());
        verify(userAdminService, never()).list(any(), any(), any(), anyInt(), anyInt());
    }

    /** Deaktiviert und wieder aktiviert: das Token von vorher trägt einen alten Sitzungsstand und bleibt beendet. */
    @Test
    void tokenFromBeforeADeactivationStaysInvalidAfterReactivation() throws Exception {
        Account reactivated = new Account(Role.ADMIN, true, STAMP, 2);
        when(accounts.cached(1L)).thenReturn(Optional.of(reactivated));
        when(accounts.fresh(1L)).thenReturn(Optional.of(reactivated));

        mvc.perform(get("/api/v1/admin/users").header(HttpHeaders.AUTHORIZATION, admin()))
                .andExpect(status().isUnauthorized());
        verify(userAdminService, never()).list(any(), any(), any(), anyInt(), anyInt());
    }

    /** Neue Rolle: das alte Token gilt nicht mehr, auch wenn es noch nicht abgelaufen ist. */
    @Test
    void tokenWithAnOutdatedRoleIsRejected() throws Exception {
        Account demoted = new Account(Role.USER, true, STAMP, 0);
        when(accounts.cached(1L)).thenReturn(Optional.of(demoted));
        when(accounts.fresh(1L)).thenReturn(Optional.of(demoted));

        mvc.perform(get("/api/v1/admin/users").header(HttpHeaders.AUTHORIZATION, admin()))
                .andExpect(status().isUnauthorized());
    }

    // ---------- Liste ----------

    @Test
    void listPassesFiltersAndPaging() throws Exception {
        when(userAdminService.list("lena", Role.USER, true, 1, 10)).thenReturn(new AdminUserPageResponse(
                List.of(new AdminUserResponse(2L, "Lena Lehrende", "lena@test.local", Role.USER, true)), 1, 10, 11,
                2));

        mvc.perform(get("/api/v1/admin/users?q=lena&role=USER&active=true&page=1&size=10")
                        .header(HttpHeaders.AUTHORIZATION, admin()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[0].email").value("lena@test.local"))
                .andExpect(jsonPath("$.content[0].active").value(true))
                .andExpect(jsonPath("$.content[0].passwordHash").doesNotExist())
                .andExpect(jsonPath("$.totalElements").value(11));
    }

    @Test
    void unknownRoleIsBadRequest() throws Exception {
        mvc.perform(get("/api/v1/admin/users?role=CHEF").header(HttpHeaders.AUTHORIZATION, admin()))
                .andExpect(status().isBadRequest());
    }

    // ---------- Anlegen und Ändern ----------

    @Test
    void createValidatesEveryFieldWithGermanMessages() throws Exception {
        mvc.perform(post("/api/v1/admin/users").header(HttpHeaders.AUTHORIZATION, admin())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\" \",\"email\":\"lena@mci\",\"password\":\"\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.errors.name").value("Name fehlt."))
                .andExpect(jsonPath("$.errors.email").value("Keine gültige E-Mail-Adresse."))
                .andExpect(jsonPath("$.errors.role").value("Rolle fehlt."))
                .andExpect(jsonPath("$.errors.password").value("Passwort fehlt."));
        verify(userAdminService, never()).create(any());
    }

    @Test
    void createAnswers201() throws Exception {
        when(userAdminService.create(any())).thenReturn(
                new AdminUserResponse(9L, "Mia Muster", "mia@mci.edu", Role.STUDENT, true));

        mvc.perform(post("/api/v1/admin/users").header(HttpHeaders.AUTHORIZATION, admin())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Mia Muster\",\"email\":\"mia@mci.edu\",\"role\":\"STUDENT\","
                                + "\"password\":\"lange-genug-1\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").value(9));
    }

    @Test
    void updateTakesTheActingAdminFromTheToken() throws Exception {
        when(userAdminService.update(eq(2L), any(), eq(1L))).thenReturn(
                new AdminUserResponse(2L, "Lena Lehrende", "lena@test.local", Role.USER, false));

        putUser("{\"name\":\"Lena Lehrende\",\"email\":\"lena@test.local\",\"role\":\"USER\",\"active\":false}")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.active").value(false));
        verify(userAdminService).update(eq(2L),
                eq(new UpdateUserRequest("Lena Lehrende", "lena@test.local", Role.USER, false, null)), eq(1L));
    }

    /** Ohne {@code active} bleibt der Status: das Formular der Verwaltung schickt ihn nicht mit. */
    @Test
    void updateWithoutStatusLeavesItAsItIs() throws Exception {
        when(userAdminService.update(eq(2L), any(), eq(1L))).thenReturn(
                new AdminUserResponse(2L, "Lena", "lena@test.local", Role.USER, false));

        putUser("{\"name\":\"Lena\",\"email\":\"lena@test.local\",\"role\":\"USER\"}")
                .andExpect(status().isOk());
        verify(userAdminService).update(eq(2L),
                eq(new UpdateUserRequest("Lena", "lena@test.local", Role.USER, null, null)), eq(1L));
    }

    // ---------- Nur den Status ändern ----------

    @Test
    void deactivateAndActivateChangeOnlyTheStatusAndNeedNoBody() throws Exception {
        when(userAdminService.changeStatus(2L, false, 1L)).thenReturn(
                new AdminUserResponse(2L, "Lena Lehrende", "lena@test.local", Role.ADMIN, false));
        when(userAdminService.changeStatus(2L, true, 1L)).thenReturn(
                new AdminUserResponse(2L, "Lena Lehrende", "lena@test.local", Role.ADMIN, true));

        mvc.perform(post("/api/v1/admin/users/2/deactivate").header(HttpHeaders.AUTHORIZATION, admin()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.active").value(false))
                .andExpect(jsonPath("$.role").value("ADMIN"));
        mvc.perform(post("/api/v1/admin/users/2/activate").header(HttpHeaders.AUTHORIZATION, admin()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.active").value(true));
        verify(userAdminService, never()).update(any(), any(), any());
    }

    @Test
    void statusChangeIsAdminOnlyAndGuardsComeWithCode() throws Exception {
        mvc.perform(post("/api/v1/admin/users/2/deactivate")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token(2L, Role.USER)))
                .andExpect(status().isForbidden());
        when(userAdminService.changeStatus(1L, false, 1L)).thenThrow(
                new UserConflictException(Code.OWN_ACCOUNT, "Dein eigenes Konto kannst du nicht deaktivieren."));

        mvc.perform(post("/api/v1/admin/users/1/deactivate").header(HttpHeaders.AUTHORIZATION, admin()))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("OWN_ACCOUNT"));
        verify(userAdminService, never()).changeStatus(2L, false, 2L);
    }

    @Test
    void conflictsComeAsProblemDetailsWithCode() throws Exception {
        when(userAdminService.update(eq(2L), any(), eq(1L))).thenThrow(
                new UserConflictException(Code.LAST_ADMIN, "Ben Admin ist der letzte aktive Admin."));

        putUser("{\"name\":\"Ben\",\"email\":\"ben@test.local\",\"role\":\"USER\",\"active\":true}")
                .andExpect(status().isConflict())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.code").value("LAST_ADMIN"))
                .andExpect(jsonPath("$.title").value("Letzter Admin"))
                .andExpect(jsonPath("$.detail").value("Ben Admin ist der letzte aktive Admin."));
    }

    /** Konten werden nie gelöscht. */
    @Test
    void thereIsNoDelete() throws Exception {
        mvc.perform(delete("/api/v1/admin/users/2").header(HttpHeaders.AUTHORIZATION, admin()))
                .andExpect(status().isMethodNotAllowed());
    }

    // ---------- Eigenes Passwort ----------

    @Test
    void changePasswordNeedsBothFields() throws Exception {
        mvc.perform(post("/api/v1/me/password").header(HttpHeaders.AUTHORIZATION, "Bearer " + token(2L, Role.USER))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"currentPassword\":\"\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.currentPassword").value("Gib dein aktuelles Passwort ein."))
                .andExpect(jsonPath("$.errors.newPassword").value("Gib ein neues Passwort ein."));
    }

    @Test
    void wrongCurrentPasswordIsAFieldError() throws Exception {
        when(authService.changePassword(eq(2L), any())).thenThrow(
                new InvalidFieldException("currentPassword", "Das aktuelle Passwort stimmt nicht."));

        mvc.perform(post("/api/v1/me/password").header(HttpHeaders.AUTHORIZATION, "Bearer " + token(2L, Role.USER))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"currentPassword\":\"falsch-123\",\"newPassword\":\"ganz-neu-geheim\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.currentPassword").value("Das aktuelle Passwort stimmt nicht."));
    }

    @Test
    void changePasswordAnswersWithANewToken() throws Exception {
        when(authService.changePassword(eq(2L), any())).thenReturn(new LoginResponse("neues.token", "Bearer",
                Instant.parse("2026-11-09T20:00:00Z"),
                new UserResponse(2L, "Lena Lehrende", "lena@test.local", Role.USER)));

        mvc.perform(post("/api/v1/me/password").header(HttpHeaders.AUTHORIZATION, "Bearer " + token(2L, Role.USER))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"currentPassword\":\"bisher-123\",\"newPassword\":\"ganz-neu-geheim\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.accessToken").value("neues.token"))
                .andExpect(jsonPath("$.user.role").value("USER"));
    }

    @Test
    void changePasswordNeedsLogin() throws Exception {
        mvc.perform(post("/api/v1/me/password").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"currentPassword\":\"a\",\"newPassword\":\"b\"}"))
                .andExpect(status().isUnauthorized());
    }
}
