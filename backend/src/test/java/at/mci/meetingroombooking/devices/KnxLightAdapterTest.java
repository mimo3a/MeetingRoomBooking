package at.mci.meetingroombooking.devices;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.InetAddress;
import java.net.ServerSocket;
import java.net.Socket;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Duration;
import java.util.List;
import java.util.Locale;
import java.util.concurrent.CopyOnWriteArrayList;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/** KNX-Adapter gegen einen nachgebauten Pi: Senden, Fehlerfälle, Rückmeldung. */
class KnxLightAdapterTest {

    private static final long ROOM = 7;

    private FakePi pi;
    private KnxLightAdapter adapter;

    @BeforeEach
    void setUp() throws IOException {
        pi = new FakePi();
        adapter = adapterFor(pi.baseUrl(), Duration.ofMillis(300));
    }

    @AfterEach
    void tearDown() {
        pi.close();
    }

    private static KnxLightAdapter adapterFor(String baseUrl, Duration readTimeout) {
        DevicesProperties.Knx knx = new DevicesProperties.Knx(true, URI.create(baseUrl), ROOM,
                Duration.ofMillis(300), readTimeout);
        return new KnxLightAdapter(knx, Clock.systemUTC(), Duration.ofMillis(20), 3);
    }

    @Test
    void routesOnlyTheLightOfTheConfiguredRoom() {
        assertThat(adapter.handles(ROOM, Device.LIGHT)).isTrue();
        assertThat(adapter.handles(ROOM, Device.DOOR)).isFalse();
        assertThat(adapter.handles(ROOM, Device.VENTILATION)).isFalse();
        assertThat(adapter.handles(ROOM + 1, Device.LIGHT)).isFalse();
        assertThat(adapter.controller()).isSameAs(adapter);
    }

    @Test
    void switchesOnAndOffWithValueOneAndZero() {
        adapter.setLight(ROOM, true);
        adapter.setLight(ROOM, false);

        assertThat(pi.sent).containsExactly(1, 0);
    }

    @Test
    void badGatewayIsNotConfirmed() {
        pi.sendStatus = 502;
        pi.sendBody = "{\"ok\": false, \"error\": \"knxtool: Zeitüberschreitung\"}";

        assertThatThrownBy(() -> adapter.setLight(ROOM, true))
                .isInstanceOf(DeviceUnavailableException.class)
                .hasMessageContaining("502")
                .hasMessageContaining("Zeitüberschreitung");
    }

    @Test
    void badRequestAndOkFalseAreNotConfirmed() {
        pi.sendStatus = 400;
        pi.sendBody = "{\"ok\": false, \"error\": \"value muss 0 oder 1 sein\"}";
        assertThatThrownBy(() -> adapter.setLight(ROOM, true)).isInstanceOf(DeviceUnavailableException.class)
                .hasMessageContaining("400");

        pi.sendStatus = 200;
        pi.sendBody = "{\"ok\": false, \"error\": \"\"}";
        assertThatThrownBy(() -> adapter.setLight(ROOM, true)).isInstanceOf(DeviceUnavailableException.class);
    }

    @Test
    void readTimeoutIsNotConfirmed() {
        pi.sendDelayMillis = 1500;
        long started = System.nanoTime();

        assertThatThrownBy(() -> adapter.setLight(ROOM, true)).isInstanceOf(DeviceUnavailableException.class);
        assertThat(Duration.ofNanos(System.nanoTime() - started)).isLessThan(Duration.ofMillis(1200));
    }

    @Test
    void unreachablePiIsNotConfirmedAndHasNoState() throws IOException {
        int closedPort;
        try (ServerSocket socket = new ServerSocket(0)) {
            closedPort = socket.getLocalPort();
        }
        KnxLightAdapter offline = adapterFor("http://127.0.0.1:" + closedPort, Duration.ofMillis(300));

        assertThatThrownBy(() -> offline.setLight(ROOM, true)).isInstanceOf(DeviceUnavailableException.class)
                .hasMessageContaining("nicht erreichbar");
        assertThat(offline.readState(ROOM, Device.LIGHT)).isEmpty();
    }

    @Test
    void readsStatusOfTheFeedbackAddress() {
        pi.state = FakePi.state(1);
        assertThat(adapter.readState(ROOM, Device.LIGHT)).contains(true);

        pi.state = FakePi.state(0);
        assertThat(adapter.readState(ROOM, Device.LIGHT)).contains(false);

        pi.state = FakePi.state(null);
        assertThat(adapter.readState(ROOM, Device.LIGHT)).isEmpty();

        pi.state = "{\"status\": 1, \"send\": 1, \"knxd\": false}";
        assertThat(adapter.readState(ROOM, Device.LIGHT)).isEmpty();

        assertThat(adapter.readState(ROOM, Device.DOOR)).isEmpty();
    }

    @Test
    void staleStatusRightAfterACommandIsReadAgain() {
        adapter.setLight(ROOM, true);
        pi.stateQueue.add(FakePi.state(0));
        pi.state = FakePi.state(1);

        assertThat(adapter.readState(ROOM, Device.LIGHT)).contains(true);
        assertThat(pi.stateRequests).hasValue(2);
    }

    @Test
    void differingStatusWithoutRecentCommandIsReadOnce() {
        pi.state = FakePi.state(0);

        assertThat(adapter.readState(ROOM, Device.LIGHT)).contains(false);
        assertThat(pi.stateRequests).hasValue(1);
    }

    /**
     * Wie der echte Pi: Antwort mit HTTP/1.0, ohne Content-Length, danach schließt der Server die Verbindung
     * ({@link FakePi} kann nur HTTP/1.1). Ein Thread beantwortet zwei Verbindungen: erst {@code /api/send}, dann
     * {@code /api/state}.
     */
    @Test
    void understandsHttp10ResponsesWithoutContentLength() throws Exception {
        List<String> requestLines = new CopyOnWriteArrayList<>();
        List<String> requestBodies = new CopyOnWriteArrayList<>();
        List<String> transferEncodings = new CopyOnWriteArrayList<>();
        try (ServerSocket server = new ServerSocket(0, 2, InetAddress.getLoopbackAddress())) {
            Thread pi = new Thread(() -> {
                for (String body : List.of(FakePi.OK, FakePi.state(1))) {
                    try (Socket socket = server.accept()) {
                        BufferedReader in = new BufferedReader(
                                new InputStreamReader(socket.getInputStream(), StandardCharsets.UTF_8));
                        requestLines.add(in.readLine());
                        // wie Pythons http.server: nur Content-Length zählt, chunked kennt er nicht (INT-101)
                        int length = 0;
                        for (String line = in.readLine(); line != null && !line.isEmpty(); line = in.readLine()) {
                            String lower = line.toLowerCase(Locale.ROOT);
                            if (lower.startsWith("content-length:")) {
                                length = Integer.parseInt(line.substring(15).trim());
                            } else if (lower.startsWith("transfer-encoding:")) {
                                transferEncodings.add(line.substring(18).trim());
                            }
                        }
                        char[] chars = new char[length];
                        int read = 0;
                        while (read < length) {
                            int n = in.read(chars, read, length - read);
                            if (n < 0) {
                                break;
                            }
                            read += n;
                        }
                        requestBodies.add(new String(chars, 0, read));
                        OutputStream out = socket.getOutputStream();
                        out.write(("HTTP/1.0 200 OK\r\nContent-Type: application/json\r\n\r\n" + body)
                                .getBytes(StandardCharsets.UTF_8));
                        out.flush();
                        // wie Pythons http.server: Verbindung geordnet beenden (FIN), dann schließen
                        socket.shutdownOutput();
                        while (in.read() != -1) {
                            // warten, bis der Client seinerseits schließt
                        }
                    } catch (IOException e) {
                        return;
                    }
                }
            });
            pi.start();
            KnxLightAdapter http10 = adapterFor("http://127.0.0.1:" + server.getLocalPort(), Duration.ofSeconds(2));

            http10.setLight(ROOM, true);
            assertThat(http10.readState(ROOM, Device.LIGHT)).contains(true);

            pi.join(2000);
            assertThat(requestLines).containsExactly("POST /api/send HTTP/1.1", "GET /api/state HTTP/1.1");
            assertThat(transferEncodings).isEmpty();
            assertThat(requestBodies.get(0)).isEqualTo("{\"value\": 1}");
        }
    }

    @Test
    void doorAndVentilationAreNotHandled() {
        assertThatThrownBy(() -> adapter.unlockDoor(ROOM)).isInstanceOf(UnsupportedOperationException.class);
        assertThatThrownBy(() -> adapter.setVentilation(ROOM, true))
                .isInstanceOf(UnsupportedOperationException.class);
        assertThat(pi.sendAttempts).isEmpty();
    }
}
