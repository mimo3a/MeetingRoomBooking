package at.mci.meetingroombooking.facility;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

@Schema(description = "Tag anlegen oder umbenennen; vom Admin angelegte Tags sind nie vordefiniert")
public record TagRequest(
        @Schema(example = "Flipchart") @NotBlank(message = "Name fehlt.")
        @Size(max = 50, message = "Höchstens 50 Zeichen.") String name) {
}
