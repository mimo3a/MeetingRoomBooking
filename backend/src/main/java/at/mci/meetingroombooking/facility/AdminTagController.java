package at.mci.meetingroombooking.facility;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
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

/** Tags verwalten, nur ADMIN. Die Liste für alle Rollen liefert {@link FacilityController}. */
@RestController
@RequestMapping("/api/v1/admin/tags")
@Tag(name = "Admin: Tags")
@SecurityRequirement(name = "bearer")
public class AdminTagController {

    private final TagService tagService;

    public AdminTagController(TagService tagService) {
        this.tagService = tagService;
    }

    @GetMapping("/{id}")
    @Operation(summary = "Einzelner Tag")
    public TagResponse get(@PathVariable Long id) {
        return tagService.get(id);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Tag anlegen", responses = {
            @ApiResponse(responseCode = "201", description = "Angelegt"),
            @ApiResponse(responseCode = "400", description = "Ungültige Eingabe, Details in errors"),
            @ApiResponse(responseCode = "409", description = "Name bereits vergeben (Groß-/Kleinschreibung egal)")})
    public TagResponse create(@Valid @RequestBody TagRequest request) {
        return tagService.create(request);
    }

    @PutMapping("/{id}")
    @Operation(summary = "Tag umbenennen", responses = {
            @ApiResponse(responseCode = "200", description = "Geändert"),
            @ApiResponse(responseCode = "400", description = "Ungültige Eingabe, Details in errors"),
            @ApiResponse(responseCode = "404", description = "Tag existiert nicht"),
            @ApiResponse(responseCode = "409", description = "Name bereits vergeben")})
    public TagResponse update(@PathVariable Long id, @Valid @RequestBody TagRequest request) {
        return tagService.update(id, request);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(summary = "Tag löschen; Zuordnungen zu Räumen werden entfernt", responses = {
            @ApiResponse(responseCode = "204", description = "Gelöscht"),
            @ApiResponse(responseCode = "404", description = "Tag existiert nicht"),
            @ApiResponse(responseCode = "409", description = "Vordefinierter Tag (Kernset), nicht löschbar")})
    public void delete(@PathVariable Long id) {
        tagService.delete(id);
    }
}
