package at.mci.meetingroombooking.devices;

import io.swagger.v3.oas.annotations.media.Schema;
import java.util.List;

@Schema(description = "Seite des Geräte-Ereignislogs, neueste zuerst")
public record DeviceEventPageResponse(
        List<DeviceEventResponse> content,
        @Schema(description = "Seitennummer, beginnt bei 0", example = "0") int page,
        @Schema(description = "Angefragte Seitengröße", example = "20") int size,
        @Schema(description = "Treffer über alle Seiten", example = "120") long totalElements,
        @Schema(example = "6") int totalPages) {
}
