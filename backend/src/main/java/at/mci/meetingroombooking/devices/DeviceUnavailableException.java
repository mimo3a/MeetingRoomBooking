package at.mci.meetingroombooking.devices;

/** Ein Gerätebefehl wurde nicht bestätigt (Fehler, Timeout, Gerät nicht erreichbar); er wird später wiederholt. */
public class DeviceUnavailableException extends RuntimeException {

    public DeviceUnavailableException(String message) {
        super(message);
    }

    public DeviceUnavailableException(String message, Throwable cause) {
        super(message, cause);
    }
}
