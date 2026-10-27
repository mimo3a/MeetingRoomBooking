package at.mci.meetingroombooking.notification;

import java.io.IOException;
import java.time.Duration;

/**
 * Schickt eine verschlüsselte Web-Push-Nachricht an den Push-Dienst eines Geräts (RFC 8030/8291/8292). Echte
 * Umsetzung: {@link WebPushClient}; in Tests ein Mock.
 */
public interface PushClient {

    /** Ein Gerät, wie es der Browser bei {@code PushManager.subscribe} liefert (Schlüssel Base64url). */
    record Target(String endpoint, String p256dh, String auth) {
    }

    /**
     * @param payload Inhalt (JSON), wird für das Gerät verschlüsselt
     * @param ttl wie lange der Push-Dienst die Nachricht zustellen darf, wenn das Gerät offline ist
     * @param topic gleiche Topics ersetzen noch nicht zugestellte Nachrichten (höchstens 32 Zeichen Base64url)
     * @param urgent {@code Urgency: high}, z. B. für Erinnerungen
     * @return HTTP-Status des Push-Dienstes (201 zugestellt; 404/410 Subscription ungültig)
     * @throws IOException Netzwerkfehler oder Zeitüberschreitung; die Subscription bleibt
     * @throws IllegalArgumentException die Schlüssel der Subscription sind unbrauchbar
     */
    int send(Target target, String payload, Duration ttl, String topic, boolean urgent) throws IOException;
}
