package at.mci.meetingroombooking.booking;

import com.fasterxml.jackson.annotation.JsonInclude;
import io.swagger.v3.oas.annotations.media.Schema;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

@Schema(description = "Serie mit jedem Termin des Plans (INT-93); Zeiten in UTC")
public record BookingSeriesResponse(
        @Schema(example = "7") Long id,
        @Schema(example = "1") Long roomId,
        @Schema(example = "I-0.12 Besprechung") String roomName,
        @Schema(example = "MCI I") String buildingName,
        @Schema(description = "Leer nach der Anonymisierung", example = "2", nullable = true) Long userId,
        @Schema(description = "Leer nach der Anonymisierung", example = "Lena Lehrende", nullable = true)
        String userName,
        @Schema(example = "WEEKLY") SeriesRhythm rhythm,
        @Schema(description = "Beginn des ersten Termins laut Plan", example = "2026-11-10T09:00:00Z") Instant start,
        @Schema(description = "Ende des ersten Termins laut Plan", example = "2026-11-10T10:00:00Z") Instant end,
        @Schema(description = "Enddatum (Kalendertag in Wien, einschließlich)", example = "2026-12-01")
        LocalDate until,
        @Schema(example = "ACTIVE") SeriesStatus status,
        @Schema(example = "2026-11-09T08:51:12Z") Instant createdAt,
        @Schema(description = "Wann die Serie storniert wurde; fehlt bei ACTIVE", example = "2026-11-24T09:05:30Z")
        @JsonInclude(JsonInclude.Include.NON_NULL) Instant endedAt,
        @Schema(description = "Termine, die jetzt aktiv sind (RESERVED mit laufender Frist oder CHECKED_IN, vor dem "
                + "Ende)", example = "2") int remaining,
        @Schema(description = "Jeder Termin des Plans, nach number") List<SeriesOccurrence> occurrences) {
}
