package at.mci.meetingroombooking.devices;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotNull;

/** Licht oder Lüftung von Hand schalten (INT-38, Licht seit INT-101). */
@Schema(description = "Gerät manuell ein- oder ausschalten")
public record DeviceSwitchRequest(@Schema(example = "false") @NotNull(message = "on fehlt.") Boolean on) {
}
