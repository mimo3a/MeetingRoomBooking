package at.mci.meetingroombooking.notification;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * VAPID-Schlüsselpaar für Web Push ({@code app.vapid}, Umgebung {@code VAPID_PUBLIC_KEY}, {@code VAPID_PRIVATE_KEY},
 * {@code VAPID_SUBJECT}). Schlüssel als Base64url wie von {@code npx web-push generate-vapid-keys}: öffentlicher
 * Schlüssel als unkomprimierter P-256-Punkt (65 Byte), privater als Skalar (32 Byte). Ohne Schlüssel ist Web Push
 * aus; In-App-Benachrichtigungen gibt es trotzdem.
 */
@ConfigurationProperties(prefix = "app.vapid")
public record VapidProperties(String publicKey, String privateKey, String subject) {

    public boolean enabled() {
        return publicKey != null && !publicKey.isBlank() && privateKey != null && !privateKey.isBlank();
    }
}
