package at.mci.meetingroombooking.identity;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/**
 * Nutzerverwaltung, nur ADMIN (INT-14). Kein DELETE: Konten werden deaktiviert ({@code POST .../deactivate}),
 * damit Buchungen ihre Person behalten.
 */
@RestController
@RequestMapping("/api/v1/admin/users")
@Tag(name = "Admin: Nutzer")
@SecurityRequirement(name = "bearer")
public class AdminUserController {

    private final UserAdminService userAdminService;

    public AdminUserController(UserAdminService userAdminService) {
        this.userAdminService = userAdminService;
    }

    @GetMapping
    @Operation(summary = "Konten suchen, alphabetisch nach Name und seitenweise",
            description = "Alle Filter optional: q sucht in Name und E-Mail (Teil, Groß-/Kleinschreibung egal).",
            responses = {
                    @ApiResponse(responseCode = "200", description = "Seite, ggf. leer"),
                    @ApiResponse(responseCode = "400", description = "Ungültige Parameter, Details in errors")})
    public AdminUserPageResponse list(
            @Parameter(description = "Teil von Name oder E-Mail") @RequestParam(required = false) String q,
            @Parameter(description = "Nur diese Rolle") @RequestParam(required = false) Role role,
            @Parameter(description = "true: nur aktive, false: nur deaktivierte")
            @RequestParam(required = false) Boolean active,
            @Parameter(description = "Seitennummer ab 0") @RequestParam(defaultValue = "0") int page,
            @Parameter(description = "Seitengröße, höchstens 100") @RequestParam(defaultValue = "20") int size) {
        return userAdminService.list(q, role, active, page, size);
    }

    @GetMapping("/{id}")
    @Operation(summary = "Einzelnes Konto", responses = {
            @ApiResponse(responseCode = "200", description = "Gefunden"),
            @ApiResponse(responseCode = "404", description = "Konto existiert nicht")})
    public AdminUserResponse get(@PathVariable Long id) {
        return userAdminService.get(id);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Konto mit Startpasswort anlegen", responses = {
            @ApiResponse(responseCode = "201", description = "Angelegt"),
            @ApiResponse(responseCode = "400", description = "Ungültige Eingabe oder Passwort zu schwach, "
                    + "Details in errors"),
            @ApiResponse(responseCode = "409", description = "code EMAIL_TAKEN: E-Mail-Adresse schon vergeben")})
    public AdminUserResponse create(@Valid @RequestBody CreateUserRequest request) {
        return userAdminService.create(request);
    }

    @PutMapping("/{id}")
    @Operation(summary = "Konto ändern: Name, E-Mail, Rolle, optional Status und neues Passwort",
            description = "active: false deaktiviert wie POST .../deactivate; fehlt active, bleibt der Status. Neue "
                    + "Rolle, neues Passwort und ein anderer Status beenden die laufenden Sitzungen der Person.",
            responses = {
                    @ApiResponse(responseCode = "200", description = "Geändert"),
                    @ApiResponse(responseCode = "400", description = "Ungültige Eingabe, Details in errors"),
                    @ApiResponse(responseCode = "404", description = "Konto existiert nicht"),
                    @ApiResponse(responseCode = "409", description = "code EMAIL_TAKEN, OWN_ACCOUNT (eigenes Konto "
                            + "deaktivieren oder eigene Rolle ändern) oder LAST_ADMIN (letzter aktiver Admin)")})
    public AdminUserResponse update(@PathVariable Long id, @Valid @RequestBody UpdateUserRequest request,
            @AuthenticationPrincipal Jwt jwt) {
        return userAdminService.update(id, request, Long.valueOf(jwt.getSubject()));
    }

    @PostMapping("/{id}/deactivate")
    @Operation(summary = "Konto deaktivieren, sonst nichts ändern",
            description = "Anmelden geht nicht mehr, laufende Sitzungen enden sofort, laufende und künftige Buchungen "
                    + "werden storniert. Ist das Konto schon deaktiviert, ändert sich nichts.",
            responses = {
                    @ApiResponse(responseCode = "200", description = "Deaktiviert"),
                    @ApiResponse(responseCode = "404", description = "Konto existiert nicht"),
                    @ApiResponse(responseCode = "409", description = "code OWN_ACCOUNT (eigenes Konto) oder "
                            + "LAST_ADMIN (letzter aktiver Admin)")})
    public AdminUserResponse deactivate(@PathVariable Long id, @AuthenticationPrincipal Jwt jwt) {
        return userAdminService.changeStatus(id, false, Long.valueOf(jwt.getSubject()));
    }

    @PostMapping("/{id}/activate")
    @Operation(summary = "Konto wieder aktivieren, sonst nichts ändern",
            description = "Anmelden geht wieder mit dem bisherigen Passwort; Tokens von vor dem Deaktivieren gelten "
                    + "nicht wieder, stornierte Buchungen bleiben storniert. Ist das Konto schon aktiv, ändert sich "
                    + "nichts.",
            responses = {
                    @ApiResponse(responseCode = "200", description = "Aktiv"),
                    @ApiResponse(responseCode = "404", description = "Konto existiert nicht")})
    public AdminUserResponse activate(@PathVariable Long id, @AuthenticationPrincipal Jwt jwt) {
        return userAdminService.changeStatus(id, true, Long.valueOf(jwt.getSubject()));
    }
}
