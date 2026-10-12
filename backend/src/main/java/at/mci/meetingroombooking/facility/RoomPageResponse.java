package at.mci.meetingroombooking.facility;

import io.swagger.v3.oas.annotations.media.Schema;
import java.util.List;

/** Eine Seite der Raumsuche. */
@Schema(description = "Seite der Raumsuche mit Gesamtzahl der Treffer")
public record RoomPageResponse(
        List<RoomResponse> content,
        @Schema(description = "Seitennummer, beginnt bei 0", example = "0") int page,
        @Schema(description = "Angefragte Seitengröße", example = "20") int size,
        @Schema(description = "Treffer über alle Seiten", example = "15") long totalElements,
        @Schema(example = "1") int totalPages) {
}
