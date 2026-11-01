package at.mci.meetingroombooking.devices;

import java.time.Instant;

/**
 * PIN-Eingabe am simulierten Türsystem ({@link SimulatedDoorSystem#enter}) mit der Buchung, zu der der PIN gehört.
 * Ohne Treffer ({@link DoorEntryResult#REJECTED_INVALID}) sind Buchung und Zeiten leer. Beginn und Frist braucht der
 * Simulator für die Meldungen „zu früh“ und „Frist abgelaufen“ (INT-36).
 */
record DoorEntry(DoorEntryResult result, Long bookingId, Instant start, Instant checkinDeadline) {

    static DoorEntry invalid() {
        return new DoorEntry(DoorEntryResult.REJECTED_INVALID, null, null, null);
    }
}
