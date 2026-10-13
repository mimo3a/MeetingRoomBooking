package at.mci.meetingroombooking.facility;

import io.swagger.v3.oas.annotations.media.Schema;

@Schema(description = "Stockwerk eines Gebäudes")
public record FloorResponse(
        @Schema(example = "2") Long id,
        @Schema(example = "1") Long buildingId,
        @Schema(example = "4") int level,
        @Schema(example = "4. OG") String name) {

    /** Erwartet ein Stockwerk mit geladenem Gebäude. */
    static FloorResponse of(Floor floor) {
        return new FloorResponse(floor.getId(), floor.getBuilding().getId(), floor.getLevel(), floor.getName());
    }
}
