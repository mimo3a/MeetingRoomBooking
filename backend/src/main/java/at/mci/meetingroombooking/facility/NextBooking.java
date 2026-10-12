package at.mci.meetingroombooking.facility;

import io.swagger.v3.oas.annotations.media.Schema;
import java.time.Instant;

/** Zeitraum der nächsten aktiven Buchung eines Raums (UTC), ohne Personendaten. */
@Schema(description = "Nächste Buchung, die nach dem aktuellen Zeitpunkt beginnt")
public record NextBooking(
        @Schema(example = "2026-10-19T12:00:00Z") Instant start,
        @Schema(example = "2026-10-19T13:30:00Z") Instant end) {
}
