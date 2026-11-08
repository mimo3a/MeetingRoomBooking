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
 * Eigene Transaktion, weil die Aufrufe vom Geräte-Thread bzw. aus dem Simulator kommen; nur der Check-in an der Tür
 * schreibt in seine eigene Transaktion ({@link #recordInCurrentTransaction}).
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
    private final TransactionTemplate current;

    DoorEventLog(DeviceEventRepository events, RoomRepository rooms, PlatformTransactionManager transactionManager) {
        this.events = events;
        this.rooms = rooms;
        this.tx = new TransactionTemplate(transactionManager);
        this.tx.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
        this.current = new TransactionTemplate(transactionManager);
        this.current.setPropagationBehavior(TransactionDefinition.PROPAGATION_MANDATORY);
    }

    void record(long roomId, String action, Actor actor, Instant at) {
        tx.executeWithoutResult(status -> save(roomId, action, actor, at));
    }

    /**
     * Wie {@link #record}, aber in der laufenden Transaktion des Aufrufers (ohne eine scheitert der Aufruf): Der
     * Eintrag wird mit ihr gespeichert oder verworfen. Nicht aus einem Listener nach dem Commit aufrufen, dort ist die
     * Transaktion schon abgeschlossen.
     */
    void recordInCurrentTransaction(long roomId, String action, Actor actor, Instant at) {
        current.executeWithoutResult(status -> save(roomId, action, actor, at));
    }

    private void save(long roomId, String action, Actor actor, Instant at) {
        events.save(new DeviceEvent(rooms.getReferenceById(roomId), Device.DOOR, action, actor, at));
    }
}
