package at.mci.meetingroombooking.devices;

import java.util.List;
import java.util.Optional;
import org.springframework.context.annotation.Primary;
import org.springframework.stereotype.Component;

/**
 * Zusammengesetzter Adapter: pro Raum und Gerät die erste zuständige {@link DeviceRoute}, sonst die Simulation.
 * So kann ein einzelnes Gerät eines Raums echt angebunden sein, während alle anderen simuliert bleiben.
 */
@Component
@Primary
public class RoutingDeviceController implements RoomDeviceController {

    private final List<DeviceRoute> routes;
    private final SimulatedDeviceAdapter simulation;

    public RoutingDeviceController(List<DeviceRoute> routes, SimulatedDeviceAdapter simulation) {
        this.routes = routes;
        this.simulation = simulation;
    }

    RoomDeviceController controllerFor(long roomId, Device device) {
        return routes.stream()
                .filter(route -> route.handles(roomId, device))
                .map(DeviceRoute::controller)
                .findFirst()
                .orElse(simulation);
    }

    @Override
    public void unlockDoor(long roomId) {
        controllerFor(roomId, Device.DOOR).unlockDoor(roomId);
    }

    @Override
    public void lockDoor(long roomId) {
        controllerFor(roomId, Device.DOOR).lockDoor(roomId);
    }

    @Override
    public void setLight(long roomId, boolean on) {
        controllerFor(roomId, Device.LIGHT).setLight(roomId, on);
    }

    @Override
    public void setVentilation(long roomId, boolean on) {
        controllerFor(roomId, Device.VENTILATION).setVentilation(roomId, on);
    }

    @Override
    public Optional<Boolean> readState(long roomId, Device device) {
        return controllerFor(roomId, device).readState(roomId, device);
    }
}
