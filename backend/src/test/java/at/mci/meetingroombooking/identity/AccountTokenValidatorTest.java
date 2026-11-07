package at.mci.meetingroombooking.identity;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import at.mci.meetingroombooking.identity.AccountLookup.Account;
import java.time.Instant;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.springframework.security.oauth2.core.OAuth2TokenValidatorResult;
import org.springframework.security.oauth2.jwt.Jwt;

/** Ein Token gilt nur, solange das Konto dazu passt (INT-14); ohne Datenbank. */
class AccountTokenValidatorTest {

    private static final String STAMP = "AbCdEfGhIjKlMnOp";

    private final AccountLookup accounts = mock(AccountLookup.class);
    private final AccountTokenValidator validator = new AccountTokenValidator(accounts);

    private static Jwt token(String subject, String role, String stamp) {
        return token(subject, role, stamp, 0L);
    }

    /** {@code session} wie aus Nimbus: JSON-Zahlen kommen als {@code Long}. */
    private static Jwt token(String subject, String role, String stamp, Object session) {
        Jwt.Builder builder = Jwt.withTokenValue("t").header("alg", "HS256").subject(subject)
                .issuedAt(Instant.parse("2026-11-09T08:00:00Z")).expiresAt(Instant.parse("2026-11-09T20:00:00Z"));
        if (role != null) {
            builder.claim(AuthService.ROLE_CLAIM, role);
        }
        if (stamp != null) {
            builder.claim(AuthService.PASSWORD_STAMP_CLAIM, stamp);
        }
        if (session != null) {
            builder.claim(AuthService.SESSION_CLAIM, session);
        }
        return builder.build();
    }

    private static boolean valid(OAuth2TokenValidatorResult result) {
        return !result.hasErrors();
    }

    @Test
    void activeAccountWithSameRoleAndPasswordIsValidWithoutAskingTheDatabase() {
        when(accounts.cached(2L)).thenReturn(Optional.of(new Account(Role.USER, true, STAMP, 0)));

        assertThat(valid(validator.validate(token("2", "USER", STAMP)))).isTrue();
        verify(accounts, never()).fresh(2L);
    }

    @Test
    void deactivatedAccountIsRejected() {
        Account inactive = new Account(Role.USER, false, STAMP, 0);
        when(accounts.cached(2L)).thenReturn(Optional.of(inactive));
        when(accounts.fresh(2L)).thenReturn(Optional.of(inactive));

        OAuth2TokenValidatorResult result = validator.validate(token("2", "USER", STAMP));

        assertThat(result.getErrors()).containsExactly(AccountTokenValidator.ACCOUNT_CHANGED);
    }

    @Test
    void changedRoleOrPasswordOrMissingAccountIsRejected() {
        when(accounts.cached(2L)).thenReturn(Optional.of(new Account(Role.STUDENT, true, STAMP, 0)));
        when(accounts.fresh(2L)).thenReturn(Optional.of(new Account(Role.STUDENT, true, STAMP, 0)));
        assertThat(valid(validator.validate(token("2", "USER", STAMP)))).isFalse();

        when(accounts.cached(3L)).thenReturn(Optional.of(new Account(Role.USER, true, "neuerAbdruck0000", 0)));
        when(accounts.fresh(3L)).thenReturn(Optional.of(new Account(Role.USER, true, "neuerAbdruck0000", 0)));
        assertThat(valid(validator.validate(token("3", "USER", STAMP)))).isFalse();

        when(accounts.cached(4L)).thenReturn(Optional.empty());
        when(accounts.fresh(4L)).thenReturn(Optional.empty());
        assertThat(valid(validator.validate(token("4", "USER", STAMP)))).isFalse();
    }

    /** Tokens von vor INT-14 haben keinen Abdruck: einmal neu anmelden. */
    @Test
    void tokenWithoutStampOrRoleOrNumericSubjectIsRejected() {
        when(accounts.cached(2L)).thenReturn(Optional.of(new Account(Role.USER, true, STAMP, 0)));
        when(accounts.fresh(2L)).thenReturn(Optional.of(new Account(Role.USER, true, STAMP, 0)));

        assertThat(valid(validator.validate(token("2", "USER", null)))).isFalse();
        assertThat(valid(validator.validate(token("2", null, STAMP)))).isFalse();
        assertThat(valid(validator.validate(token("lena", "USER", STAMP)))).isFalse();
    }

    /**
     * Deaktiviert und wieder aktiviert (oder die Rolle hin und zurück): Status und Rolle passen wieder, der
     * Sitzungsstand nicht. Das Token von vorher bleibt beendet, ein neues Login gilt.
     */
    @Test
    void tokenFromBeforeAnEndedSessionStaysInvalidWhenStatusAndRoleMatchAgain() {
        Account reactivated = new Account(Role.USER, true, STAMP, 2);
        when(accounts.cached(2L)).thenReturn(Optional.of(reactivated));
        when(accounts.fresh(2L)).thenReturn(Optional.of(reactivated));

        assertThat(valid(validator.validate(token("2", "USER", STAMP, 0L)))).isFalse();
        assertThat(valid(validator.validate(token("2", "USER", STAMP, 2L)))).isTrue();
    }

    /** Tokens ohne Sitzungsstand oder mit etwas anderem als einer Zahl darin gelten nicht. */
    @Test
    void tokenWithoutOrWithUnreadableSessionVersionIsRejected() {
        when(accounts.cached(2L)).thenReturn(Optional.of(new Account(Role.USER, true, STAMP, 0)));
        when(accounts.fresh(2L)).thenReturn(Optional.of(new Account(Role.USER, true, STAMP, 0)));

        assertThat(valid(validator.validate(token("2", "USER", STAMP, null)))).isFalse();
        assertThat(valid(validator.validate(token("2", "USER", STAMP, "0")))).isFalse();
        assertThat(valid(validator.validate(token("2", "USER", STAMP, -1L)))).isFalse();
        assertThat(valid(validator.validate(token("2", "USER", STAMP, 0)))).isTrue();
    }

    /** Der gemerkte Stand kann von vor einer Änderung sein: ein neues Token scheitert nicht daran. */
    @Test
    void staleRememberedStateIsCheckedAgainstTheDatabaseBeforeRejecting() {
        when(accounts.cached(2L)).thenReturn(Optional.of(new Account(Role.USER, true, "alterAbdruck0000", 0)));
        when(accounts.fresh(2L)).thenReturn(Optional.of(new Account(Role.USER, true, STAMP, 0)));

        assertThat(valid(validator.validate(token("2", "USER", STAMP)))).isTrue();
    }
}
