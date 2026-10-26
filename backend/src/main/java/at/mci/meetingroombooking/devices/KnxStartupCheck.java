package at.mci.meetingroombooking.devices;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;

/**
 * Prüft beim Start mit {@code devices.knx.enabled=true}, dass {@code devices.knx.room-id} ein DIGITAL-Raum ist;
 * sonst bricht der Start mit einer verständlichen Meldung ab. Läuft nach allen {@code ApplicationRunner}, damit
 * der Raum aus den Demo-Daten ({@code DemoDataSeeder}) beim ersten Start schon angelegt ist.
 */
@Component
@ConditionalOnProperty(prefix = "devices.knx", name = "enabled", havingValue = "true")
class KnxStartupCheck {

    private static final Logger log = LoggerFactory.getLogger(KnxStartupCheck.class);

    private final DevicesProperties properties;
    private final DeviceBookingQueries rooms;

    KnxStartupCheck(DevicesProperties properties, DeviceBookingQueries rooms) {
        this.properties = properties;
        this.rooms = rooms;
    }

    @EventListener(ApplicationReadyEvent.class)
    void check() {
        DevicesProperties.Knx knx = properties.knx();
        if (knx.roomId() == null) {
            throw new IllegalStateException(
                    "devices.knx.enabled=true, aber devices.knx.room-id (DEVICES_KNX_ROOM_ID) ist nicht gesetzt");
        }
        String accessType = rooms.accessType(knx.roomId())
                .orElseThrow(() -> new IllegalStateException("devices.knx.room-id=" + knx.roomId()
                        + ": Raum existiert nicht (IDs z. B. über GET /api/v1/rooms)"));
        if (!"DIGITAL".equals(accessType)) {
            throw new IllegalStateException("devices.knx.room-id=" + knx.roomId() + ": Raum hat Zugangsart "
                    + accessType + ", Geräte gibt es nur in DIGITAL-Räumen");
        }
        log.info("KNX-Anbindung aktiv: Licht von Raum {} über {}", knx.roomId(), knx.baseUrl());
    }
}
