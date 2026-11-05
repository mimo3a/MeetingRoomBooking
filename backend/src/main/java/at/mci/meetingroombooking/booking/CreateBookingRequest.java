package at.mci.meetingroombooking.booking;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotNull;
import java.time.Instant;

@Schema(description = "Neue Buchung; Zeiten in UTC, Beginn auf dem 15-Minuten-Raster")
public record CreateBookingRequest(
        @Schema(example = "1") @NotNull(message = "Raum fehlt.") Long roomId,
        @Schema(example = "2026-10-20T08:00:00Z") @NotNull(message = "Beginn fehlt.") Instant start,
        @Schema(example = "2026-10-20T09:00:00Z") @NotNull(message = "Ende fehlt.") Instant end,
        // Veraltet seit INT-29 (05.11.2026): Der Standort kommt als Header X-Simulated-Location. Das Feld bleibt
        // nur, damit ältere Aufrufer (Integrationstests von INT-24) weiter gehen; später entfernen (TASKS.md, INT-29)
        @Schema(deprecated = true, description = "Veraltet, nur Simulation: Gebäude, in dessen Netz das Gerät ist; "
                + "leer = nicht im MCI-Netz. Zählt nur, wenn der Header X-Simulated-Location fehlt (der Header hat "
                + "Vorrang). Nur im Gebäude des Raums gilt die Gehzeit als Mindestvorlauf, sonst "
                + "booking.min-lead-minutes-remote. Im echten Betrieb bestimmt das Backend den Standort selbst.",
                example = "1")
        Long networkBuildingId) {
}
