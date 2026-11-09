package at.mci.meetingroombooking.devices;

import at.mci.meetingroombooking.booking.CheckinSource;
import io.swagger.v3.oas.annotations.media.Schema;
import java.time.Instant;

/**
 * Angenommene PIN-Eingabe im Türsystem-Simulator (INT-36): die Tür öffnet. Nennt die Buchung so, wie Admins sie in
 * „Alle Buchungen“ sehen (Name der Person, Zeiten, Check-in), ohne PIN und ohne E-Mail.
 */
@Schema(description = "Angenommene PIN-Eingabe an der Tür (Simulation); Zeiten in UTC")
public record DoorEntryResponse(
        @Schema(description = "CHECKED_IN: eingecheckt mit Quelle DOOR_SYSTEM; OPENED: war schon eingecheckt, "
                + "die Tür öffnet erneut", allowableValues = {"CHECKED_IN", "OPENED"}, example = "CHECKED_IN")
        DoorEntryResult result,
        @Schema(example = "3") long roomId,
        @Schema(example = "I-0.12 Besprechung") String roomName,
        @Schema(example = "42") long bookingId,
        @Schema(description = "Buchende Person; leer nach der Anonymisierung", example = "Lena Lehrende")
        String userName,
        @Schema(example = "2026-11-02T09:00:00Z") Instant start,
        @Schema(example = "2026-11-02T10:00:00Z") Instant end,
        @Schema(description = "Zeitpunkt des Check-ins", example = "2026-11-02T09:01:12Z") Instant checkedInAt,
        @Schema(description = "Woher der Check-in kam; bei OPENED evtl. APP", example = "DOOR_SYSTEM")
        CheckinSource checkinSource) {

    static DoorEntryResponse of(DoorEntryResult result, DeviceBookingQueries.DoorEntryBooking booking) {
        return new DoorEntryResponse(result, booking.roomId(), booking.roomName(), booking.bookingId(),
                booking.userName(), booking.start(), booking.end(), booking.checkedInAt(),
                booking.checkinSource() == null ? null : CheckinSource.valueOf(booking.checkinSource()));
    }
}
