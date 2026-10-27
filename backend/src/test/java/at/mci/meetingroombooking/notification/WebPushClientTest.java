package at.mci.meetingroombooking.notification;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.math.BigInteger;
import java.net.InetSocketAddress;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.KeyFactory;
import java.security.KeyPair;
import java.security.KeyPairGenerator;
import java.security.Signature;
import java.security.interfaces.ECPublicKey;
import java.security.spec.ECGenParameterSpec;
import java.security.spec.ECPoint;
import java.security.spec.ECPublicKeySpec;
import java.time.Duration;
import java.util.Arrays;
import java.util.Base64;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicReference;
import javax.crypto.Cipher;
import javax.crypto.KeyAgreement;
import javax.crypto.Mac;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/**
 * {@link WebPushClient} gegen einen Push-Dienst auf localhost. Der Test entschlüsselt die Nachricht selbst nach
 * RFC 8291 (aes128gcm) mit dem Schlüssel des „Geräts“ und prüft die VAPID-Signatur (RFC 8292) mit dem öffentlichen
 * Schlüssel des Servers, ohne die Bibliothek dafür zu benutzen.
 */
public class WebPushClientTest {

    /** Nur für Tests erzeugtes Schlüsselpaar (Format wie {@code npx web-push generate-vapid-keys}). */
    public static final String VAPID_PUBLIC =
            "BC6xMDxIlOZu71GhD5AD4HBa0BjNJ0oJpCpnssNFlRrsALRDLDEVZLuakKPXam_cXhusl_RpOkLt4xgsAZgGR90";
    public static final String VAPID_PRIVATE = "vMkUNv1QbSy40X85SWX0lAvnATwxVNgWWxHEb_ONW6U";
    private static final Base64.Encoder B64 = Base64.getUrlEncoder().withoutPadding();
    private static final Base64.Decoder B64D = Base64.getUrlDecoder();

    private HttpServer server;
    private final AtomicInteger status = new AtomicInteger(201);
    private final AtomicInteger delayMillis = new AtomicInteger(0);
    private final AtomicReference<byte[]> body = new AtomicReference<>();
    private final Map<String, String> headers = new ConcurrentHashMap<>();
    private String endpoint;
    private KeyPair device;
    private byte[] authSecret;

    @BeforeEach
    void setUp() throws Exception {
        server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/push/", exchange -> {
            exchange.getRequestHeaders().forEach((name, values) -> headers.put(name.toLowerCase(), values.get(0)));
            body.set(exchange.getRequestBody().readAllBytes());
            try {
                Thread.sleep(delayMillis.get());
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
            }
            exchange.sendResponseHeaders(status.get(), -1);
            exchange.close();
        });
        server.start();
        endpoint = "http://127.0.0.1:" + server.getAddress().getPort() + "/push/device-1";

        KeyPairGenerator generator = KeyPairGenerator.getInstance("EC");
        generator.initialize(new ECGenParameterSpec("secp256r1"));
        device = generator.generateKeyPair();
        authSecret = new byte[16];
        new java.security.SecureRandom().nextBytes(authSecret);
    }

    @AfterEach
    void tearDown() {
        server.stop(0);
    }

    private WebPushClient client(Duration requestTimeout) {
        return new WebPushClient(new VapidProperties(VAPID_PUBLIC, VAPID_PRIVATE, "mailto:test@example.org"),
                Duration.ofSeconds(2), requestTimeout);
    }

    private PushClient.Target target() {
        return new PushClient.Target(endpoint, B64.encodeToString(uncompressed((ECPublicKey) device.getPublic())),
                B64.encodeToString(authSecret));
    }

    @Test
    void sendsEncryptedPayloadWithVapidHeadersThatTheDeviceCanDecrypt() throws Exception {
        int result = client(Duration.ofSeconds(5)).send(target(), "{\"title\":\"Grüß dich\"}", Duration.ofMinutes(9),
                "booking-42", true);

        assertThat(result).isEqualTo(201);
        assertThat(headers).containsEntry("content-encoding", "aes128gcm")
                .containsEntry("ttl", "540")
                .containsEntry("urgency", "high")
                .containsEntry("topic", "booking-42");
        assertThat(decrypt(body.get())).isEqualTo("{\"title\":\"Grüß dich\"}");

        // Authorization: vapid t=<JWT>, k=<öffentlicher VAPID-Schlüssel>
        String authorization = headers.get("authorization");
        assertThat(authorization).startsWith("vapid t=").endsWith(", k=" + VAPID_PUBLIC);
        String jwt = authorization.substring("vapid t=".length(), authorization.indexOf(','));
        String[] parts = jwt.split("\\.");
        String claims = new String(B64D.decode(parts[1]), StandardCharsets.UTF_8);
        // Die Bibliothek lässt den Port in aud weg; echte Push-Dienste laufen auf https mit Standardport
        assertThat(claims).contains("\"aud\":\"http://127.0.0.1\"")
                .contains("\"sub\":\"mailto:test@example.org\"");
        Signature es256 = Signature.getInstance("SHA256withECDSAinP1363Format");
        es256.initVerify(publicKey(B64D.decode(VAPID_PUBLIC)));
        es256.update((parts[0] + "." + parts[1]).getBytes(StandardCharsets.US_ASCII));
        assertThat(es256.verify(B64D.decode(parts[2]))).as("VAPID-Signatur").isTrue();
    }

    @Test
    void returnsTheStatusOfThePushService() throws Exception {
        status.set(410);

        assertThat(client(Duration.ofSeconds(5)).send(target(), "{}", Duration.ofHours(1), null, false))
                .isEqualTo(410);
        assertThat(headers).containsEntry("urgency", "normal").doesNotContainKey("topic");
    }

    @Test
    void slowPushServiceTimesOutWithIoException() {
        delayMillis.set(2_000);

        assertThatThrownBy(() -> client(Duration.ofMillis(300)).send(target(), "{}", Duration.ofHours(1), null, false))
                .isInstanceOf(IOException.class);
    }

    @Test
    void unusableDeviceKeyIsAnIllegalArgument() {
        PushClient.Target broken = new PushClient.Target(endpoint, B64.encodeToString(new byte[65]),
                B64.encodeToString(authSecret));

        assertThatThrownBy(() -> client(Duration.ofSeconds(5)).send(broken, "{}", Duration.ofHours(1), null, false))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void invalidOrMismatchedVapidKeysStopTheStart() throws Exception {
        assertThatThrownBy(() -> new WebPushClient(new VapidProperties("kaputt", VAPID_PRIVATE, "mailto:a@b.c")))
                .isInstanceOf(IllegalStateException.class);

        KeyPairGenerator generator = KeyPairGenerator.getInstance("EC");
        generator.initialize(new ECGenParameterSpec("secp256r1"));
        String otherPublic = B64.encodeToString(uncompressed((ECPublicKey) generator.generateKeyPair().getPublic()));
        assertThatThrownBy(() -> new WebPushClient(new VapidProperties(otherPublic, VAPID_PRIVATE, "mailto:a@b.c")))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("passt nicht");
    }

    // ---------- RFC 8291 auf Seite des Geräts ----------

    private String decrypt(byte[] message) throws Exception {
        ByteBuffer buffer = ByteBuffer.wrap(message);
        byte[] salt = new byte[16];
        buffer.get(salt);
        buffer.getInt(); // Datensatzgröße
        byte[] serverPublic = new byte[buffer.get() & 0xff];
        buffer.get(serverPublic);
        byte[] ciphertext = new byte[buffer.remaining()];
        buffer.get(ciphertext);

        KeyAgreement ecdh = KeyAgreement.getInstance("ECDH");
        ecdh.init(device.getPrivate());
        ecdh.doPhase(publicKey(serverPublic), true);
        byte[] ecdhSecret = ecdh.generateSecret();

        byte[] devicePublic = uncompressed((ECPublicKey) device.getPublic());
        byte[] keyInfo = concat("WebPush: info\0".getBytes(StandardCharsets.US_ASCII), devicePublic, serverPublic);
        byte[] ikm = hkdf(authSecret, ecdhSecret, keyInfo, 32);
        byte[] cek = hkdf(salt, ikm, "Content-Encoding: aes128gcm\0".getBytes(StandardCharsets.US_ASCII), 16);
        byte[] nonce = hkdf(salt, ikm, "Content-Encoding: nonce\0".getBytes(StandardCharsets.US_ASCII), 12);

        Cipher aes = Cipher.getInstance("AES/GCM/NoPadding");
        aes.init(Cipher.DECRYPT_MODE, new SecretKeySpec(cek, "AES"), new GCMParameterSpec(128, nonce));
        byte[] padded = aes.doFinal(ciphertext);
        int end = padded.length - 1;
        while (padded[end] == 0) {
            end--;
        }
        assertThat(padded[end]).as("Trennzeichen des letzten Datensatzes").isEqualTo((byte) 2);
        return new String(Arrays.copyOf(padded, end), StandardCharsets.UTF_8);
    }

    /** HKDF-SHA-256 mit einem Block (Länge ≤ 32). */
    private static byte[] hkdf(byte[] salt, byte[] ikm, byte[] info, int length) throws Exception {
        Mac mac = Mac.getInstance("HmacSHA256");
        mac.init(new SecretKeySpec(salt, "HmacSHA256"));
        byte[] prk = mac.doFinal(ikm);
        mac.init(new SecretKeySpec(prk, "HmacSHA256"));
        mac.update(info);
        mac.update((byte) 1);
        return Arrays.copyOf(mac.doFinal(), length);
    }

    private static byte[] uncompressed(ECPublicKey key) {
        return concat(new byte[] {4}, fixed(key.getW().getAffineX()), fixed(key.getW().getAffineY()));
    }

    private ECPublicKey publicKey(byte[] point) throws Exception {
        BigInteger x = new BigInteger(1, Arrays.copyOfRange(point, 1, 33));
        BigInteger y = new BigInteger(1, Arrays.copyOfRange(point, 33, 65));
        return (ECPublicKey) KeyFactory.getInstance("EC").generatePublic(
                new ECPublicKeySpec(new ECPoint(x, y), ((ECPublicKey) device.getPublic()).getParams()));
    }

    private static byte[] fixed(BigInteger value) {
        byte[] raw = value.toByteArray();
        byte[] result = new byte[32];
        int copy = Math.min(raw.length, 32);
        System.arraycopy(raw, raw.length - copy, result, 32 - copy, copy);
        return result;
    }

    private static byte[] concat(byte[]... parts) {
        int length = 0;
        for (byte[] part : parts) {
            length += part.length;
        }
        ByteBuffer result = ByteBuffer.allocate(length);
        for (byte[] part : parts) {
            result.put(part);
        }
        return result.array();
    }
}
