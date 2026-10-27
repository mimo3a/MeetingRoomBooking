package at.mci.meetingroombooking.devices;

import io.swagger.v3.oas.annotations.media.Schema;
import java.time.Instant;

/** Zustand eines Geräts; Tür: {@code on = true} heißt entriegelt. */
@Schema(description = "Soll- und Ist-Zustand eines Geräts")
public record DeviceStateResponse(
        @Schema(example = "VENTILATION") Device device,
        @Schema(description = "Soll-Zustand (Tür: true = entriegelt)", example = "true") boolean on,
        @Schema(description = "SYSTEM (Buchungslage) oder USER (manuelle Übersteuerung)", example = "SYSTEM")
        Actor changedBy,
        @Schema(description = "Befehl noch nicht bestätigt gesendet; wird wiederholt", example = "false")
        boolean pending,
        @Schema(description = "Zustand laut Gerät; null = keine Rückmeldung", example = "true") Boolean reported,
        @Schema(description = "Lüftung: Nachlauf endet zu diesem Zeitpunkt (UTC)") Instant offAt) {

    static DeviceStateResponse of(Device device, RoomDeviceState state) {
        if (state == null) {
            return new DeviceStateResponse(device, false, Actor.SYSTEM, false, null, null);
        }
        return new DeviceStateResponse(device, state.isDesired(), state.getDesiredBy(), state.isPending(),
                state.getReported(), state.getOffAt());
    }
}
