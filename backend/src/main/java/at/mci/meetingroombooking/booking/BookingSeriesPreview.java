package at.mci.meetingroombooking.booking;

import io.swagger.v3.oas.annotations.media.Schema;
import java.time.LocalDate;
import java.util.List;

@Schema(description = "Vorschau einer Serie (INT-93): jeder Termin des Plans mit Status, nichts ist gebucht")
public record BookingSeriesPreview(
        @Schema(example = "1") Long roomId,
        @Schema(example = "I-0.12 Besprechung") String roomName,
        @Schema(example = "WEEKLY") SeriesRhythm rhythm,
        @Schema(example = "2026-12-01") LocalDate until,
        @Schema(description = "Jeder Termin des Plans, nach number") List<SeriesOccurrencePreview> occurrences) {
}
