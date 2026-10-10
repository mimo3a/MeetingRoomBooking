package at.mci.meetingroombooking.facility;

import io.swagger.v3.oas.annotations.media.Schema;

@Schema(description = "Ausstattungsmerkmal eines Raums")
public record TagResponse(
        @Schema(example = "3") Long id,
        @Schema(example = "Beamer") String name,
        @Schema(description = "Teil des Kernsets, nicht löschbar", example = "true") boolean predefined) {

    static TagResponse of(Tag tag) {
        return new TagResponse(tag.getId(), tag.getName(), tag.isPredefined());
    }
}
