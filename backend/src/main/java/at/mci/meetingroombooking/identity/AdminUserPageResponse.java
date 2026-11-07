package at.mci.meetingroombooking.identity;

import io.swagger.v3.oas.annotations.media.Schema;
import java.util.List;

@Schema(description = "Seite der Nutzerliste mit Gesamtzahl der Treffer")
public record AdminUserPageResponse(
        List<AdminUserResponse> content,
        @Schema(description = "Seitennummer, beginnt bei 0", example = "0") int page,
        @Schema(description = "Angefragte Seitengröße", example = "20") int size,
        @Schema(description = "Treffer über alle Seiten", example = "5") long totalElements,
        @Schema(example = "1") int totalPages) {
}
