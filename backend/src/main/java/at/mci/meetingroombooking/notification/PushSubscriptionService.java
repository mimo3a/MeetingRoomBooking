package at.mci.meetingroombooking.notification;

import at.mci.meetingroombooking.config.InvalidFieldException;
import at.mci.meetingroombooking.identity.PushSubscription;
import at.mci.meetingroombooking.identity.PushSubscriptionRepository;
import at.mci.meetingroombooking.identity.User;
import at.mci.meetingroombooking.identity.UserRepository;
import java.util.Base64;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

/** Push-Subscriptions pro Person und Gerät ({@code push_subscription}, ein Eintrag pro Endpoint). */
@Service
public class PushSubscriptionService {

    /** Unkomprimierter P-256-Punkt: 0x04, x, y. */
    private static final int P256_POINT_LENGTH = 65;
    private static final int AUTH_LENGTH = 16;

    private final PushSubscriptionRepository subscriptions;
    private final UserRepository users;
    private final VapidProperties vapid;

    public PushSubscriptionService(PushSubscriptionRepository subscriptions, UserRepository users,
            VapidProperties vapid) {
        this.subscriptions = subscriptions;
        this.users = users;
        this.vapid = vapid;
    }

    public PushPublicKeyResponse publicKey() {
        return vapid.enabled()
                ? new PushPublicKeyResponse(true, vapid.publicKey().trim())
                : new PushPublicKeyResponse(false, null);
    }

    /**
     * Speichert die Subscription des Geräts. Gibt es den Endpoint schon (erneutes Anmelden, anderes Konto auf
     * demselben Gerät), gehört er danach dieser Person, mit den neuen Schlüsseln.
     */
    @Transactional
    public void subscribe(Long userId, PushSubscriptionRequest request) {
        User user = users.findById(userId)
                .filter(User::isActive)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Konto nicht gefunden."));
        if (!PushEndpoints.isAllowed(request.endpoint())) {
            throw new InvalidFieldException("endpoint", "ist kein bekannter Push-Dienst");
        }
        String p256dh = request.keys().p256dh().trim();
        String auth = request.keys().auth().trim();
        if (decodedLength(p256dh) != P256_POINT_LENGTH || Base64.getUrlDecoder().decode(p256dh)[0] != 0x04) {
            throw new InvalidFieldException("keys.p256dh", "ist kein öffentlicher P-256-Schlüssel (Base64url)");
        }
        if (decodedLength(auth) != AUTH_LENGTH) {
            throw new InvalidFieldException("keys.auth", "muss 16 Byte lang sein (Base64url)");
        }
        subscriptions.findByEndpoint(request.endpoint()).ifPresentOrElse(
                existing -> existing.renew(user, p256dh, auth),
                () -> subscriptions.save(new PushSubscription(user, request.endpoint(), p256dh, auth)));
    }

    /** Meldet das Gerät ab; nur eigene Subscriptions, unbekannte Endpoints werden ignoriert (idempotent). */
    public void unsubscribe(Long userId, String endpoint) {
        subscriptions.deleteByEndpointAndUserId(endpoint, userId);
    }

    /** Länge nach dem Dekodieren; -1, wenn kein Base64url (Padding erlaubt). */
    private static int decodedLength(String value) {
        try {
            return Base64.getUrlDecoder().decode(value).length;
        } catch (IllegalArgumentException e) {
            return -1;
        }
    }
}
