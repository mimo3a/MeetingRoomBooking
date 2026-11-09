package at.mci.meetingroombooking.devices;

import java.time.Instant;

/**
 * PIN-Eingabe am simulierten Türsystem ({@link SimulatedDoorSystem#enter}) mit der Buchung, zu der der PIN gehört.
 * Ohne Treffer ({@link DoorEntryResult#REJECTED_INVALID}) sind Buchung und Zeiten leer. Beginn und Frist braucht der
 * Simulator für die Meldungen „zu früh“ und „Frist abgelaufen“ (INT-36).
 *
 * @param released der PIN gehört zu einer Buchung, die mangels Check-in schon freigegeben ist und deren Zeitraum
 *         noch läuft: Die Tür kennt ihn nicht mehr ({@code REJECTED_INVALID}), der Simulator meldet aber wie der
 *         Check-in in der App „Frist abgelaufen“ (410 auch bei RELEASED, INT-31)
 */
record DoorEntry(DoorEntryResult result, Long bookingId, Instant start, Instant checkinDeadline, boolean released) {

    DoorEntry(DoorEntryResult result, Long bookingId, Instant start, Instant checkinDeadline) {
        this(result, bookingId, start, checkinDeadline, false);
    }

    static DoorEntry invalid() {
        return new DoorEntry(DoorEntryResult.REJECTED_INVALID, null, null, null);
    }

    /** PIN einer freigegebenen Buchung, deren Zeitraum noch läuft. */
    static DoorEntry released(long bookingId, Instant start, Instant checkinDeadline) {
        return new DoorEntry(DoorEntryResult.REJECTED_INVALID, bookingId, start, checkinDeadline, true);
    }
}
