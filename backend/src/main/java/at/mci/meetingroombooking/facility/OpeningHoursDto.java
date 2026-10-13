package at.mci.meetingroombooking.facility;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotNull;
import java.time.DayOfWeek;
import java.time.LocalTime;

@Schema(description = "Öffnungszeit an einem Wochentag; kein Eintrag für einen Tag = geschlossen")
public record OpeningHoursDto(
        @Schema(example = "MONDAY") @NotNull(message = "Wochentag fehlt.") DayOfWeek weekday,
        @Schema(type = "string", format = "time", example = "07:00") @NotNull(message = "Beginn fehlt.") LocalTime open,
        @Schema(type = "string", format = "time", example = "22:00") @NotNull(message = "Ende fehlt.") LocalTime close) {
}
