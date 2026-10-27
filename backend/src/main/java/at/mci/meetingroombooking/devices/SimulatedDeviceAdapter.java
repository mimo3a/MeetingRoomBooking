package at.mci.meetingroombooking.devices;

import java.util.Optional;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Simulierte Geräte: Befehle gelingen immer sofort. Der simulierte Gerätezustand ist der zuletzt bestätigte Wert
 * in {@code room_device_state}; das Ereignislog ({@code device_event}) schreibt {@link DeviceService} für jeden
 * bestätigten Befehl, für alle Adapter gleich.
 */
@Component
public class SimulatedDeviceAdapter implements RoomDeviceController {

    private static final Logger log = LoggerFactory.getLogger(SimulatedDeviceAdapter.class);

    private final RoomDeviceStateRepository states;
    private final TransactionTemplate tx;

    public SimulatedDeviceAdapter(RoomDeviceStateRepository states, PlatformTransactionManager transactionManager) {
        this.states = states;
        this.tx = new TransactionTemplate(transactionManager);
        this.tx.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
        this.tx.setReadOnly(true);
    }

    @Override
    public void unlockDoor(long roomId) {
        log.debug("Simulation: Raum {} Tür entriegelt", roomId);
    }

    @Override
    public void lockDoor(long roomId) {
        log.debug("Simulation: Raum {} Tür verriegelt", roomId);
    }

    @Override
    public void setLight(long roomId, boolean on) {
        log.debug("Simulation: Raum {} Licht {}", roomId, on ? "an" : "aus");
    }

    @Override
    public void setVentilation(long roomId, boolean on) {
        log.debug("Simulation: Raum {} Lüftung {}", roomId, on ? "an" : "aus");
    }

    @Override
    public Optional<Boolean> readState(long roomId, Device device) {
        return Optional.ofNullable(tx.execute(status -> states.findById(new RoomDeviceState.Key(roomId, device))
                .map(RoomDeviceState::getConfirmed)
                .orElse(null)));
    }
}
