package at.mci.meetingroombooking.facility;

import io.swagger.v3.oas.annotations.media.Schema;
import java.util.List;

@Schema(description = "Gebäude mit Stockwerken und Öffnungszeiten")
public record BuildingResponse(
        @Schema(example = "1") Long id,
        @Schema(example = "MCI IV") String name,
        @Schema(example = "Maximilianstraße 2, 6020 Innsbruck") String address,
        @Schema(example = "true") boolean active,
        List<FloorResponse> floors,
        List<OpeningHoursDto> openingHours) {
}
