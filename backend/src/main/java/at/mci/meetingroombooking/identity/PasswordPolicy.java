package at.mci.meetingroombooking.identity;

import at.mci.meetingroombooking.config.InvalidFieldException;
import java.nio.charset.StandardCharsets;
import java.util.Locale;
import java.util.Optional;

/**
 * Regeln für neue Passwörter (INT-14): beim Anlegen eines Kontos, beim Zurücksetzen durch einen Admin und beim
 * Ändern des eigenen Passworts. Länge statt Zusammensetzung, wie NIST SP 800-63B empfiehlt: mindestens
 * {@value #MIN_LENGTH} Zeichen, keine Pflicht zu Ziffern oder Sonderzeichen. Höchstens {@value #MAX_BYTES} Byte,
 * weil BCrypt nur so viele liest (Spring lehnt längere ab). Nicht die E-Mail-Adresse und nicht ihr Teil vor dem @.
 * Für bestehende Passwörter gilt die Regel nicht: Das Demo-Passwort aus dem Seed ist kürzer und bleibt gültig.
 */
public final class PasswordPolicy {

    public static final int MIN_LENGTH = 10;
    public static final int MAX_BYTES = 72;

    private PasswordPolicy() {
    }

    /** Was an einem neuen Passwort nicht passt, als Satz für das Feld; leer, wenn es passt. */
    public static Optional<String> problem(String password, String email) {
        if (password == null || password.isBlank()) {
            return Optional.of("Gib ein Passwort ein.");
        }
        if (password.codePointCount(0, password.length()) < MIN_LENGTH) {
            return Optional.of("Mindestens " + MIN_LENGTH + " Zeichen.");
        }
        if (password.getBytes(StandardCharsets.UTF_8).length > MAX_BYTES) {
            return Optional.of("Zu lang: höchstens " + MAX_BYTES
                    + " Zeichen, Umlaute und Sonderzeichen zählen mehrfach.");
        }
        if (email != null && isEmailOrLocalPart(password, email)) {
            return Optional.of("Darf nicht die E-Mail-Adresse sein, auch nicht der Teil vor dem @.");
        }
        return Optional.empty();
    }

    /** Wie {@link #problem}, als 400 am Feld {@code field}. */
    public static void check(String field, String password, String email) {
        problem(password, email).ifPresent(message -> {
            throw new InvalidFieldException(field, message);
        });
    }

    private static boolean isEmailOrLocalPart(String password, String email) {
        String candidate = password.trim().toLowerCase(Locale.ROOT);
        String address = email.trim().toLowerCase(Locale.ROOT);
        int at = address.indexOf('@');
        return candidate.equals(address) || at > 0 && candidate.equals(address.substring(0, at));
    }
}
