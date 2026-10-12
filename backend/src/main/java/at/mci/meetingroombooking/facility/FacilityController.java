package at.mci.meetingroombooking.facility;

import at.mci.meetingroombooking.identity.AuthService;
import at.mci.meetingroombooking.identity.Role;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.time.Instant;
import java.util.List;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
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

    @GetMapping("/rooms")
    @Operation(summary = "Raumsuche mit Filtern, aktuellem Status, nächster Buchung und Gehzeit",
            description = "Aktive Räume in aktiven Gebäuden; Students erhalten nur Räume, die sie buchen dürfen. "
                    + "Alle Filter sind optional und werden kombiniert.",
            responses = {
                    @ApiResponse(responseCode = "200", description = "Seite mit Treffern"),
                    @ApiResponse(responseCode = "400", description = "Ungültiger Parameter, Details in errors")})
    public RoomPageResponse rooms(
            @Parameter(description = "ID des Gebäudes") @RequestParam(required = false) Long building,
            @Parameter(description = "Beginn des gewünschten Zeitraums (UTC), nur zusammen mit to; es bleiben "
                    + "nur Räume ohne aktive Buchung im Zeitraum", example = "2026-10-19T08:00:00Z")
            @RequestParam(required = false) Instant from,
            @Parameter(description = "Ende des gewünschten Zeitraums (UTC), exklusiv", example = "2026-10-19T09:00:00Z")
            @RequestParam(required = false) Instant to,
            @Parameter(description = "Mindestzahl an Sitzplätzen") @RequestParam(required = false) Integer minSeats,
            @Parameter(description = "Tag-IDs, durch Komma getrennt; der Raum muss alle haben", example = "1,3")
            @RequestParam(required = false) List<Long> tags,
            @Parameter(description = "true = nur barrierefreie Räume")
            @RequestParam(required = false) Boolean accessible,
            @Parameter(description = "walkMinutes, name oder seats, optional mit ,asc oder ,desc", example = "seats,desc")
            @RequestParam(defaultValue = "walkMinutes") String sort,
            @Parameter(description = "Seitennummer ab 0") @RequestParam(defaultValue = "0") int page,
            @Parameter(description = "Seitengröße, höchstens 100") @RequestParam(defaultValue = "20") int size,
            @AuthenticationPrincipal Jwt jwt) {
        RoomSearchCriteria criteria = RoomSearchCriteria.of(building, from, to, minSeats, tags, accessible, sort,
                page, size);
        return roomService.search(criteria, isStudent(jwt));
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
