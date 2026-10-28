package at.mci.meetingroombooking.config;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.security.SecureRandom;
import java.util.Base64;
import org.junit.jupiter.api.Test;

/** INT-35: Ver- und Entschlüsselung (AES-256-GCM) und Schlüssel aus APP_ENCRYPTION_KEY. */
class AesGcmSecretCipherTest {

    private static byte[] randomKey() {
        byte[] key = new byte[AesGcmSecretCipher.KEY_BYTES];
        new SecureRandom().nextBytes(key);
        return key;
    }

    private final AesGcmSecretCipher cipher = new AesGcmSecretCipher(randomKey());

    @Test
    void encryptedValueDecryptsToThePlainValueAndDoesNotContainIt() {
        String encrypted = cipher.encrypt("4711");

        assertThat(encrypted).startsWith("v1:").doesNotContain("4711");
        assertThat(cipher.isEncrypted(encrypted)).isTrue();
        assertThat(cipher.decrypt(encrypted)).isEqualTo("4711");
        // passt in die Spalten (VARCHAR 255)
        assertThat(cipher.encrypt("123456")).hasSizeLessThan(255);
    }

    @Test
    void sameValueGivesDifferentCiphertextEachTime() {
        assertThat(cipher.encrypt("4711")).isNotEqualTo(cipher.encrypt("4711"));
    }

    @Test
    void otherKeyCannotDecrypt() {
        String encrypted = cipher.encrypt("4711");

        assertThatThrownBy(() -> new AesGcmSecretCipher(randomKey()).decrypt(encrypted))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("APP_ENCRYPTION_KEY");
    }

    @Test
    void changedValueIsRejected() {
        String encrypted = cipher.encrypt("4711");
        byte[] data = Base64.getDecoder().decode(encrypted.substring(3));
        data[data.length - 1] ^= 1;
        String tampered = "v1:" + Base64.getEncoder().encodeToString(data);

        assertThatThrownBy(() -> cipher.decrypt(tampered)).isInstanceOf(IllegalStateException.class);
        assertThatThrownBy(() -> cipher.decrypt("v1:AAAA")).isInstanceOf(IllegalStateException.class);
        assertThatThrownBy(() -> cipher.decrypt("v1:kein base64!")).isInstanceOf(IllegalStateException.class);
    }

    @Test
    void plaintextFromBeforeInt35IsRecognisedAndNotDecrypted() {
        assertThat(cipher.isEncrypted("4711")).isFalse();
        assertThat(cipher.isEncrypted(null)).isFalse();
        assertThatThrownBy(() -> cipher.decrypt("4711")).isInstanceOf(IllegalStateException.class);
    }

    @Test
    void keyMustHave32Bytes() {
        assertThatThrownBy(() -> new AesGcmSecretCipher(new byte[16])).isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void keyComesFromBase64AndIsValidated() {
        byte[] key = randomKey();
        assertThat(EncryptionConfig.resolveKey(Base64.getEncoder().encodeToString(key), false)).isEqualTo(key);
        assertThat(EncryptionConfig.resolveKey(" " + Base64.getEncoder().encodeToString(key) + "\n", false))
                .isEqualTo(key);

        assertThatThrownBy(() -> EncryptionConfig.resolveKey("kein base64!", false))
                .isInstanceOf(IllegalStateException.class);
        assertThatThrownBy(() -> EncryptionConfig.resolveKey(Base64.getEncoder().encodeToString(new byte[16]), true))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("32 Byte");
    }

    @Test
    void missingKeyStopsStartOutsideDevelopmentAndUsesFixedDevKeyInside() {
        assertThatThrownBy(() -> EncryptionConfig.resolveKey("", false))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("APP_ENCRYPTION_KEY");
        assertThatThrownBy(() -> EncryptionConfig.resolveKey(null, false)).isInstanceOf(IllegalStateException.class);

        byte[] devKey = EncryptionConfig.resolveKey("", true);
        assertThat(devKey).hasSize(AesGcmSecretCipher.KEY_BYTES);
        // derselbe Schlüssel bei jedem Start, sonst wären gespeicherte Codes nach einem Neustart unlesbar
        assertThat(EncryptionConfig.resolveKey(null, true)).isEqualTo(devKey);
    }
}
