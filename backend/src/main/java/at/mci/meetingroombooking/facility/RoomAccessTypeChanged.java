package at.mci.meetingroombooking.facility;

/**
 * Ein Admin ändert die Zugangsart eines Raums (INT-96). Veröffentlicht in der Transaktion der Änderung, bevor der Raum
 * geschrieben wird; Listener in {@code booking} ziehen dort die Tür-PINs der Buchungen nach, damit beides gemeinsam
 * committet oder zurückgerollt wird.
 */
public record RoomAccessTypeChanged(long roomId, AccessType previous, AccessType current) {
}
