package at.mci.meetingroombooking.facility;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.util.List;

@Schema(description = "Gebäude anlegen oder vollständig ersetzen (PUT)")
public record BuildingRequest(
        @Schema(example = "MCI IV") @NotBlank(message = "Name fehlt.")
        @Size(max = 100, message = "Höchstens 100 Zeichen.") String name,
        @Schema(example = "Maximilianstraße 2, 6020 Innsbruck")
        @Size(max = 255, message = "Höchstens 255 Zeichen.") String address,
        @Schema(description = "Fehlt der Wert, ist das Gebäude aktiv", example = "true", defaultValue = "true")
        Boolean active,
        @Schema(description = "Ersetzt alle Öffnungszeiten des Gebäudes; leer = immer geschlossen")
        List<@Valid OpeningHoursDto> openingHours) {
}
