package at.mci.meetingroombooking.notification;

import at.mci.meetingroombooking.identity.PushSubscription;
import at.mci.meetingroombooking.identity.PushSubscriptionRepository;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.IOException;
import java.time.Clock;
import java.time.Duration;
import java.util.LinkedHashMap;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Web Push an alle Geräte einer Person und die In-App-Liste. Nachrichten zu Buchungen entstehen in
 * {@link BookingNotifier}; dort landet derselbe Inhalt auch in der In-App-Liste.
 *
 * <p>Logs enthalten keine Personendaten und keine Endpoints (die URL eines Geräts ist zugleich seine Berechtigung),
 * nur IDs.
 */
@Service
public class NotificationService {

    private static final Logger log = LoggerFactory.getLogger(NotificationService.class);

    /** Höchstens so viele Einträge liefert {@code GET /api/v1/notifications}. */
    public static final int LIST_LIMIT = 50;
    /** Zustellfrist beim Push-Dienst, wenn nichts anderes angegeben ist (Gerät offline). */
    static final Duration DEFAULT_TTL = Duration.ofHours(1);

    /**
     * Inhalt einer Push-Nachricht. {@code tag} dient als Topic beim Push-Dienst und als {@code tag} der Anzeige im
     * Service Worker: Nachrichten zur selben Buchung ersetzen einander.
     */
    public record PushMessage(String title, String body, String url, String tag, Duration ttl, boolean urgent,
            Long notificationId) {
    }

    private final PushSubscriptionRepository subscriptions;
    private final NotificationRepository notifications;
    private final PushClient client;
    private final VapidProperties vapid;
    private final ObjectMapper json;
    private final Clock clock;

    public NotificationService(PushSubscriptionRepository subscriptions, NotificationRepository notifications,
            PushClient client, VapidProperties vapid, ObjectMapper json, Clock clock) {
        this.subscriptions = subscriptions;
        this.notifications = notifications;
        this.client = client;
        this.vapid = vapid;
        this.json = json;
        this.clock = clock;
    }

    /**
     * Schickt eine Push-Nachricht an alle Geräte der Person. Ungültige Subscriptions (404/410 vom Push-Dienst,
     * unbrauchbare Schlüssel, kein bekannter Push-Dienst, siehe {@link PushEndpoints}) werden gelöscht; andere Fehler nur geloggt, die Subscription bleibt. Ohne
     * VAPID-Schlüssel passiert nichts.
     *
     * @return Anzahl der Geräte, an die der Push-Dienst die Nachricht angenommen hat
     */
    public int send(Long userId, String title, String body, String url) {
        return send(userId, new PushMessage(title, body, url, null, DEFAULT_TTL, false, null));
    }

    /** Wie {@link #send(Long, String, String, String)}, mit Zustellfrist, Topic und Dringlichkeit. */
    public int send(Long userId, PushMessage message) {
        if (!vapid.enabled()) {
            return 0;
        }
        String payload = payload(message);
        int delivered = 0;
        for (PushSubscription subscription : subscriptions.findByUserId(userId)) {
            // Gespeichert vor der Prüfung beim Anmelden (INT-98): nie anschreiben, sondern löschen
            if (!PushEndpoints.isAllowed(subscription.getEndpoint())) {
                remove(subscription, "kein bekannter Push-Dienst");
                continue;
            }
            PushClient.Target target = new PushClient.Target(subscription.getEndpoint(), subscription.getP256dh(),
                    subscription.getAuth());
            try {
                int status = client.send(target, payload, message.ttl(), message.tag(), message.urgent());
                if (status >= 200 && status < 300) {
                    delivered++;
                } else if (status == 404 || status == 410) {
                    remove(subscription, "HTTP " + status);
                } else {
                    log.warn("Push an Subscription {} abgelehnt: HTTP {}", subscription.getId(), status);
                }
            } catch (IllegalArgumentException e) {
                remove(subscription, "Schlüssel unbrauchbar");
            } catch (IOException | RuntimeException e) {
                log.warn("Push an Subscription {} fehlgeschlagen: {}", subscription.getId(), e.toString());
            }
        }
        return delivered;
    }

    /** Die neuesten {@link #LIST_LIMIT} Einträge der Person und die Zahl der ungelesenen. */
    @Transactional(readOnly = true)
    public NotificationListResponse list(Long userId) {
        return new NotificationListResponse(notifications.countByUserIdAndReadAtIsNull(userId),
                notifications.findTop50ByUserIdOrderByCreatedAtDescIdDesc(userId).stream()
                        .map(NotificationResponse::of)
                        .toList());
    }

    /** Markiert alle Einträge der Person als gelesen. */
    @Transactional
    public void markAllRead(Long userId) {
        notifications.markAllRead(userId, clock.instant());
    }

    private void remove(PushSubscription subscription, String reason) {
        subscriptions.deleteById(subscription.getId());
        log.info("Push-Subscription {} gelöscht ({})", subscription.getId(), reason);
    }

    private String payload(PushMessage message) {
        Map<String, Object> content = new LinkedHashMap<>();
        content.put("title", message.title());
        content.put("body", message.body());
        if (message.url() != null) {
            content.put("url", message.url());
        }
        if (message.tag() != null) {
            content.put("tag", message.tag());
        }
        if (message.notificationId() != null) {
            content.put("notificationId", message.notificationId());
        }
        try {
            return json.writeValueAsString(content);
        } catch (JsonProcessingException e) {
            throw new IllegalStateException(e);
        }
    }
}
