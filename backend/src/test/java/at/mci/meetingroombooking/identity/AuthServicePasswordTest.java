package at.mci.meetingroombooking.identity;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import at.mci.meetingroombooking.config.InvalidFieldException;
import com.nimbusds.jose.jwk.source.ImmutableSecret;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import javax.crypto.spec.SecretKeySpec;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.security.oauth2.jwt.NimbusJwtEncoder;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.web.server.ResponseStatusException;

/** Eigenes Passwort ändern und der Abdruck im Token (INT-14); echtes BCrypt, Datenbank ersetzt. */
class AuthServicePasswordTest {

    private static final String CURRENT = "bisher-geheim-1";
    private static final SecretKeySpec KEY = new SecretKeySpec(
            "ein-schluessel-nur-fuer-diesen-test-32".getBytes(StandardCharsets.UTF_8), "HmacSHA256");

    // Kosten 4 statt 10: derselbe Algorithmus, nur schneller
    private final BCryptPasswordEncoder encoder = new BCryptPasswordEncoder(4);
    private final UserRepository users = mock(UserRepository.class);
    private final List<Object> events = new ArrayList<>();
    private final ApplicationEventPublisher publisher = events::add;
    private final AuthService auth = new AuthService(users, encoder, new NimbusJwtEncoder(new ImmutableSecret<>(KEY)),
            new JwtProperties(null, 720), publisher);
    private final NimbusJwtDecoder decoder = NimbusJwtDecoder.withSecretKey(KEY).macAlgorithm(MacAlgorithm.HS256)
            .build();
    private User lena;

    @BeforeEach
    void setUp() {
        lena = new User("Lena Lehrende", "lena@test.local", encoder.encode(CURRENT), Role.USER);
        ReflectionTestUtils.setField(lena, "id", 3L);
        when(users.findByIdForUpdate(3L)).thenReturn(Optional.of(lena));
    }

    @Test
    void tokenCarriesRoleAndStampOfThePassword() {
        Jwt token = decoder.decode(auth.issue(lena).accessToken());

        assertThat(token.getSubject()).isEqualTo("3");
        assertThat(token.getClaimAsString(AuthService.ROLE_CLAIM)).isEqualTo("USER");
        assertThat(token.getClaimAsString(AuthService.PASSWORD_STAMP_CLAIM))
                .isEqualTo(PasswordStamp.of(lena.getPasswordHash()));
        assertThat(token.<Object>getClaim(AuthService.SESSION_CLAIM)).isEqualTo(0L);
    }

    @Test
    void changeReturnsATokenWithTheNewStampAndEndsOtherSessions() {
        String before = decoder.decode(auth.issue(lena).accessToken())
                .getClaimAsString(AuthService.PASSWORD_STAMP_CLAIM);

        LoginResponse response = auth.changePassword(3L, new ChangePasswordRequest(CURRENT, "ganz-neu-geheim-2"));

        assertThat(encoder.matches("ganz-neu-geheim-2", lena.getPasswordHash())).isTrue();
        String after = decoder.decode(response.accessToken()).getClaimAsString(AuthService.PASSWORD_STAMP_CLAIM);
        assertThat(after).isNotEqualTo(before).isEqualTo(PasswordStamp.of(lena.getPasswordHash()));
        assertThat(lena.getSessionVersion()).isEqualTo(1);
        assertThat(decoder.decode(response.accessToken()).<Object>getClaim(AuthService.SESSION_CLAIM)).isEqualTo(1L);
        assertThat(response.user().email()).isEqualTo("lena@test.local");
        assertThat(events).containsExactly(new AccountChanged(3L));
    }

    @Test
    void wrongCurrentPasswordIsAnErrorAtThatField() {
        assertThatThrownBy(() -> auth.changePassword(3L, new ChangePasswordRequest("falsch-1234", "ganz-neu-geheim-2")))
                .isInstanceOfSatisfying(InvalidFieldException.class, e -> {
                    assertThat(e.getField()).isEqualTo("currentPassword");
                    assertThat(e.getMessage()).isEqualTo("Das aktuelle Passwort stimmt nicht.");
                });
        assertThat(encoder.matches(CURRENT, lena.getPasswordHash())).isTrue();
        assertThat(events).isEmpty();
    }

    @Test
    void newPasswordMustFollowThePolicyAndDifferFromTheCurrent() {
        assertThatThrownBy(() -> auth.changePassword(3L, new ChangePasswordRequest(CURRENT, "kurz")))
                .isInstanceOfSatisfying(InvalidFieldException.class,
                        e -> assertThat(e.getField()).isEqualTo("newPassword"));
        assertThatThrownBy(() -> auth.changePassword(3L, new ChangePasswordRequest(CURRENT, "LENA@test.local")))
                .isInstanceOfSatisfying(InvalidFieldException.class,
                        e -> assertThat(e.getField()).isEqualTo("newPassword"));
        assertThatThrownBy(() -> auth.changePassword(3L, new ChangePasswordRequest(CURRENT, CURRENT)))
                .isInstanceOfSatisfying(InvalidFieldException.class, e -> {
                    assertThat(e.getField()).isEqualTo("newPassword");
                    assertThat(e.getMessage()).contains("unterscheiden");
                });
        assertThat(events).isEmpty();
    }

    @Test
    void deactivatedAccountCannotChangeItsPassword() {
        lena.setActive(false);

        assertThatThrownBy(() -> auth.changePassword(3L, new ChangePasswordRequest(CURRENT, "ganz-neu-geheim-2")))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        e -> assertThat(e.getStatusCode()).isEqualTo(HttpStatus.UNAUTHORIZED));
    }
}
