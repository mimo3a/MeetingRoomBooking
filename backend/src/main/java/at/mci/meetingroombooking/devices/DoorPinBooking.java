package at.mci.meetingroombooking.devices;

import java.time.Instant;

/**
 * Was das Türsystem über eine Buchung erfährt: Raum, Zeitraum und PIN im Klartext (das Türsystem muss ihn prüfen
 * können). {@link #toString()} lässt den PIN weg, damit er in keinem Log landet.
 *
 * @param userId leer nach der Anonymisierung
 */
public record DoorPinBooking(long bookingId, long roomId, Long userId, Instant validFrom, Instant validUntil,
        String pin) {

    @Override
    public String toString() {
        return "DoorPinBooking[bookingId=" + bookingId + ", roomId=" + roomId + ", validFrom=" + validFrom
                + ", validUntil=" + validUntil + ", pin=***]";
    }
}
