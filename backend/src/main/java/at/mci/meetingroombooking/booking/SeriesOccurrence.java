package at.mci.meetingroombooking.booking;

import io.swagger.v3.oas.annotations.media.Schema;
import java.time.Instant;

@Schema(description = "Ein Termin einer angelegten Serie; Zeiten in UTC")
public record SeriesOccurrence(
        @Schema(description = "Stelle im Plan, ab 1", example = "1") int number,
        @Schema(example = "2026-11-10T09:00:00Z") Instant start,
        @Schema(description = "Ende der Buchung (nach vorzeitigem Auschecken das neue Ende); ohne Buchung laut Plan",
                example = "2026-11-10T10:00:00Z") Instant end,
        @Schema(description = "Buchung des Termins; null, wenn er beim Anlegen nicht frei war", example = "812",
                nullable = true) Long bookingId,
        @Schema(description = "Gespeicherter Status der Buchung (RESERVED mit abgelaufener Frist gilt als "
                + "freigegeben); null ohne Buchung", example = "RESERVED", nullable = true) BookingStatus status) {
}
