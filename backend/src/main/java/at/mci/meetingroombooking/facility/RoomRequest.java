package at.mci.meetingroombooking.facility;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.util.List;

/**
 * Raum anlegen oder vollständig ersetzen (PUT). Nicht gesetzte optionale Felder bekommen den Standardwert.
 */
@Schema(description = "Raum anlegen oder vollständig ersetzen (PUT)")
public record RoomRequest(
        @Schema(example = "2") @NotNull(message = "Stockwerk fehlt.") Long floorId,
        @Schema(example = "Seminarraum 4.12") @NotBlank(message = "Name fehlt.")
        @Size(max = 100, message = "Höchstens 100 Zeichen.") String name,
        @Schema(example = "12") @NotNull(message = "Sitzplätze fehlen.")
        @Min(value = 1, message = "Mindestens 1 Sitzplatz.") @Max(value = 1000, message = "Höchstens 1000 Sitzplätze.")
        Integer seats,
        @Schema(example = "1", defaultValue = "1") @Min(value = 1, message = "Mindestens 1 Tür.")
        @Max(value = 20, message = "Höchstens 20 Türen.") Integer doors,
        @Schema(example = "SCREEN", defaultValue = "NONE") DisplayType displayType,
        @Schema(example = "true") boolean hasVentilation,
        @Schema(example = "false") boolean hasShading,
        @Schema(description = "Himmelsrichtung der Fensterseite", example = "S") Orientation orientation,
        @Schema(description = "barrierefrei erreichbar", example = "true") boolean accessible,
        @Schema(description = "Gehzeit vom Haupteingang in Minuten", example = "5", defaultValue = "0")
        @Min(value = 0, message = "Gehzeit darf nicht negativ sein.")
        @Max(value = 120, message = "Höchstens 120 Minuten.") Integer walkMinutes,
        @Schema(example = "KEYBOX") @NotNull(message = "Zugangsart fehlt.") AccessType accessType,
        @Schema(description = "Students dürfen den Raum buchen", example = "true") boolean studentBookable,
        @Schema(example = "Schlüsselbox links neben der Tür")
        @Size(max = 2000, message = "Höchstens 2000 Zeichen.") String keyPickupInfo,
        // Genau 4 Ziffern (Entscheidung INT-35, 28.10.2026)
        @Schema(description = "Code, der gerade an der Schlüsselbox eingestellt ist (4 Ziffern), nur bei Zugangsart "
                + "KEYBOX; nach dem Umstellen der Box hier neu eintragen. Wird AES-GCM-verschlüsselt gespeichert",
                example = "4711")
        @Pattern(regexp = "\\d{4}", message = "Boxcode muss aus 4 Ziffern bestehen.") String keyboxPin,
        @Schema(description = "Fehlt der Wert, ist der Raum aktiv", example = "true", defaultValue = "true")
        Boolean active,
        @Schema(description = "Abweichende Öffnungszeiten des Raums; leer = Öffnungszeiten des Gebäudes gelten")
        List<@Valid OpeningHoursDto> openingHours,
        @Schema(description = "IDs der Tags des Raums; ersetzt die bisherige Zuordnung, leer = keine Tags",
                example = "[1, 3]")
        List<@NotNull(message = "Tag-ID fehlt.") Long> tagIds) {
}
