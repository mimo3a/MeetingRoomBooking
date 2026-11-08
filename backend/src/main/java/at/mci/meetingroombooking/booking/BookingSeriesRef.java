package at.mci.meetingroombooking.booking;

import io.swagger.v3.oas.annotations.media.Schema;

@Schema(description = "Serie, zu der eine Buchung gehört (INT-93); number und count aus dem Plan, übersprungene "
        + "Termine zählen mit")
public record BookingSeriesRef(
        @Schema(example = "7") Long id,
        @Schema(example = "WEEKLY") SeriesRhythm rhythm,
        @Schema(description = "Stelle des Termins im Plan, ab 1", example = "3") int number,
        @Schema(description = "Zahl der Termine im Plan", example = "16") int count,
        @Schema(description = "Status der Serie", example = "ACTIVE") SeriesStatus status) {

    /** Bezug einer Buchung auf ihre Serie, ohne weitere Abfrage; {@code null} bei einer einzelnen Buchung. */
    static BookingSeriesRef of(Booking booking) {
        BookingSeries series = booking.getSeries();
        if (series == null) {
            return null;
        }
        SeriesPlan plan = SeriesPlan.of(series);
        return new BookingSeriesRef(series.getId(), series.getRhythm(), plan.numberOf(booking.getStart()),
                plan.count(), series.getStatus());
    }
}
