package at.mci.meetingroombooking.booking;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotNull;
import java.time.Instant;
import java.time.LocalDate;

@Schema(description = "Neue Serie (INT-93): erster Termin in UTC auf dem 15-Minuten-Raster, Rhythmus und Enddatum. "
        + "Alle Termine haben die Wanduhrzeit des ersten in Wien, auch über die Zeitumstellung.")
public record BookingSeriesRequest(
        @Schema(example = "1") @NotNull(message = "Raum fehlt.") Long roomId,
        @Schema(description = "Beginn des ersten Termins (UTC, auf der Viertelstunde)", example = "2026-11-10T09:00:00Z")
        @NotNull(message = "Beginn fehlt.") Instant start,
        @Schema(description = "Ende des ersten Termins (UTC); alle Termine dauern so lange",
                example = "2026-11-10T10:00:00Z")
        @NotNull(message = "Ende fehlt.") Instant end,
        @Schema(description = "WEEKLY = jede Woche, BIWEEKLY = alle 2 Wochen, am Wochentag des ersten Termins",
                example = "WEEKLY")
        @NotNull(message = "Rhythmus fehlt.") SeriesRhythm rhythm,
        @Schema(description = "Letzter möglicher Tag (Kalendertag in Wien, einschließlich), höchstens "
                + "booking.series-max-weeks Wochen ab dem ersten Termin (16 Wochen: erster Tag + 111 Tage)",
                example = "2026-12-01")
        @NotNull(message = "Enddatum fehlt.") LocalDate until) {
}
