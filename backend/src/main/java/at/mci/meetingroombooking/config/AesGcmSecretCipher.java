package at.mci.meetingroombooking.config;

import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.SecureRandom;
import java.util.Base64;
import javax.crypto.Cipher;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;

/**
 * AES-256-GCM. Gespeichert wird {@code v1:} + Base64(IV ‖ Chiffretext ‖ Tag) mit zufälligem 12-Byte-IV pro Wert;
 * derselbe Klartext ergibt also jedes Mal einen anderen Wert. Das Präfix trennt verschlüsselte Werte von
 * Klartext aus der Zeit vor INT-35 ({@link LegacySecretEncryption}) und lässt einen späteren Formatwechsel zu.
 */
public final class AesGcmSecretCipher implements SecretCipher {

    static final String PREFIX = "v1:";
    public static final int KEY_BYTES = 32;
    private static final int IV_BYTES = 12;
    private static final int TAG_BITS = 128;
    private static final String TRANSFORMATION = "AES/GCM/NoPadding";

    private final SecretKey key;
    private final SecureRandom random = new SecureRandom();

    public AesGcmSecretCipher(byte[] key) {
        if (key.length != KEY_BYTES) {
            throw new IllegalArgumentException("AES-Schlüssel muss " + KEY_BYTES + " Byte lang sein, nicht "
                    + key.length);
        }
        this.key = new SecretKeySpec(key.clone(), "AES");
    }

    @Override
    public String encrypt(String plain) {
        byte[] iv = new byte[IV_BYTES];
        random.nextBytes(iv);
        try {
            Cipher cipher = Cipher.getInstance(TRANSFORMATION);
            cipher.init(Cipher.ENCRYPT_MODE, key, new GCMParameterSpec(TAG_BITS, iv));
            byte[] sealed = cipher.doFinal(plain.getBytes(StandardCharsets.UTF_8));
            byte[] out = ByteBuffer.allocate(iv.length + sealed.length).put(iv).put(sealed).array();
            return PREFIX + Base64.getEncoder().encodeToString(out);
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException("Verschlüsseln fehlgeschlagen", e);
        }
    }

    @Override
    public String decrypt(String encrypted) {
        if (!isEncrypted(encrypted)) {
            throw new IllegalStateException("Wert ist nicht verschlüsselt (Präfix " + PREFIX + " fehlt)");
        }
        byte[] data;
        try {
            data = Base64.getDecoder().decode(encrypted.substring(PREFIX.length()));
        } catch (IllegalArgumentException e) {
            throw new IllegalStateException("Verschlüsselter Wert ist kein gültiges Base64", e);
        }
        if (data.length < IV_BYTES + TAG_BITS / 8) {
            throw new IllegalStateException("Verschlüsselter Wert ist zu kurz");
        }
        try {
            Cipher cipher = Cipher.getInstance(TRANSFORMATION);
            cipher.init(Cipher.DECRYPT_MODE, key, new GCMParameterSpec(TAG_BITS, data, 0, IV_BYTES));
            byte[] plain = cipher.doFinal(data, IV_BYTES, data.length - IV_BYTES);
            return new String(plain, StandardCharsets.UTF_8);
        } catch (GeneralSecurityException e) {
            // Falscher Schlüssel oder veränderter Wert: das GCM-Tag passt nicht
            throw new IllegalStateException("Entschlüsseln fehlgeschlagen (anderer APP_ENCRYPTION_KEY oder "
                    + "veränderter Wert)", e);
        }
    }

    @Override
    public boolean isEncrypted(String stored) {
        return stored != null && stored.startsWith(PREFIX);
    }
}
