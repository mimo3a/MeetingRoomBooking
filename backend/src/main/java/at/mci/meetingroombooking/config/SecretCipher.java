package at.mci.meetingroombooking.config;

/**
 * Ver- und Entschlüsselung von Geheimnissen wie Boxcodes und Tür-PINs (laut CLAUDE.md AES mit Schlüssel aus
 * {@code APP_ENCRYPTION_KEY}). Bis INT-35 nur als {@link PlaceholderSecretCipher} umgesetzt.
 */
public interface SecretCipher {

    String encrypt(String plain);

    String decrypt(String encrypted);
}
