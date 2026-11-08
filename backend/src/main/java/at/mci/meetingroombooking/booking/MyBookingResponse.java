package at.mci.meetingroombooking.booking;

import at.mci.meetingroombooking.facility.AccessType;
import com.fasterxml.jackson.annotation.JsonInclude;
import io.swagger.v3.oas.annotations.media.Schema;
import java.time.Instant;

@Schema(description = "Eigene Buchung mit Raum und Zutrittsinformation; Zeiten in UTC")
public record MyBookingResponse(
        @Schema(example = "42") Long id,
        @Schema(example = "1") Long roomId,
        @Schema(example = "1.04 Besprechung") String roomName,
        @Schema(example = "1. Obergeschoss") String floorName,
        @Schema(example = "MCI I") String buildingName,
        @Schema(description = "Gehzeit vom Haupteingang in Minuten", example = "5") int walkMinutes,
        @Schema(example = "2026-10-20T08:00:00Z") Instant start,
        @Schema(description = "Beim vorzeitigen Auschecken der Zeitpunkt des Auscheckens",
                example = "2026-10-20T09:00:00Z") Instant end,
        @Schema(description = "Gespeicherter Status; RESERVED mit abgelaufener checkinDeadline gilt als freigegeben, "
                + "auch wenn der Freigabe-Job noch nicht gelaufen ist", example = "RESERVED") BookingStatus status,
        @Schema(example = "2026-10-20T08:05:00Z") Instant checkinDeadline,
        @JsonInclude(JsonInclude.Include.NON_NULL) Instant checkedInAt,
        Access access,
        @Schema(description = "Serie, zu der die Buchung gehört (INT-93); fehlt bei einer einzelnen Buchung")
        @JsonInclude(JsonInclude.Include.NON_NULL) BookingSeriesRef series) {

    @Schema(description = "Zutritt je Zugangsart des Raums")
    public record Access(
            @Schema(example = "KEYBOX") AccessType type,
            @Schema(description = "Boxcode des Raums (KEYBOX, 4 Ziffern) bzw. Tür-PIN der Buchung (DIGITAL, "
                    + "6 Ziffern); nur solange die Buchung aktiv ist", example = "4711")
            @JsonInclude(JsonInclude.Include.NON_NULL) String code,
            @Schema(description = "Abholhinweis für den Schlüssel (KEYBOX)", example = "Box links neben Raum 1.04")
            @JsonInclude(JsonInclude.Include.NON_NULL) String keyPickupInfo) {
    }
}
