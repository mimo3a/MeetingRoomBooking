package at.mci.meetingroombooking.devices;

import java.time.Instant;

/**
 * Das (simulierte) Türsystem hat den PIN einer Buchung übernommen. Grundlage für das Pop-up „PIN an Tür-System
 * übergeben“ (INT-36). Enthält den PIN nicht. Wird auf dem Geräte-Thread außerhalb einer Transaktion publiziert;
 * Listener verwenden deshalb {@code @EventListener}, nicht {@code @TransactionalEventListener}.
 */
public record DoorPinProvisioned(long bookingId, long roomId, Long userId, Instant validFrom, Instant validUntil,
        Instant at) {
}
