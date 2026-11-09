package at.mci.meetingroombooking.booking;

import com.fasterxml.jackson.annotation.JsonInclude;
import io.swagger.v3.oas.annotations.media.Schema;
import java.time.Instant;

@Schema(description = "Buchung der angemeldeten Person; Zeiten in UTC")
public record BookingResponse(
        @Schema(example = "42") Long id,
        @Schema(example = "1") Long roomId,
        @Schema(example = "1.04 Besprechung") String roomName,
        @Schema(example = "2026-10-20T08:00:00Z") Instant start,
        @Schema(example = "2026-10-20T09:00:00Z") Instant end,
        @Schema(example = "RESERVED") BookingStatus status,
        @Schema(description = "Bis hierhin muss eingecheckt werden, sonst wird der Raum freigegeben",
                example = "2026-10-20T08:05:00Z") Instant checkinDeadline,
        @Schema(description = "Zeitpunkt des Check-ins; fehlt ohne Check-in", example = "2026-10-20T08:02:00Z")
        @JsonInclude(JsonInclude.Include.NON_NULL) Instant checkedInAt,
        @Schema(description = "Serie, zu der die Buchung gehört (INT-93); fehlt bei einer einzelnen Buchung",
                example = "7")
        @JsonInclude(JsonInclude.Include.NON_NULL) Long seriesId) {

    static BookingResponse of(Booking booking) {
        return new BookingResponse(booking.getId(), booking.getRoom().getId(), booking.getRoom().getName(),
                booking.getStart(), booking.getEnd(), booking.getStatus(), booking.getCheckinDeadline(),
                booking.getCheckedInAt(), booking.seriesId());
    }
}
