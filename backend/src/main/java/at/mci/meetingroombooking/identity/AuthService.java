package at.mci.meetingroombooking.identity;

import at.mci.meetingroombooking.config.InvalidFieldException;
import java.time.Duration;
import java.time.Instant;
import java.util.Optional;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class AuthService {

    /** Claim mit der Rolle; daraus werden die Authorities {@code ROLE_ADMIN} usw. */
    public static final String ROLE_CLAIM = "role";
    /**
     * Claim mit dem Fingerabdruck des Passworts ({@link PasswordStamp}, INT-14): Nach einem neuen Passwort passt er
     * nicht mehr, ältere Tokens gelten dann nicht mehr ({@link AccountTokenValidator}).
     */
    public static final String PASSWORD_STAMP_CLAIM = "pwv";
    /**
     * Claim mit dem Sitzungsstand des Kontos ({@link User#getSessionVersion()}, INT-14): Deaktivieren, Aktivieren, neue
     * Rolle und neues Passwort zählen ihn hoch, ältere Tokens gelten dann nicht mehr ({@link AccountTokenValidator}).
     */
    public static final String SESSION_CLAIM = "sv";

    private final UserRepository users;
    private final PasswordEncoder passwordEncoder;
    private final JwtEncoder jwtEncoder;
    private final JwtProperties jwtProperties;
    private final ApplicationEventPublisher events;
    /** Wird geprüft, wenn es die E-Mail nicht gibt, damit die Antwortzeit nichts verrät. */
    private final String dummyHash;

    public AuthService(UserRepository users, PasswordEncoder passwordEncoder, JwtEncoder jwtEncoder,
            JwtProperties jwtProperties, ApplicationEventPublisher events) {
        this.users = users;
        this.passwordEncoder = passwordEncoder;
        this.jwtEncoder = jwtEncoder;
        this.jwtProperties = jwtProperties;
        this.events = events;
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
        return issue(user);
    }

    /**
     * Ändert das eigene Passwort (INT-14). Das aktuelle muss stimmen, das neue die {@link PasswordPolicy} erfüllen
     * und sich vom aktuellen unterscheiden. Alle anderen Sitzungen der Person enden damit (ihr Token trägt den alten
     * Fingerabdruck); die aufrufende bekommt ein neues Token und bleibt angemeldet.
     *
     * @throws InvalidFieldException 400 an {@code currentPassword} oder {@code newPassword}
     */
    @Transactional
    public LoginResponse changePassword(Long userId, ChangePasswordRequest request) {
        User user = users.findByIdForUpdate(userId)
                .filter(User::isActive)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Konto nicht gefunden."));
        String hash = user.getPasswordHash();
        if (hash == null || !passwordEncoder.matches(request.currentPassword(), hash)) {
            throw new InvalidFieldException("currentPassword", "Das aktuelle Passwort stimmt nicht.");
        }
        PasswordPolicy.check("newPassword", request.newPassword(), user.getEmail());
        if (passwordEncoder.matches(request.newPassword(), hash)) {
            throw new InvalidFieldException("newPassword", "Das neue Passwort muss sich vom aktuellen unterscheiden.");
        }
        user.setPasswordHash(passwordEncoder.encode(request.newPassword()));
        user.endSessions();
        events.publishEvent(new AccountChanged(user.getId()));
        return issue(user);
    }

    /** Token für ein Konto mit Rolle, Fingerabdruck des Passworts und Sitzungsstand, so wie es jetzt ist. */
    LoginResponse issue(User user) {
        Instant now = Instant.now();
        Instant expiresAt = now.plus(Duration.ofMinutes(jwtProperties.expirationMinutes()));
        JwtClaimsSet claims = JwtClaimsSet.builder()
                .issuer("meetingroombooking")
                .subject(user.getId().toString())
                .issuedAt(now)
                .expiresAt(expiresAt)
                .claim(ROLE_CLAIM, user.getRole().name())
                .claim(PASSWORD_STAMP_CLAIM, PasswordStamp.of(user.getPasswordHash()))
                .claim(SESSION_CLAIM, user.getSessionVersion())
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
