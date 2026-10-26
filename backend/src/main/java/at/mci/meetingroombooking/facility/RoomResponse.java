package at.mci.meetingroombooking.facility;

import at.mci.meetingroombooking.roomstate.RoomState;
import com.fasterxml.jackson.annotation.JsonInclude;
import io.swagger.v3.oas.annotations.media.Schema;
import java.util.List;

/** Raum mit Stockwerk, Gebäude, Tags und abweichenden Öffnungszeiten. */
@Schema(description = "Raum mit Ausstattung, Zugangsart und Lage")
public record RoomResponse(
        @Schema(example = "7") Long id,
        @Schema(example = "Seminarraum 4.12") String name,
        @Schema(example = "1") Long buildingId,
        @Schema(example = "MCI IV") String buildingName,
        @Schema(example = "2") Long floorId,
        @Schema(example = "4") int floorLevel,
        @Schema(example = "4. OG") String floorName,
        @Schema(example = "12") int seats,
        @Schema(example = "1") int doors,
        @Schema(example = "SCREEN") DisplayType displayType,
        @Schema(example = "true") boolean hasVentilation,
        @Schema(example = "false") boolean hasShading,
        @Schema(example = "S") Orientation orientation,
        @Schema(example = "true") boolean accessible,
        @Schema(example = "5") int walkMinutes,
        @Schema(example = "KEYBOX") AccessType accessType,
        @Schema(example = "true") boolean studentBookable,
        @Schema(example = "Schlüsselbox links neben der Tür") String keyPickupInfo,
        @Schema(description = "Code der Schlüsselbox; nur in Admin-Antworten enthalten", example = "4711")
        @JsonInclude(JsonInclude.Include.NON_NULL) String keyboxPin,
        @Schema(example = "true") boolean active,
        List<TagResponse> tags,
        @Schema(description = "Abweichende Öffnungszeiten des Raums; leer = Öffnungszeiten des Gebäudes gelten")
        List<OpeningHoursDto> openingHours,
        @Schema(description = "Aktueller, berechneter Status; nicht in Admin-Antworten enthalten", example = "FREE")
        @JsonInclude(JsonInclude.Include.NON_NULL) RoomState status,
        @Schema(description = "Buchung, die den Raum gerade reserviert oder belegt („belegt bis …“); fehlt bei "
                + "FREE und in Admin-Antworten")
        @JsonInclude(JsonInclude.Include.NON_NULL) CurrentBooking currentBooking,
        @Schema(description = "Nächste Buchung nach jetzt; fehlt, wenn keine ansteht, und in Admin-Antworten")
        @JsonInclude(JsonInclude.Include.NON_NULL) NextBooking nextBooking) {
}
