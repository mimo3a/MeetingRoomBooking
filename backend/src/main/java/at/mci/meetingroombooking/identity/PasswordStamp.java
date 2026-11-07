package at.mci.meetingroombooking.identity;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.Base64;

/**
 * Fingerabdruck des Passwort-Hashes für das Login-Token (Claim {@link AuthService#PASSWORD_STAMP_CLAIM}, INT-14).
 * Ändert sich das Passwort, ändert sich der Abdruck, und ältere Tokens gelten nicht mehr
 * ({@link AccountTokenValidator}). So endet jede andere Sitzung, ohne neue Spalte in der Datenbank.
 *
 * <p>Der Abdruck sind 16 Zeichen (96 Bit) aus SHA-256 über den BCrypt-Hash. Er verrät nichts über das Passwort:
 * Wer ihn aus einem Token liest, kennt weder Hash noch Salt und kann damit nichts durchprobieren.
 */
final class PasswordStamp {

    /** Für Konten ohne Passwort (später MCI-SSO, {@code password_hash} leer). */
    static final String WITHOUT_PASSWORD = "-";
    private static final int LENGTH = 16;

    private PasswordStamp() {
    }

    static String of(String passwordHash) {
        if (passwordHash == null) {
            return WITHOUT_PASSWORD;
        }
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256").digest(passwordHash.getBytes(StandardCharsets.UTF_8));
            return Base64.getUrlEncoder().withoutPadding().encodeToString(digest).substring(0, LENGTH);
        } catch (NoSuchAlgorithmException e) {
            // Jede Java-Laufzeit muss SHA-256 haben (MessageDigest, „Standard Algorithm Names“)
            throw new IllegalStateException("SHA-256 fehlt", e);
        }
    }
}
