package at.mci.meetingroombooking.devices;

/**
 * Türsystem der DIGITAL-Räume (CLAUDE.md, Architektur). Bekommt den Tür-PIN einer Buchung nach dem Commit und
 * verliert ihn, sobald die Buchung endet (Storno, Freigabe, Ende). Das Türsystem prüft eingegebene PINs selbst und
 * meldet einen erfolgreichen Zutritt über {@code CheckInService.checkIn(id, DOOR_SYSTEM)}.
 *
 * <p>Im Projekt gibt es nur die Simulation ({@link SimulatedDoorSystem}); ein echter Adapter (z. B. Salto KS)
 * würde dieses Interface implementieren, die Buchungslogik bleibt unberührt. Aufrufe kommen vom Geräte-Thread
 * ({@link DeviceTaskRunner}), nie aus einer Anfrage oder Transaktion; ein langsamer Adapter hält also nichts auf.
 */
public interface DoorSystemGateway {

    /** PIN für die Buchung am Raum hinterlegen, gültig von Beginn bis Ende der Buchung. */
    void provisionPin(DoorPinBooking booking);

    /** PIN der Buchung am Raum löschen; danach öffnet er die Tür nicht mehr. */
    void revokePin(DoorPinBooking booking);
}
