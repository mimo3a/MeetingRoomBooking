package at.mci.meetingroombooking.devices;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.io.IOException;
import java.net.ServerSocket;
import java.net.URI;
import java.time.Clock;
import java.time.Duration;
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

    @Test
    void doorAndVentilationAreNotHandled() {
        assertThatThrownBy(() -> adapter.unlockDoor(ROOM)).isInstanceOf(UnsupportedOperationException.class);
        assertThatThrownBy(() -> adapter.setVentilation(ROOM, true))
                .isInstanceOf(UnsupportedOperationException.class);
        assertThat(pi.sendAttempts).isEmpty();
    }
}
