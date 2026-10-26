package at.mci.meetingroombooking.facility;

import io.swagger.v3.oas.annotations.media.Schema;
import java.time.Instant;

/** Zeitraum der Buchung, die einen Raum gerade reserviert oder belegt (UTC), ohne Personendaten. */
@Schema(description = "Laufende Buchung, aus der der Status reserviert oder belegt folgt")
public record CurrentBooking(
        @Schema(example = "2026-10-19T09:00:00Z") Instant start,
        @Schema(example = "2026-10-19T10:30:00Z") Instant end) {
}
