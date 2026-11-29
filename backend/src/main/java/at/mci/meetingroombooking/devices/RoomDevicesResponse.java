package at.mci.meetingroombooking.devices;

import io.swagger.v3.oas.annotations.media.Schema;
import java.util.List;

@Schema(description = "Geräte eines Raums")
public record RoomDevicesResponse(
        @Schema(example = "3") Long roomId,
        @Schema(description = "Nur DIGITAL-Räume haben eine Gerätesteuerung; sonst ist devices leer", example = "true")
        boolean controlled,
        @Schema(description = "Die angemeldete Person darf die Lüftung gerade übersteuern (eigene eingecheckte "
                + "Buchung läuft)", example = "false")
        boolean ventilationOverridable,
        @Schema(description = "Die angemeldete Person darf das Licht gerade schalten (eigene eingecheckte Buchung "
                + "läuft; INT-101)", example = "false")
        boolean lightOverridable,
        @Schema(description = "Tür, Licht, Lüftung") List<DeviceStateResponse> devices) {
}
