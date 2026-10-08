package at.mci.meetingroombooking;

import static org.assertj.core.api.Assertions.assertThat;

import at.mci.meetingroombooking.identity.LoginResponse;
import at.mci.meetingroombooking.identity.Role;
import at.mci.meetingroombooking.identity.User;
import at.mci.meetingroombooking.identity.UserRepository;
import at.mci.meetingroombooking.identity.UserResponse;
import java.time.Duration;
import java.time.Instant;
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
import org.springframework.security.crypto.password.PasswordEncoder;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@Import(TestcontainersConfiguration.class)
class AuthIntegrationTest {

    private static final String PASSWORD = "geheim123";

    @Autowired TestRestTemplate rest;
    @Autowired UserRepository users;
    @Autowired PasswordEncoder passwordEncoder;

    @BeforeEach
    void setUp() {
        String hash = passwordEncoder.encode(PASSWORD);
        users.save(new User("Ada Admin", "ada@test.local", hash, Role.ADMIN));
        users.save(new User("Uwe User", "uwe@test.local", hash, Role.USER));
        users.save(new User("Stella Student", "stella@test.local", hash, Role.STUDENT));
        User inactive = new User("Inge Inaktiv", "inge@test.local", hash, Role.USER);
        inactive.setActive(false);
        users.save(inactive);
    }

    @AfterEach
    void tearDown() {
        users.deleteAll();
    }

    private ResponseEntity<LoginResponse> login(String email, String password) {
        return rest.postForEntity("/api/v1/auth/login", Map.of("email", email, "password", password),
                LoginResponse.class);
    }

    private String tokenFor(String email) {
        return login(email, PASSWORD).getBody().accessToken();
    }

    private ResponseEntity<String> get(String path, String token) {
        HttpHeaders headers = new HttpHeaders();
        if (token != null) {
            headers.setBearerAuth(token);
        }
        return rest.exchange(path, HttpMethod.GET, new HttpEntity<>(headers), String.class);
    }

    @Test
    void loginWithCorrectPasswordReturnsTokenAndProfile() {
        ResponseEntity<LoginResponse> response = login("UWE@test.local", PASSWORD);

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.OK);
        LoginResponse body = response.getBody();
        assertThat(body.accessToken()).isNotBlank();
        assertThat(body.tokenType()).isEqualTo("Bearer");
        assertThat(body.expiresAt()).isBetween(Instant.now().plus(Duration.ofHours(11)),
                Instant.now().plus(Duration.ofHours(13)));
        assertThat(body.user().email()).isEqualTo("uwe@test.local");
        assertThat(body.user().role()).isEqualTo(Role.USER);
    }

    @Test
    void wrongPasswordAndUnknownEmailGiveTheSameAnswer() {
        ResponseEntity<String> wrongPassword = rest.postForEntity("/api/v1/auth/login",
                Map.of("email", "uwe@test.local", "password", "falsch"), String.class);
        ResponseEntity<String> unknownEmail = rest.postForEntity("/api/v1/auth/login",
                Map.of("email", "niemand@test.local", "password", "falsch"), String.class);

        assertThat(wrongPassword.getStatusCode()).isEqualTo(HttpStatus.UNAUTHORIZED);
        assertThat(unknownEmail.getStatusCode()).isEqualTo(HttpStatus.UNAUTHORIZED);
        assertThat(wrongPassword.getBody()).contains("E-Mail oder Passwort ist falsch.");
        assertThat(unknownEmail.getBody()).isEqualTo(wrongPassword.getBody().replace("uwe", "niemand"));
    }

    @Test
    void inactiveUserCannotLogIn() {
        assertThat(login("inge@test.local", PASSWORD).getStatusCode()).isEqualTo(HttpStatus.UNAUTHORIZED);
    }

    @Test
    void emptyLoginRequestIsRejected() {
        ResponseEntity<String> response = rest.postForEntity("/api/v1/auth/login",
                Map.of("email", "", "password", ""), String.class);

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
    }

    @Test
    void meWithoutTokenIs401() {
        assertThat(get("/api/v1/me", null).getStatusCode()).isEqualTo(HttpStatus.UNAUTHORIZED);
    }

    @Test
    void meWithInvalidTokenIs401() {
        String token = tokenFor("uwe@test.local");
        String tampered = token.substring(0, token.length() - 4) + "abcd";

        assertThat(get("/api/v1/me", tampered).getStatusCode()).isEqualTo(HttpStatus.UNAUTHORIZED);
    }

    @Test
    void meReturnsCurrentUser() {
        HttpHeaders headers = new HttpHeaders();
        headers.setBearerAuth(tokenFor("stella@test.local"));

        ResponseEntity<UserResponse> response = rest.exchange("/api/v1/me", HttpMethod.GET,
                new HttpEntity<>(headers), UserResponse.class);

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(response.getBody().role()).isEqualTo(Role.STUDENT);
        assertThat(response.getBody().email()).isEqualTo("stella@test.local");
    }

    @Test
    void adminAreaIsForbiddenForOtherRoles() {
        assertThat(get("/api/v1/admin/ping", tokenFor("stella@test.local")).getStatusCode())
                .isEqualTo(HttpStatus.FORBIDDEN);
        assertThat(get("/api/v1/admin/ping", tokenFor("uwe@test.local")).getStatusCode())
                .isEqualTo(HttpStatus.FORBIDDEN);
        // Admin kommt durch die Sicherheitsprüfung; den Endpunkt gibt es noch nicht
        assertThat(get("/api/v1/admin/ping", tokenFor("ada@test.local")).getStatusCode())
                .isEqualTo(HttpStatus.NOT_FOUND);
    }
}
