package at.mci.meetingroombooking.booking;

import io.swagger.v3.oas.annotations.media.Schema;
import java.util.List;

@Schema(description = "Ergebnis von DELETE /booking-series/{id} (INT-93)")
public record BookingSeriesCancelResponse(
        @Schema(description = "In diesem Aufruf stornierte Buchungen, nach Beginn; leer, wenn nichts mehr zu "
                + "stornieren war", example = "[813, 815, 816]") List<Long> cancelledBookingIds,
        @Schema(description = "Die Serie nach dem Stornieren") BookingSeriesResponse series) {
}
