package at.mci.meetingroombooking.devices;

/**
 * Leitet einzelne Geräte einzelner Räume an einen echten Adapter um (z. B. das Licht des KNX-Demoraums, INT-89).
 * Alles, wofür keine Route zuständig ist, läuft über {@link SimulatedDeviceAdapter}.
 */
public interface DeviceRoute {

    boolean handles(long roomId, Device device);

    RoomDeviceController controller();
}
