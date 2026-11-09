package at.mci.meetingroombooking.booking;

import com.fasterxml.jackson.annotation.JsonInclude;
import io.swagger.v3.oas.annotations.media.Schema;
import java.time.Instant;

@Schema(description = "Buchung in der Admin-Übersicht, ohne PIN und Boxcode; Zeiten in UTC")
public record AdminBookingResponse(
        @Schema(example = "42") Long id,
        @Schema(example = "1") Long roomId,
        @Schema(example = "1.04 Besprechung") String roomName,
        @Schema(example = "MCI I") String buildingName,
        @Schema(description = "Leer nach der Anonymisierung", example = "7") Long userId,
        @Schema(example = "Uwe User") String userName,
        @Schema(example = "uwe@mci.edu") String userEmail,
        @Schema(example = "2026-10-20T08:00:00Z") Instant start,
        @Schema(example = "2026-10-20T09:00:00Z") Instant end,
        @Schema(example = "CHECKED_IN") BookingStatus status,
        @Schema(example = "2026-10-20T08:05:00Z") Instant checkinDeadline,
        @JsonInclude(JsonInclude.Include.NON_NULL) Instant checkedInAt,
        @JsonInclude(JsonInclude.Include.NON_NULL) CheckinSource checkinSource,
        Instant createdAt,
        @Schema(description = "Serie, zu der die Buchung gehört (INT-93); fehlt bei einer einzelnen Buchung",
                example = "7")
        @JsonInclude(JsonInclude.Include.NON_NULL) Long seriesId) {
}
