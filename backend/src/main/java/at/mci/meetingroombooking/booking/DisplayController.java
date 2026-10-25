package at.mci.meetingroombooking.booking;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Türanzeige für ein Tablet an der Tür (Kiosk-Seite {@code /display/{roomId}} im Frontend). Öffentlich, ohne
 * Anmeldung (siehe {@code SecurityConfig}), nur lesend und ohne Personendaten.
 */
@RestController
@RequestMapping("/api/v1/display")
@Tag(name = "Türanzeige")
public class DisplayController {

    private final DisplayService displayService;

    public DisplayController(DisplayService displayService) {
        this.displayService = displayService;
    }

    @GetMapping("/rooms/{id}")
    @Operation(summary = "Türanzeige eines Raums: Status jetzt, laufende und nächste Buchung, Belegung von heute",
            description = "Öffentlich und ohne Anmeldung, für ein Tablet an der Tür. Enthält keine Personendaten "
                    + "(keine Nutzer, keine Buchungs-IDs, keinen PIN oder Boxcode). Der Status ist derselbe wie in "
                    + "der Raumsuche, Öffnungszeiten und Tage wie in der Timeline (Europe/Vienna). Zeiten in UTC.",
            responses = {
                    @ApiResponse(responseCode = "200", description = "Raum gefunden"),
                    @ApiResponse(responseCode = "404",
                            description = "Raum existiert nicht, ist deaktiviert oder sein Gebäude ist deaktiviert")})
    public DisplayRoomResponse room(@Parameter(description = "ID des Raums", example = "11") @PathVariable Long id) {
        return displayService.forRoom(id);
    }
}
