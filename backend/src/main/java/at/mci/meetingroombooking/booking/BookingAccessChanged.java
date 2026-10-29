package at.mci.meetingroombooking.booking;

import at.mci.meetingroombooking.facility.AccessType;

/**
 * Die Zugangsart des Raums einer noch nicht abgeschlossenen Buchung (RESERVED, CHECKED_IN) hat sich geändert
 * (INT-96). Eines pro betroffener Buchung, nach dem Commit für Türsystem und Benachrichtigung.
 *
 * @param userId leer nach der Anonymisierung
 * @param pinInvalidated der Raum war DIGITAL: Der bisherige Tür-PIN gilt nicht mehr, das Türsystem muss ihn löschen
 * @param pinAssigned der Raum ist jetzt DIGITAL: Die Buchung hat einen neuen Tür-PIN, das Türsystem bekommt ihn
 * @param active die Buchung blockiert den Raum noch ({@link Booking#isActiveAt}); nur dann wird die Person
 *     benachrichtigt (abgelaufene Reservierungen gibt der Freigabe-Job ohnehin frei)
 */
public record BookingAccessChanged(long bookingId, long roomId, Long userId, AccessType previous, AccessType current,
        boolean pinInvalidated, boolean pinAssigned, boolean active) {
}
