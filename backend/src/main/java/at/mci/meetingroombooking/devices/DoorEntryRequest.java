package at.mci.meetingroombooking.devices;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;

/**
 * PIN-Eingabe an der Tür eines Raums im Türsystem-Simulator (INT-36). Wie an einem Tastenfeld gehen nur Ziffern;
 * ob der PIN stimmt, entscheidet das Türsystem (falsche Länge = PIN ungültig, kein 400).
 */
@Schema(description = "PIN-Eingabe an der Tür (Simulation)")
public record DoorEntryRequest(
        @Schema(example = "3") @NotNull(message = "Raum fehlt.") Long roomId,
        @Schema(description = "Tür-PIN der Buchung, im Projekt 6 Ziffern", example = "123456")
        @NotNull(message = "PIN fehlt.")
        @Pattern(regexp = "\\d{1,12}", message = "Der PIN besteht nur aus Ziffern.") String pin) {
}
