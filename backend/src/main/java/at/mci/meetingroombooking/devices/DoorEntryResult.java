package at.mci.meetingroombooking.devices;

/** Ergebnis einer PIN-Eingabe am simulierten Türsystem ({@link SimulatedDoorSystem#enterPin}). */
public enum DoorEntryResult {
    /** PIN gültig, Buchung war reserviert: Check-in mit Quelle DOOR_SYSTEM, die Tür öffnet. */
    CHECKED_IN,
    /** PIN gültig, Buchung läuft bereits eingecheckt: die Tür öffnet erneut. */
    OPENED,
    /** Kein gültiger PIN für diesen Raum: falsch, oder die Buchung ist storniert, freigegeben oder beendet. */
    REJECTED_INVALID,
    /** PIN gehört zu einer späteren Buchung; er öffnet erst ab deren Beginn (INT-31). */
    REJECTED_NOT_YET_VALID,
    /** Check-in-Frist abgelaufen; der Freigabe-Job hat die Buchung nur noch nicht freigegeben. */
    REJECTED_EXPIRED;

    public boolean opensDoor() {
        return this == CHECKED_IN || this == OPENED;
    }
}
