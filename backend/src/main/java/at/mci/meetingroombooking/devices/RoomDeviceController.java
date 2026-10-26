package at.mci.meetingroombooking.devices;

import java.util.Optional;

/**
 * Port zu den Geräten eines Raums (Tür, Licht, Lüftung). Die Buchungslogik kennt nur dieses Interface; ein echter
 * Adapter (KNX, Nuki, Salto) implementiert es, ohne dass sich Fachlogik ändert (ADR-017).
 *
 * <p>Befehle laufen außerhalb von Datenbank-Transaktionen und dürfen langsam sein. Kehrt ein Befehl ohne
 * Exception zurück, gilt er als bestätigt gesendet; bei Fehler oder Timeout wirft er
 * {@link DeviceUnavailableException}, dann wiederholt der Abgleich-Job ihn später.
 */
public interface RoomDeviceController {

    void unlockDoor(long roomId);

    void lockDoor(long roomId);

    void setLight(long roomId, boolean on);

    void setVentilation(long roomId, boolean on);

    /**
     * Tatsächlicher Zustand laut Gerät (Tür: {@code true} = entriegelt). Leer, wenn das Gerät keine Rückmeldung
     * liefert oder gerade nicht erreichbar ist. Wird nur angezeigt, nie erzwungen.
     */
    Optional<Boolean> readState(long roomId, Device device);

    /** Schaltet ein Gerät auf den gewünschten Zustand; Tür: {@code true} = entriegeln. */
    default void apply(long roomId, Device device, boolean on) {
        switch (device) {
            case DOOR -> {
                if (on) {
                    unlockDoor(roomId);
                } else {
                    lockDoor(roomId);
                }
            }
            case LIGHT -> setLight(roomId, on);
            case VENTILATION -> setVentilation(roomId, on);
        }
    }
}
