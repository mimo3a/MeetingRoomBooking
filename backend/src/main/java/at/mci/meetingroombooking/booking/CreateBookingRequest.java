package at.mci.meetingroombooking.booking;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotNull;
import java.time.Instant;

@Schema(description = "Neue Buchung; Zeiten in UTC, Beginn auf dem 15-Minuten-Raster")
public record CreateBookingRequest(
        @Schema(example = "1") @NotNull(message = "Raum fehlt.") Long roomId,
        @Schema(example = "2026-10-20T08:00:00Z") @NotNull(message = "Beginn fehlt.") Instant start,
        @Schema(example = "2026-10-20T09:00:00Z") @NotNull(message = "Ende fehlt.") Instant end,
        @Schema(description = "Gebäude, in dessen Netz sich das Gerät laut Standort-Pop-up befindet; leer = nicht "
                + "im MCI-Netz. Nur im Gebäude des Raums gilt die Gehzeit als Mindestvorlauf, sonst "
                + "booking.min-lead-minutes-remote.", example = "1")
        Long networkBuildingId) {
}
