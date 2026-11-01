package at.mci.meetingroombooking.devices;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.ProblemDetail;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Türsystem-Simulator (INT-36), nur ADMIN ({@code /api/v1/admin/**}). Das Ereignislog des Raums kommt aus
 * {@code GET /api/v1/admin/devices/events?room=…} ({@link AdminDeviceController}).
 */
@RestController
@RequestMapping("/api/v1/admin/simulator")
@Tag(name = "Admin: Türsystem-Simulator")
@SecurityRequirement(name = "bearer")
public class AdminDoorSimulatorController {

    private final DoorSimulatorService simulator;

    AdminDoorSimulatorController(DoorSimulatorService simulator) {
        this.simulator = simulator;
    }

    @PostMapping("/door-entry")
    @Operation(summary = "PIN an der Tür eines Raums eingeben (Simulation)",
            description = "Spielt eine PIN-Eingabe am Türsystem eines DIGITAL-Raums nach. Gültiger PIN einer "
                    + "Buchung des Raums im Check-in-Fenster [Beginn, Frist): Check-in mit Quelle DOOR_SYSTEM; schon "
                    + "eingecheckt: die Tür öffnet erneut. Jede Eingabe an einer Tür steht im Ereignislog "
                    + "(PIN_ACCEPTED bzw. PIN_REJECTED). Nur mit devices.door-simulator.enabled=true (Standard). "
                    + "Fehler als Problem Details mit code.",
            responses = {
                    @ApiResponse(responseCode = "200", description = "Tür öffnet: eingecheckt oder schon eingecheckt"),
                    @ApiResponse(responseCode = "400", description = "Raum oder PIN fehlt, PIN nicht nur aus Ziffern "
                            + "(errors)"),
                    @ApiResponse(responseCode = "404", description = "Raum unbekannt (ROOM_NOT_FOUND) oder Simulator "
                            + "ausgeschaltet (SIMULATOR_DISABLED)"),
                    @ApiResponse(responseCode = "409", description = "Raum ohne Türsystem (NO_DOOR_SYSTEM) oder "
                            + "PIN einer Buchung, die noch nicht begonnen hat (CHECKIN_NOT_OPEN)"),
                    @ApiResponse(responseCode = "410", description = "Check-in-Frist abgelaufen (CHECKIN_EXPIRED), "
                            + "auch wenn die Buchung schon freigegeben ist, solange ihr Zeitraum läuft"),
                    @ApiResponse(responseCode = "422", description = "PIN ungültig (PIN_INVALID): falsch, oder die "
                            + "Buchung ist storniert oder beendet (freigegeben nur, wenn ihr Zeitraum schon vorbei ist)")})
    public DoorEntryResponse doorEntry(@Valid @RequestBody DoorEntryRequest request) {
        return simulator.enter(request.roomId(), request.pin());
    }

    @ExceptionHandler(DoorEntryRejectedException.class)
    ProblemDetail rejected(DoorEntryRejectedException ex) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(ex.getCode().status, ex.getMessage());
        problem.setTitle(ex.getCode().title);
        problem.setProperty("code", ex.getCode().name());
        return problem;
    }
}
