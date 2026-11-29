package at.mci.meetingroombooking.notification;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.Security;
import java.time.Duration;
import java.util.Set;
import nl.martijndwars.webpush.AbstractPushService;
import nl.martijndwars.webpush.Encoding;
import nl.martijndwars.webpush.Notification;
import nl.martijndwars.webpush.Urgency;
import nl.martijndwars.webpush.Utils;
import org.bouncycastle.jce.provider.BouncyCastleProvider;
import org.jose4j.lang.JoseException;

/**
 * Web Push mit der Bibliothek {@code nl.martijndwars:web-push}: Sie verschlüsselt den Inhalt (aes128gcm, RFC 8291)
 * und signiert mit dem VAPID-Schlüssel (RFC 8292). Gesendet wird mit {@link HttpClient} und Zeitlimits, weil
 * {@code PushService.send} der Bibliothek ohne Zeitlimit wartet und so den Push-Thread blockieren könnte.
 */
public class WebPushClient implements PushClient {

    static final Duration CONNECT_TIMEOUT = Duration.ofSeconds(5);
    static final Duration REQUEST_TIMEOUT = Duration.ofSeconds(10);
    /** Kopfzeilen, die {@link HttpClient} selbst setzt und nicht annimmt. */
    private static final Set<String> RESTRICTED_HEADERS = Set.of("connection", "content-length", "expect", "host",
            "upgrade");

    static {
        if (Security.getProvider(BouncyCastleProvider.PROVIDER_NAME) == null) {
            Security.addProvider(new BouncyCastleProvider());
        }
    }

    /** Zugang zu {@code prepareRequest}, der Verschlüsselung und Signatur ohne HTTP-Client der Bibliothek. */
    private static final class RequestFactory extends AbstractPushService<RequestFactory> {

        RequestFactory(String publicKey, String privateKey, String subject) throws GeneralSecurityException {
            super(publicKey, privateKey, subject);
        }

        nl.martijndwars.webpush.HttpRequest prepare(Notification notification)
                throws GeneralSecurityException, IOException, JoseException {
            return prepareRequest(notification, Encoding.AES128GCM);
        }
    }

    private final RequestFactory requests;
    private final HttpClient http;
    private final Duration requestTimeout;

    /**
     * @throws IllegalStateException Schlüssel unlesbar oder passen nicht zusammen; der Start bricht dann ab, statt
     *     später jede Nachricht scheitern zu lassen
     */
    public WebPushClient(VapidProperties vapid) {
        this(vapid, CONNECT_TIMEOUT, REQUEST_TIMEOUT);
    }

    WebPushClient(VapidProperties vapid, Duration connectTimeout, Duration requestTimeout) {
        try {
            this.requests = new RequestFactory(vapid.publicKey().trim(), vapid.privateKey().trim(), vapid.subject());
        } catch (GeneralSecurityException | RuntimeException e) {
            throw new IllegalStateException("VAPID-Schlüssel (VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY) sind ungültig", e);
        }
        if (!Utils.verifyKeyPair(requests.getPrivateKey(), requests.getPublicKey())) {
            throw new IllegalStateException(
                    "VAPID_PUBLIC_KEY passt nicht zu VAPID_PRIVATE_KEY; beide aus demselben Schlüsselpaar setzen");
        }
        // Keine Weiterleitungen (auch der Standard): Ein Push-Dienst könnte sonst auf eine interne Adresse umleiten
        this.http = HttpClient.newBuilder()
                .connectTimeout(connectTimeout)
                .followRedirects(HttpClient.Redirect.NEVER)
                .build();
        this.requestTimeout = requestTimeout;
    }

    @Override
    public int send(Target target, String payload, Duration ttl, String topic, boolean urgent) throws IOException {
        nl.martijndwars.webpush.HttpRequest prepared;
        try {
            Notification notification = Notification.builder()
                    .endpoint(target.endpoint())
                    .userPublicKey(target.p256dh())
                    .userAuth(target.auth())
                    .payload(payload.getBytes(StandardCharsets.UTF_8))
                    .ttl((int) Math.max(0, ttl.toSeconds()))
                    .urgency(urgent ? Urgency.HIGH : Urgency.NORMAL)
                    .topic(topic)
                    .build();
            prepared = requests.prepare(notification);
        } catch (GeneralSecurityException | JoseException | RuntimeException e) {
            throw new IllegalArgumentException("Schlüssel der Subscription unbrauchbar", e);
        }

        HttpRequest.Builder request = HttpRequest.newBuilder(URI.create(prepared.getUrl()))
                .timeout(requestTimeout)
                .POST(HttpRequest.BodyPublishers.ofByteArray(prepared.getBody()));
        prepared.getHeaders().forEach((name, value) -> {
            if (!RESTRICTED_HEADERS.contains(name.toLowerCase())) {
                request.header(name, value);
            }
        });
        try {
            return http.send(request.build(), HttpResponse.BodyHandlers.discarding()).statusCode();
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new IOException("Senden unterbrochen", e);
        }
    }
}
