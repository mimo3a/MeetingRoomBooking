package at.mci.meetingroombooking.booking;

import io.swagger.v3.oas.annotations.media.Schema;
import java.util.List;

@Schema(description = "Seite der Admin-Buchungsliste mit Gesamtzahl der Treffer")
public record AdminBookingPageResponse(
        List<AdminBookingResponse> content,
        @Schema(description = "Seitennummer, beginnt bei 0", example = "0") int page,
        @Schema(description = "Angefragte Seitengröße", example = "20") int size,
        @Schema(description = "Treffer über alle Seiten", example = "57") long totalElements,
        @Schema(example = "3") int totalPages) {
}
