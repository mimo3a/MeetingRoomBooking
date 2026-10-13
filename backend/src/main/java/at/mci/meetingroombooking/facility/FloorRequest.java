package at.mci.meetingroombooking.facility;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

@Schema(description = "Stockwerk anlegen oder ändern")
public record FloorRequest(
        @Schema(description = "Gebäude; kann nach dem Anlegen nicht mehr geändert werden", example = "1")
        @NotNull(message = "Gebäude fehlt.") Long buildingId,
        @Schema(description = "Ebene, 0 = Erdgeschoss, negativ = Untergeschoss", example = "4")
        @NotNull(message = "Ebene fehlt.") @Min(value = -10, message = "Ebene zu niedrig.")
        @Max(value = 100, message = "Ebene zu hoch.") Integer level,
        @Schema(example = "4. OG") @Size(max = 100, message = "Höchstens 100 Zeichen.") String name) {
}
