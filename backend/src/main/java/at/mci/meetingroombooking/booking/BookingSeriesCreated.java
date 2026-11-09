package at.mci.meetingroombooking.booking;

import io.swagger.v3.oas.annotations.media.Schema;
import java.util.List;

@Schema(description = "Angelegte Serie (INT-93) und die Termine, die beim Anlegen nicht frei waren")
public record BookingSeriesCreated(
        BookingSeriesResponse series,
        @Schema(description = "Nicht gebuchte Termine mit Grund, ohne alternatives, nach number; leer, wenn alle "
                + "gebucht sind") List<SeriesOccurrencePreview> skipped) {
}
