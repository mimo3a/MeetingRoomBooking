package at.mci.meetingroombooking.facility;

import at.mci.meetingroombooking.identity.AuthService;
import at.mci.meetingroombooking.identity.Role;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.util.List;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Gebäude, Räume und Tags lesen, für alle angemeldeten Rollen. */
@RestController
@RequestMapping("/api/v1")
@Tag(name = "Gebäude und Räume")
@SecurityRequirement(name = "bearer")
public class FacilityController {

    private final BuildingService buildingService;
    private final RoomService roomService;
    private final TagService tagService;

    public FacilityController(BuildingService buildingService, RoomService roomService, TagService tagService) {
        this.buildingService = buildingService;
        this.roomService = roomService;
        this.tagService = tagService;
    }

    @GetMapping("/buildings")
    @Operation(summary = "Aktive Gebäude mit Stockwerken und Öffnungszeiten")
    public List<BuildingResponse> buildings() {
        return buildingService.listActive();
    }

    // TODO(INT-19): Filter (building, from, to, minSeats, tags, accessible), Status, Pagination und Sortierung
    @GetMapping("/rooms")
    @Operation(summary = "Aktive Räume; Students erhalten nur Räume, die sie buchen dürfen")
    public List<RoomResponse> rooms(@AuthenticationPrincipal Jwt jwt) {
        return roomService.listVisible(isStudent(jwt));
    }

    @GetMapping("/rooms/{id}")
    @Operation(summary = "Einzelner Raum", responses = {
            @ApiResponse(responseCode = "200", description = "Raum gefunden"),
            @ApiResponse(responseCode = "404", description = "Raum existiert nicht, ist deaktiviert oder für Students nicht freigegeben")})
    public RoomResponse room(@PathVariable Long id, @AuthenticationPrincipal Jwt jwt) {
        return roomService.getVisible(id, isStudent(jwt));
    }

    @GetMapping("/tags")
    @Operation(summary = "Alle Tags (Kernset und vom Admin angelegte), alphabetisch")
    public List<TagResponse> tags() {
        return tagService.list();
    }

    private static boolean isStudent(Jwt jwt) {
        return Role.STUDENT.name().equals(jwt.getClaimAsString(AuthService.ROLE_CLAIM));
    }
}
