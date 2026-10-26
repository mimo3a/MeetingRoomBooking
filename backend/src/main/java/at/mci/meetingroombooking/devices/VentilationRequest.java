package at.mci.meetingroombooking.devices;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotNull;

@Schema(description = "Lüftung manuell ein- oder ausschalten")
public record VentilationRequest(@Schema(example = "false") @NotNull(message = "on fehlt.") Boolean on) {
}
