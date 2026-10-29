package at.mci.meetingroombooking.devices;

import at.mci.meetingroombooking.config.SecretCipher;
import at.mci.meetingroombooking.devices.DeviceBookingQueries.DoorPinRow;
import java.time.Clock;
import java.util.Optional;
import java.util.function.Consumer;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Übergibt Tür-PINs an das Türsystem ({@link DoorSystemGateway}) und löscht sie dort wieder. Ob ein PIN gilt,
 * entscheidet die Buchung ({@code door_pin_valid}, zurückgesetzt mit dem Status); hier wird das Türsystem nur
 * nachgezogen. Läuft auf dem Geräte-Thread ({@link DoorPinListener}); jeder bestätigte Aufruf steht im Ereignislog.
 * Scheitert ein Aufruf, wird er geloggt und nicht wiederholt (die Simulation scheitert nie).
 */
@Service
class DoorPinService {

    private static final Logger log = LoggerFactory.getLogger(DoorPinService.class);

    private final DeviceBookingQueries bookings;
    private final DoorSystemGateway gateway;
    private final DoorEventLog eventLog;
    private final SecretCipher cipher;
    private final Clock clock;
    private final TransactionTemplate tx;

    DoorPinService(DeviceBookingQueries bookings, DoorSystemGateway gateway, DoorEventLog eventLog,
            SecretCipher cipher, Clock clock, PlatformTransactionManager transactionManager) {
        this.bookings = bookings;
        this.gateway = gateway;
        this.eventLog = eventLog;
        this.cipher = cipher;
        this.clock = clock;
        this.tx = new TransactionTemplate(transactionManager);
        this.tx.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
        this.tx.setReadOnly(true);
    }

    /** Nach dem Anlegen einer Buchung: PIN ans Türsystem, falls sie einen gültigen hat. */
    void provision(long bookingId) {
        Optional<DoorPinRow> row = load(bookingId).filter(DoorPinRow::pinValid);
        row.ifPresent(pin -> call(pin, DoorEventLog.PROVISIONED, gateway::provisionPin));
    }

    /** Nach Storno, Freigabe oder Ende: PIN am Türsystem löschen. */
    void revoke(long bookingId) {
        // Gilt er noch, hat sich der Status zwischen Ereignis und Aufruf nicht geändert; dann nichts löschen
        Optional<DoorPinRow> row = load(bookingId).filter(pin -> !pin.pinValid());
        row.ifPresent(pin -> call(pin, DoorEventLog.REVOKED, gateway::revokePin));
    }

    /**
     * Nach einer Änderung der Zugangsart weg von DIGITAL (INT-96): PIN am Türsystem löschen, obwohl der Raum nicht mehr
     * DIGITAL ist. Wurde die Zugangsart inzwischen zurückgestellt und die Buchung hat einen neuen gültigen PIN, wird
     * nichts gelöscht; die Übergabe des neuen PINs folgt auf demselben Thread (ein echtes Türsystem ersetzt dabei den
     * PIN derselben Buchung).
     */
    void revokeAfterAccessChange(long bookingId) {
        Optional<DoorPinRow> row = tx.execute(status -> bookings.doorPin(bookingId, false))
                .filter(pin -> !pin.pinValid());
        row.ifPresent(pin -> call(pin, DoorEventLog.REVOKED, gateway::revokePin));
    }

    private Optional<DoorPinRow> load(long bookingId) {
        return tx.execute(status -> bookings.doorPin(bookingId));
    }

    private void call(DoorPinRow row, String action, Consumer<DoorPinBooking> step) {
        DoorPinBooking booking = new DoorPinBooking(row.bookingId(), row.roomId(), row.userId(), row.start(),
                row.end(), cipher.decrypt(row.pinEncrypted()));
        try {
            step.accept(booking);
        } catch (RuntimeException e) {
            log.warn("Türsystem: {} für Buchung {} in Raum {} fehlgeschlagen: {}", action, row.bookingId(),
                    row.roomId(), e.getMessage());
            return;
        }
        eventLog.record(row.roomId(), action, Actor.SYSTEM, clock.instant());
    }
}
