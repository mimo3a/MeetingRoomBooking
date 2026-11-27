package at.mci.meetingroombooking.devices;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.node.MissingNode;
import java.net.http.HttpClient;
import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Optional;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.MediaType;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

/**
 * Licht des KNX-Demoraums über die HTTP-Schnittstelle des Raspberry Pi (Projekt {@code KnxWebMeetingRoomBooking},
 * Schnittstelle in TASKS.md unter INT-89). Nur aktiv mit {@code devices.knx.enabled=true}; zuständig nur für
 * {@link Device#LIGHT} in {@code devices.knx.room-id}, Tür und Lüftung bleiben Simulation.
 *
 * <p>Der Pi antwortet mit HTTP/1.0 und schließt die Verbindung nach jeder Antwort. Client ist
 * {@link HttpClient} mit HTTP/1.1 (kein Upgrade-Versuch auf HTTP/2): Er liest Antworten ohne Länge bis zum
 * Verbindungsende und wiederholt einen POST nicht von selbst ({@code HttpURLConnection} kann das bei einer
 * abgebrochenen Verbindung, {@code sun.net.http.retryPost}; ein zweites Telegramm auf den Bus soll nur der
 * Abgleich-Job schicken, und nur nach Fehler oder Timeout).
 * {@code POST /api/send} kann bis zu 10 s blockieren, deshalb ist das Lese-Timeout größer (Default 15 s).
 */
@Component
@ConditionalOnProperty(prefix = "devices.knx", name = "enabled", havingValue = "true")
public class KnxLightAdapter implements RoomDeviceController, DeviceRoute {

    /** So lange nach einem Befehl gilt eine abweichende Rückmeldung als möglicherweise veraltet. */
    static final Duration SETTLE_WINDOW = Duration.ofSeconds(3);

    private final RestClient http;
    private final long roomId;
    private final Clock clock;
    private final Duration retryDelay;
    private final int maxReads;
    private volatile LastCommand lastCommand;

    private record LastCommand(boolean on, Instant at) {
    }

    @Autowired
    public KnxLightAdapter(DevicesProperties properties, Clock clock) {
        this(properties.knx(), clock, Duration.ofMillis(500), 3);
    }

    KnxLightAdapter(DevicesProperties.Knx knx, Clock clock, Duration retryDelay, int maxReads) {
        HttpClient client = HttpClient.newBuilder()
                .version(HttpClient.Version.HTTP_1_1)
                .connectTimeout(knx.connectTimeout())
                .build();
        JdkClientHttpRequestFactory factory = new JdkClientHttpRequestFactory(client);
        factory.setReadTimeout(knx.readTimeout());
        this.http = RestClient.builder()
                .requestFactory(factory)
                .baseUrl(knx.baseUrl().toString())
                .build();
        this.roomId = knx.roomId() == null ? -1 : knx.roomId();
        this.clock = clock;
        this.retryDelay = retryDelay;
        this.maxReads = maxReads;
    }

    // ---------- DeviceRoute ----------

    @Override
    public boolean handles(long roomId, Device device) {
        return roomId == this.roomId && device == Device.LIGHT;
    }

    @Override
    public RoomDeviceController controller() {
        return this;
    }

    // ---------- RoomDeviceController ----------

    /**
     * {@code POST /api/send} mit {@code {"value": 0|1}}. Bestätigt ist der Befehl nur bei 200 mit {@code ok: true};
     * das heißt „Telegramm auf 1/1/1 gesendet“, ob das Licht wirklich schaltet, sagt erst {@link #readState}.
     *
     * <p>Der Body geht als fertige Bytes hinaus, damit die Anfrage {@code Content-Length} trägt. Ein Objekt (etwa
     * eine Map) schreibt Jackson als Stream, ohne Länge; der {@link HttpClient} schickt es dann mit
     * {@code Transfer-Encoding: chunked}. Pythons {@code http.server} auf dem Pi kennt das nicht, liest
     * {@code Content-Length} (fehlt: 0 Bytes) und antwortet 400 „value muss 0 oder 1 sein“ (INT-101).
     */
    @Override
    public void setLight(long roomId, boolean on) {
        byte[] body = sendBody(on);
        Response response;
        try {
            response = http.post()
                    .uri("/api/send")
                    .contentType(MediaType.APPLICATION_JSON)
                    .contentLength(body.length)
                    .body(body)
                    .exchange((request, res) -> new Response(res.getStatusCode(), readJson(res.bodyTo(JsonNode.class))));
        } catch (RuntimeException e) {
            // RestClientException (Timeout, Verbindung abgelehnt, unlesbare Antwort) und Ähnliches
            throw new DeviceUnavailableException("Pi nicht erreichbar oder Zeitüberschreitung: " + e.getMessage(), e);
        }
        if (response.status().value() != 200 || !response.body().path("ok").asBoolean(false)) {
            throw new DeviceUnavailableException("Pi antwortet " + response.status().value() + ": "
                    + response.body().path("error").asText(""));
        }
        lastCommand = new LastCommand(on, clock.instant());
    }

    /**
     * {@code GET /api/state}: {@code status} ist der letzte Wert auf 1/1/2 (Rückmeldung des Aktors). Leer, wenn der
     * Pi keine Verbindung zu knxd hat ({@code knxd: false}), noch kein Telegramm gesehen hat ({@code status: null})
     * oder nicht antwortet. Kurz nach einem eigenen Befehl kann {@code status} noch den alten Wert zeigen, weil der
     * Aktor erst danach meldet; dann wird nach einer kurzen Pause erneut gelesen.
     */
    @Override
    public Optional<Boolean> readState(long roomId, Device device) {
        if (device != Device.LIGHT) {
            return Optional.empty();
        }
        Optional<Boolean> state = fetchState();
        LastCommand command = lastCommand;
        for (int read = 1; read < maxReads && command != null && isSettling(command)
                && state.isPresent() && state.get() != command.on(); read++) {
            sleep(retryDelay);
            state = fetchState();
        }
        return state;
    }

    private boolean isSettling(LastCommand command) {
        return Duration.between(command.at(), clock.instant()).compareTo(SETTLE_WINDOW) < 0;
    }

    private Optional<Boolean> fetchState() {
        JsonNode body;
        try {
            body = http.get().uri("/api/state").retrieve().body(JsonNode.class);
        } catch (RuntimeException e) {
            return Optional.empty();
        }
        if (body == null || !body.path("knxd").asBoolean(false)) {
            return Optional.empty();
        }
        JsonNode status = body.path("status");
        if (!status.isNumber()) {
            return Optional.empty();
        }
        return Optional.of(status.asInt() == 1);
    }

    @Override
    public void unlockDoor(long roomId) {
        throw new UnsupportedOperationException("Der KNX-Adapter steuert nur das Licht");
    }

    @Override
    public void lockDoor(long roomId) {
        throw new UnsupportedOperationException("Der KNX-Adapter steuert nur das Licht");
    }

    @Override
    public void setVentilation(long roomId, boolean on) {
        throw new UnsupportedOperationException("Der KNX-Adapter steuert nur das Licht");
    }

    private record Response(HttpStatusCode status, JsonNode body) {
    }

    /** {@code {"value": 1}} bzw. {@code {"value": 0}} als UTF-8. */
    static byte[] sendBody(boolean on) {
        return ("{\"value\": " + (on ? 1 : 0) + "}").getBytes(StandardCharsets.UTF_8);
    }

    private static JsonNode readJson(JsonNode body) {
        return body == null ? MissingNode.getInstance() : body;
    }

    private static void sleep(Duration delay) {
        try {
            Thread.sleep(delay.toMillis());
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
    }
}
