package at.mci.meetingroombooking.facility;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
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
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** Stockwerke verwalten, nur ADMIN. */
@RestController
@RequestMapping("/api/v1/admin/floors")
@Tag(name = "Admin: Stockwerke")
@SecurityRequirement(name = "bearer")
public class AdminFloorController {

    private final FloorService floorService;

    public AdminFloorController(FloorService floorService) {
        this.floorService = floorService;
    }

    @GetMapping
    @Operation(summary = "Stockwerke, optional nur eines Gebäudes")
    public List<FloorResponse> list(
            @Parameter(description = "nur Stockwerke dieses Gebäudes", example = "1")
            @RequestParam(required = false) Long buildingId) {
        return floorService.list(buildingId);
    }

    @GetMapping("/{id}")
    @Operation(summary = "Einzelnes Stockwerk")
    public FloorResponse get(@PathVariable Long id) {
        return floorService.get(id);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Stockwerk anlegen", responses = {
            @ApiResponse(responseCode = "201", description = "Angelegt"),
            @ApiResponse(responseCode = "400", description = "Ungültige Eingabe, Details in errors"),
            @ApiResponse(responseCode = "409", description = "Ebene im Gebäude bereits vorhanden")})
    public FloorResponse create(@Valid @RequestBody FloorRequest request) {
        return floorService.create(request);
    }

    @PutMapping("/{id}")
    @Operation(summary = "Ebene und Name eines Stockwerks ändern", responses = {
            @ApiResponse(responseCode = "200", description = "Geändert"),
            @ApiResponse(responseCode = "400", description = "Ungültige Eingabe, Details in errors"),
            @ApiResponse(responseCode = "404", description = "Stockwerk existiert nicht"),
            @ApiResponse(responseCode = "409", description = "Ebene im Gebäude bereits vorhanden")})
    public FloorResponse update(@PathVariable Long id, @Valid @RequestBody FloorRequest request) {
        return floorService.update(id, request);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(summary = "Stockwerk ohne Räume löschen", responses = {
            @ApiResponse(responseCode = "204", description = "Gelöscht"),
            @ApiResponse(responseCode = "404", description = "Stockwerk existiert nicht"),
            @ApiResponse(responseCode = "409", description = "Stockwerk hat noch Räume")})
    public void delete(@PathVariable Long id) {
        floorService.delete(id);
    }
}
