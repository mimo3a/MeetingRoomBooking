package at.mci.meetingroombooking.devices;

import io.swagger.v3.oas.annotations.media.Schema;
import java.time.Instant;

@Schema(description = "Eintrag im Geräte-Ereignislog: ein bestätigt gesendeter Befehl")
public record DeviceEventResponse(
        @Schema(example = "42") Long id,
        @Schema(example = "3") Long roomId,
        @Schema(example = "I-1.04 Meeting") String roomName,
        @Schema(example = "DOOR") Device device,
        @Schema(description = "UNLOCK/LOCK (Tür), ON/OFF (Licht, Lüftung)", example = "UNLOCK") String action,
        @Schema(example = "SYSTEM") Actor actor,
        Instant at) {

    static DeviceEventResponse of(DeviceEvent event) {
        return new DeviceEventResponse(event.getId(), event.getRoom().getId(), event.getRoom().getName(),
                event.getDevice(), event.getAction(), event.getActor(), event.getAt());
    }
}
