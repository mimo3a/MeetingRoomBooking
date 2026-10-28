package at.mci.meetingroombooking.config;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.Base64;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.env.Environment;
import org.springframework.core.env.Profiles;

/**
 * Schlüssel für Boxcode und Tür-PIN aus {@code APP_ENCRYPTION_KEY} (Base64, 32 Byte). Fehlt er, startet das Backend
 * nur in den Profilen {@code dev}, {@code demo} und {@code test}, mit einem festen Entwicklungsschlüssel. Der ist
 * öffentlich bekannt (er steht hier im Code), aber gleich bei jedem Start, damit gespeicherte Codes lesbar bleiben.
 */
@Configuration
public class EncryptionConfig {

    private static final Logger log = LoggerFactory.getLogger(EncryptionConfig.class);
    private static final Profiles WITHOUT_KEY_ALLOWED = Profiles.of("dev | demo | test");

    @Bean
    SecretCipher secretCipher(@Value("${app.encryption-key:}") String encodedKey, Environment environment) {
        return new AesGcmSecretCipher(resolveKey(encodedKey, environment.acceptsProfiles(WITHOUT_KEY_ALLOWED)));
    }

    static byte[] resolveKey(String encodedKey, boolean devFallbackAllowed) {
        if (encodedKey == null || encodedKey.isBlank()) {
            if (!devFallbackAllowed) {
                throw new IllegalStateException("APP_ENCRYPTION_KEY ist nicht gesetzt (Base64, "
                        + AesGcmSecretCipher.KEY_BYTES + " Byte; erzeugen: openssl rand -base64 32)");
            }
            log.warn("APP_ENCRYPTION_KEY ist nicht gesetzt: öffentlich bekannter Entwicklungsschlüssel, "
                    + "Boxcodes und Tür-PINs sind damit nicht geschützt");
            return devKey();
        }
        byte[] key;
        try {
            key = Base64.getDecoder().decode(encodedKey.trim());
        } catch (IllegalArgumentException e) {
            throw new IllegalStateException("APP_ENCRYPTION_KEY ist kein gültiges Base64", e);
        }
        if (key.length != AesGcmSecretCipher.KEY_BYTES) {
            throw new IllegalStateException("APP_ENCRYPTION_KEY muss " + AesGcmSecretCipher.KEY_BYTES
                    + " Byte lang sein (Base64 von openssl rand -base64 32), nicht " + key.length);
        }
        return key;
    }

    private static byte[] devKey() {
        try {
            return MessageDigest.getInstance("SHA-256")
                    .digest("MeetingRoomBooking Entwicklungsschluessel, nicht geheim".getBytes(StandardCharsets.UTF_8));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}
