package at.mci.meetingroombooking.identity;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import at.mci.meetingroombooking.config.InvalidFieldException;
import org.junit.jupiter.api.Test;

/** Regeln für neue Passwörter (INT-14); läuft ohne Datenbank. */
class PasswordPolicyTest {

    private static final String EMAIL = "lena.lehrende@mci.edu";

    @Test
    void tenCharactersAreEnoughNineAreNot() {
        assertThat(PasswordPolicy.problem("abcdefghij", EMAIL)).isEmpty();
        assertThat(PasswordPolicy.problem("abcdefghi", EMAIL)).contains("Mindestens 10 Zeichen.");
    }

    @Test
    void noRulesAboutDigitsOrSpecialCharacters() {
        assertThat(PasswordPolicy.problem("pferd batterie heftklammer", EMAIL)).isEmpty();
    }

    /** Ein Emoji ist ein Zeichen, auch wenn Java es als zwei char speichert. */
    @Test
    void lengthCountsCharactersNotCharUnits() {
        assertThat(PasswordPolicy.problem("😀".repeat(9), EMAIL)).contains("Mindestens 10 Zeichen.");
        assertThat(PasswordPolicy.problem("😀".repeat(10), EMAIL)).isEmpty();
    }

    /** BCrypt liest nur 72 Byte; Umlaute brauchen in UTF-8 zwei. */
    @Test
    void atMostSeventyTwoBytes() {
        assertThat(PasswordPolicy.problem("a".repeat(72), EMAIL)).isEmpty();
        assertThat(PasswordPolicy.problem("a".repeat(73), EMAIL)).get().asString().startsWith("Zu lang");
        assertThat(PasswordPolicy.problem("ä".repeat(36), EMAIL)).isEmpty();
        assertThat(PasswordPolicy.problem("ä".repeat(37), EMAIL)).get().asString().startsWith("Zu lang");
    }

    @Test
    void notTheEmailAddressOrItsLocalPartIgnoringCase() {
        String message = "Darf nicht die E-Mail-Adresse sein, auch nicht der Teil vor dem @.";
        assertThat(PasswordPolicy.problem("Lena.Lehrende@MCI.edu", EMAIL)).contains(message);
        assertThat(PasswordPolicy.problem(" lena.lehrende ", EMAIL)).contains(message);
        assertThat(PasswordPolicy.problem("lena.lehrende!", EMAIL)).isEmpty();
    }

    @Test
    void blankIsMissing() {
        assertThat(PasswordPolicy.problem("          ", EMAIL)).contains("Gib ein Passwort ein.");
        assertThat(PasswordPolicy.problem(null, EMAIL)).contains("Gib ein Passwort ein.");
    }

    @Test
    void checkThrowsAtTheGivenField() {
        assertThatThrownBy(() -> PasswordPolicy.check("newPassword", "kurz", EMAIL))
                .isInstanceOfSatisfying(InvalidFieldException.class, e -> {
                    assertThat(e.getField()).isEqualTo("newPassword");
                    assertThat(e.getMessage()).isEqualTo("Mindestens 10 Zeichen.");
                });
    }

    @Test
    void stampChangesWithTheHashAndHidesIt() {
        String first = PasswordStamp.of("$2a$10$abcdefghijklmnopqrstuv");
        String second = PasswordStamp.of("$2a$10$abcdefghijklmnopqrstuw");

        assertThat(first).hasSize(16).isNotEqualTo(second).doesNotContain("$2a$");
        assertThat(PasswordStamp.of("$2a$10$abcdefghijklmnopqrstuv")).isEqualTo(first);
        assertThat(PasswordStamp.of(null)).isEqualTo(PasswordStamp.WITHOUT_PASSWORD);
    }

    @Test
    void requestsDoNotPrintPasswords() {
        assertThat(new ChangePasswordRequest("alt-geheim-1", "neu-geheim-2").toString())
                .doesNotContain("alt-geheim-1").doesNotContain("neu-geheim-2");
        assertThat(new CreateUserRequest("Mia", "mia@mci.edu", Role.USER, "start-geheim-3").toString())
                .doesNotContain("start-geheim-3").contains("mia@mci.edu");
        assertThat(new UpdateUserRequest("Mia", "mia@mci.edu", Role.USER, true, "reset-geheim-4").toString())
                .doesNotContain("reset-geheim-4");
        assertThat(new LoginRequest("mia@mci.edu", "login-geheim-5").toString())
                .doesNotContain("login-geheim-5").contains("mia@mci.edu");
    }
}
