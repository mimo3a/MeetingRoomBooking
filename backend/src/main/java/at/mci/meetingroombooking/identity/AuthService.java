package at.mci.meetingroombooking.identity;

import java.time.Duration;
import java.time.Instant;
import java.util.Optional;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AuthService {

    /** Claim mit der Rolle; daraus werden die Authorities {@code ROLE_ADMIN} usw. */
    public static final String ROLE_CLAIM = "role";

    private final UserRepository users;
    private final PasswordEncoder passwordEncoder;
    private final JwtEncoder jwtEncoder;
    private final JwtProperties jwtProperties;
    /** Wird geprüft, wenn es die E-Mail nicht gibt, damit die Antwortzeit nichts verrät. */
    private final String dummyHash;

    public AuthService(UserRepository users, PasswordEncoder passwordEncoder, JwtEncoder jwtEncoder,
            JwtProperties jwtProperties) {
        this.users = users;
        this.passwordEncoder = passwordEncoder;
        this.jwtEncoder = jwtEncoder;
        this.jwtProperties = jwtProperties;
        this.dummyHash = passwordEncoder.encode("dummy-password-for-timing");
    }

    /**
     * Prüft E-Mail und Passwort und stellt ein Token aus.
     *
     * @throws BadCredentialsException bei unbekannter E-Mail, falschem Passwort oder deaktiviertem Konto
     *                                 (immer dieselbe Meldung, damit nicht erkennbar ist, ob die E-Mail existiert)
     */
    @Transactional(readOnly = true)
    public LoginResponse login(LoginRequest request) {
        Optional<User> found = users.findByEmailIgnoreCase(request.email().trim());
        String hash = found.map(User::getPasswordHash).orElse(dummyHash);
        boolean passwordOk = hash != null && passwordEncoder.matches(request.password(), hash);

        User user = found.filter(u -> passwordOk && u.isActive())
                .orElseThrow(() -> new BadCredentialsException("E-Mail oder Passwort ist falsch."));

        Instant now = Instant.now();
        Instant expiresAt = now.plus(Duration.ofMinutes(jwtProperties.expirationMinutes()));
        JwtClaimsSet claims = JwtClaimsSet.builder()
                .issuer("meetingroombooking")
                .subject(user.getId().toString())
                .issuedAt(now)
                .expiresAt(expiresAt)
                .claim(ROLE_CLAIM, user.getRole().name())
                .build();
        String token = jwtEncoder.encode(JwtEncoderParameters.from(
                JwsHeader.with(MacAlgorithm.HS256).build(), claims)).getTokenValue();

        return new LoginResponse(token, "Bearer", expiresAt, UserResponse.of(user));
    }

    /** Aktueller Nutzer zum Token; leer, wenn er inzwischen gelöscht oder deaktiviert wurde. */
    @Transactional(readOnly = true)
    public Optional<UserResponse> currentUser(Long userId) {
        return users.findById(userId).filter(User::isActive).map(UserResponse::of);
    }
}
