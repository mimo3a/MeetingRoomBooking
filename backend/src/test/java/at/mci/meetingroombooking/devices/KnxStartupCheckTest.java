package at.mci.meetingroombooking.devices;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import java.net.URI;
import java.time.Duration;
import java.util.Optional;
import org.junit.jupiter.api.Test;

/** Start mit KNX nur, wenn der konfigurierte Raum existiert und DIGITAL ist. */
class KnxStartupCheckTest {

    private final DeviceBookingQueries rooms = mock(DeviceBookingQueries.class);

    private KnxStartupCheck checkFor(Long roomId) {
        DevicesProperties.Knx knx = new DevicesProperties.Knx(true, URI.create("http://10.0.0.12:8080"), roomId,
                Duration.ofSeconds(2), Duration.ofSeconds(15));
        return new KnxStartupCheck(new DevicesProperties(10, knx, null), rooms);
    }

    @Test
    void missingRoomIdStopsTheStart() {
        assertThatThrownBy(() -> checkFor(null).check()).isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("DEVICES_KNX_ROOM_ID");
    }

    @Test
    void unknownRoomStopsTheStart() {
        when(rooms.accessType(42)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> checkFor(42L).check()).isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("room-id=42").hasMessageContaining("existiert nicht");
    }

    @Test
    void roomWithoutDigitalAccessStopsTheStart() {
        when(rooms.accessType(42)).thenReturn(Optional.of("KEYBOX"));

        assertThatThrownBy(() -> checkFor(42L).check()).isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("KEYBOX").hasMessageContaining("DIGITAL");
    }

    @Test
    void digitalRoomIsAccepted() {
        when(rooms.accessType(42)).thenReturn(Optional.of("DIGITAL"));

        assertThatCode(() -> checkFor(42L).check()).doesNotThrowAnyException();
    }
}
