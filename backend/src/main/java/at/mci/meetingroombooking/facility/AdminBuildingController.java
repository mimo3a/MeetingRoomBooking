package at.mci.meetingroombooking.facility;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** Gebäude verwalten, nur ADMIN (über {@code /api/v1/admin/**} in der SecurityConfig). */
@RestController
@RequestMapping("/api/v1/admin/buildings")
@Tag(name = "Admin: Gebäude")
@SecurityRequirement(name = "bearer")
public class AdminBuildingController {

    private final BuildingService buildingService;

    public AdminBuildingController(BuildingService buildingService) {
        this.buildingService = buildingService;
    }

    @GetMapping
    @Operation(summary = "Alle Gebäude inkl. deaktivierter")
    public List<BuildingResponse> list() {
        return buildingService.listAll();
    }

    @GetMapping("/{id}")
    @Operation(summary = "Einzelnes Gebäude")
    public BuildingResponse get(@PathVariable Long id) {
        return buildingService.get(id);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Gebäude anlegen", responses = {
            @ApiResponse(responseCode = "201", description = "Angelegt"),
            @ApiResponse(responseCode = "400", description = "Ungültige Eingabe, Details in errors"),
            @ApiResponse(responseCode = "409", description = "Name bereits vergeben")})
    public BuildingResponse create(@Valid @RequestBody BuildingRequest request) {
        return buildingService.create(request);
    }

    @PutMapping("/{id}")
    @Operation(summary = "Gebäude vollständig ersetzen, inkl. Öffnungszeiten", responses = {
            @ApiResponse(responseCode = "200", description = "Geändert"),
            @ApiResponse(responseCode = "400", description = "Ungültige Eingabe, Details in errors"),
            @ApiResponse(responseCode = "404", description = "Gebäude existiert nicht"),
            @ApiResponse(responseCode = "409", description = "Name bereits vergeben")})
    public BuildingResponse update(@PathVariable Long id, @Valid @RequestBody BuildingRequest request) {
        return buildingService.update(id, request);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(summary = "Gebäude deaktivieren (active=false); Daten und Historie bleiben erhalten", responses = {
            @ApiResponse(responseCode = "204", description = "Deaktiviert"),
            @ApiResponse(responseCode = "404", description = "Gebäude existiert nicht"),
            @ApiResponse(responseCode = "409", description = "Räume des Gebäudes haben aktive Buchungen")})
    public void delete(@PathVariable Long id) {
        buildingService.deactivate(id);
    }
}
