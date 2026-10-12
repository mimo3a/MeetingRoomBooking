package at.mci.meetingroombooking.config;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

/**
 * Platzhalter: gibt Werte unverändert zurück, speichert also <b>unverschlüsselt</b>.
 * TODO(INT-35): durch AES-Verschlüsselung mit {@code app.encryption-key} ersetzen.
 */
@Component
public class PlaceholderSecretCipher implements SecretCipher {

    private static final Logger log = LoggerFactory.getLogger(PlaceholderSecretCipher.class);

    PlaceholderSecretCipher() {
        log.warn("SecretCipher ist ein Platzhalter (INT-35): Boxcodes werden unverschlüsselt gespeichert");
    }

    @Override
    public String encrypt(String plain) {
        return plain;
    }

    @Override
    public String decrypt(String encrypted) {
        return encrypted;
    }
}
