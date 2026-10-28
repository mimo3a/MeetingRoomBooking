package at.mci.meetingroombooking.devices;

import at.mci.meetingroombooking.facility.RoomRepository;
import java.time.Instant;
import org.springframework.stereotype.Component;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Vorgänge am Türsystem im Ereignislog ({@code device_event}, Gerät DOOR): PIN übergeben und gelöscht (SYSTEM),
 * PIN-Eingabe an der Tür angenommen oder abgelehnt (USER). Ohne PIN und ohne Person, nur Raum und Zeitpunkt.
 * Eigene Transaktion, weil die Aufrufe vom Geräte-Thread bzw. aus dem Simulator kommen.
 */
@Component
class DoorEventLog {

    static final String PROVISIONED = "PIN_PROVISIONED";
    static final String REVOKED = "PIN_REVOKED";
    static final String ACCEPTED = "PIN_ACCEPTED";
    static final String REJECTED = "PIN_REJECTED";

    private final DeviceEventRepository events;
    private final RoomRepository rooms;
    private final TransactionTemplate tx;

    DoorEventLog(DeviceEventRepository events, RoomRepository rooms, PlatformTransactionManager transactionManager) {
        this.events = events;
        this.rooms = rooms;
        this.tx = new TransactionTemplate(transactionManager);
        this.tx.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
    }

    void record(long roomId, String action, Actor actor, Instant at) {
        tx.executeWithoutResult(status ->
                events.save(new DeviceEvent(rooms.getReferenceById(roomId), Device.DOOR, action, actor, at)));
    }
}
