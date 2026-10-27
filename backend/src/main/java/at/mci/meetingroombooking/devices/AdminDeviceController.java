package at.mci.meetingroombooking.devices;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** Geräte-Ereignislog, nur ADMIN ({@code /api/v1/admin/**}). */
@RestController
@RequestMapping("/api/v1/admin/devices")
@Tag(name = "Admin: Geräte")
@SecurityRequirement(name = "bearer")
public class AdminDeviceController {

    private final DeviceService deviceService;

    public AdminDeviceController(DeviceService deviceService) {
        this.deviceService = deviceService;
    }

    @GetMapping("/events")
    @Operation(summary = "Ereignislog der Geräte, neueste zuerst",
            description = "Jeder bestätigt gesendete Befehl mit Gerät, Aktion und Auslöser (SYSTEM oder USER).",
            responses = {
                    @ApiResponse(responseCode = "200", description = "Seite, ggf. leer"),
                    @ApiResponse(responseCode = "400", description = "Ungültige Parameter, Details in errors")})
    public DeviceEventPageResponse events(
            @Parameter(description = "Raum-ID") @RequestParam(required = false) Long room,
            @Parameter(description = "Seitennummer ab 0") @RequestParam(defaultValue = "0") int page,
            @Parameter(description = "Seitengröße, höchstens 100") @RequestParam(defaultValue = "20") int size) {
        return deviceService.events(room, page, size);
    }
}
