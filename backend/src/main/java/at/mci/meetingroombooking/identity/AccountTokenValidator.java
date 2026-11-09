package at.mci.meetingroombooking.identity;

import at.mci.meetingroombooking.identity.AccountLookup.Account;
import java.util.Objects;
import java.util.Optional;
import org.springframework.security.oauth2.core.OAuth2Error;
import org.springframework.security.oauth2.core.OAuth2ErrorCodes;
import org.springframework.security.oauth2.core.OAuth2TokenValidator;
import org.springframework.security.oauth2.core.OAuth2TokenValidatorResult;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Component;

/**
 * Ein Login-Token gilt nur, solange das Konto dazu passt (INT-14): Es gibt das Konto noch, es ist aktiv, die Rolle
 * im Token ist seine Rolle, das Passwort ist dasselbe wie beim Anmelden ({@link PasswordStamp}) und seither hat
 * keine Änderung die Sitzungen beendet (Sitzungsstand, Claim {@link AuthService#SESSION_CLAIM}). Sonst antwortet die
 * API mit 401, die App meldet ab. Damit wirken Deaktivieren, Rollenwechsel und neues Passwort sofort statt erst nach
 * Ablauf des Tokens (12 h), und ein so beendetes Token wird auch nach dem Wiederaktivieren oder dem Zurücksetzen der
 * Rolle nicht wieder gültig. Eine geänderte Rolle gilt also ab der nächsten Anmeldung, und die kommt sofort: Alle
 * Prüfungen, die die Rolle aus dem Token lesen (Admin-Bereich, Raumsichtbarkeit für Studierende), bleiben so richtig,
 * ohne dass sie die Datenbank fragen.
 *
 * <p>Läuft im {@code JwtDecoder} nach den Standardprüfungen (Signatur, Ablauf), siehe {@code JwtConfig}.
 */
@Component
public class AccountTokenValidator implements OAuth2TokenValidator<Jwt> {

    /** Steht im Header {@code WWW-Authenticate}, deshalb nur ASCII. */
    static final OAuth2Error ACCOUNT_CHANGED = new OAuth2Error(OAuth2ErrorCodes.INVALID_TOKEN,
            "Konto deaktiviert oder Anmeldedaten geaendert", null);

    private final AccountLookup accounts;

    public AccountTokenValidator(AccountLookup accounts) {
        this.accounts = accounts;
    }

    @Override
    public OAuth2TokenValidatorResult validate(Jwt token) {
        Long userId = userId(token.getSubject());
        if (userId == null) {
            return OAuth2TokenValidatorResult.failure(ACCOUNT_CHANGED);
        }
        String role = token.getClaimAsString(AuthService.ROLE_CLAIM);
        String stamp = token.getClaimAsString(AuthService.PASSWORD_STAMP_CLAIM);
        Integer session = sessionVersion(token.getClaim(AuthService.SESSION_CLAIM));
        if (session == null) {
            return OAuth2TokenValidatorResult.failure(ACCOUNT_CHANGED);
        }
        // Passt der gemerkte Stand nicht, erst gegen die Datenbank prüfen: er kann von vor einer Änderung sein
        if (fits(accounts.cached(userId), role, stamp, session)
                || fits(accounts.fresh(userId), role, stamp, session)) {
            return OAuth2TokenValidatorResult.success();
        }
        return OAuth2TokenValidatorResult.failure(ACCOUNT_CHANGED);
    }

    private static boolean fits(Optional<Account> account, String role, String stamp, int session) {
        return account.filter(Account::active)
                .filter(a -> a.role().name().equals(role))
                .filter(a -> Objects.equals(a.passwordStamp(), stamp))
                .filter(a -> a.sessionVersion() == session)
                .isPresent();
    }

    /** Ganzzahl aus dem Claim (Nimbus liest JSON-Zahlen als {@code Long}); sonst {@code null}. */
    private static Integer sessionVersion(Object claim) {
        if (claim instanceof Long || claim instanceof Integer) {
            long value = ((Number) claim).longValue();
            return value >= 0 && value <= Integer.MAX_VALUE ? (int) value : null;
        }
        return null;
    }

    private static Long userId(String subject) {
        try {
            return subject == null ? null : Long.valueOf(subject);
        } catch (NumberFormatException e) {
            return null;
        }
    }
}
