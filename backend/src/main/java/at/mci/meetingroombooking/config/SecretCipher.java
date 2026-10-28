package at.mci.meetingroombooking.config;

/**
 * Ver- und Entschlüsselung von Geheimnissen wie Boxcodes und Tür-PINs (AES-GCM mit Schlüssel aus
 * {@code APP_ENCRYPTION_KEY}, {@link AesGcmSecretCipher}).
 */
public interface SecretCipher {

    String encrypt(String plain);

    /** Wirft {@link IllegalStateException}, wenn der Wert nicht mit diesem Schlüssel verschlüsselt wurde. */
    String decrypt(String encrypted);

    /** {@code true}, wenn der gespeicherte Wert verschlüsselt ist (Werte von vor INT-35 stehen im Klartext). */
    boolean isEncrypted(String stored);
}
