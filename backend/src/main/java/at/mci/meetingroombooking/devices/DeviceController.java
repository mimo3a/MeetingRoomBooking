package at.mci.meetingroombooking.devices;

import at.mci.meetingroombooking.identity.AuthService;
import at.mci.meetingroombooking.identity.Role;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/rooms/{id}/devices")
@Tag(name = "Geräte")
@SecurityRequirement(name = "bearer")
public class DeviceController {

    private final DeviceService deviceService;

    public DeviceController(DeviceService deviceService) {
        this.deviceService = deviceService;
    }

    @GetMapping
    @Operation(summary = "Aktueller Zustand von Tür, Licht und Lüftung eines Raums",
            description = "Nur DIGITAL-Räume haben eine Gerätesteuerung. on ist der Soll-Zustand, reported der vom "
                    + "Gerät gemeldete Zustand (falls es Rückmeldung gibt), pending ein noch nicht bestätigter Befehl.",
            responses = {
                    @ApiResponse(responseCode = "200", description = "Gerätezustand"),
                    @ApiResponse(responseCode = "404", description = "Raum existiert nicht, ist deaktiviert oder für Students nicht freigegeben")})
    public RoomDevicesResponse devices(@PathVariable Long id, @AuthenticationPrincipal Jwt jwt) {
        return deviceService.state(id, userId(jwt), isStudent(jwt));
    }

    @PostMapping("/ventilation")
    @Operation(summary = "Lüftung manuell übersteuern",
            description = "Nur die buchende Person während ihrer eingecheckten Buchung. Gilt bis zum Ende der "
                    + "Nutzung; danach schaltet das System die Lüftung nach dem Nachlauf aus. Der Befehl wird "
                    + "asynchron gesendet (pending).",
            responses = {
                    @ApiResponse(responseCode = "200", description = "Neuer Soll-Zustand"),
                    @ApiResponse(responseCode = "403", description = "Eingecheckt hat eine andere Person"),
                    @ApiResponse(responseCode = "404", description = "Raum existiert nicht oder ist nicht sichtbar"),
                    @ApiResponse(responseCode = "409", description = "Keine Gerätesteuerung oder keine eingecheckte Buchung")})
    public RoomDevicesResponse ventilation(@PathVariable Long id, @Valid @RequestBody DeviceSwitchRequest request,
            @AuthenticationPrincipal Jwt jwt) {
        return deviceService.override(id, userId(jwt), isStudent(jwt), Device.VENTILATION, request.on());
    }

    @PostMapping("/light")
    @Operation(summary = "Licht manuell schalten",
            description = "Nur die buchende Person während ihrer eingecheckten Buchung. Gilt bis zum Ende der "
                    + "Nutzung; danach schaltet das System das Licht sofort aus. Der Befehl wird asynchron "
                    + "gesendet (pending).",
            responses = {
                    @ApiResponse(responseCode = "200", description = "Neuer Soll-Zustand"),
                    @ApiResponse(responseCode = "403", description = "Eingecheckt hat eine andere Person"),
                    @ApiResponse(responseCode = "404", description = "Raum existiert nicht oder ist nicht sichtbar"),
                    @ApiResponse(responseCode = "409", description = "Keine Gerätesteuerung oder keine eingecheckte Buchung")})
    public RoomDevicesResponse light(@PathVariable Long id, @Valid @RequestBody DeviceSwitchRequest request,
            @AuthenticationPrincipal Jwt jwt) {
        return deviceService.override(id, userId(jwt), isStudent(jwt), Device.LIGHT, request.on());
    }

    private static long userId(Jwt jwt) {
        return Long.parseLong(jwt.getSubject());
    }

    private static boolean isStudent(Jwt jwt) {
        return Role.STUDENT.name().equals(jwt.getClaimAsString(AuthService.ROLE_CLAIM));
    }
}
