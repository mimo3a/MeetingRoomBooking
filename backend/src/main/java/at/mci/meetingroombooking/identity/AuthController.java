package at.mci.meetingroombooking.identity;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/v1")
@Tag(name = "Anmeldung")
public class AuthController {

    private final AuthService authService;

    public AuthController(AuthService authService) {
        this.authService = authService;
    }

    @PostMapping("/auth/login")
    @Operation(summary = "Mit E-Mail und Passwort anmelden, liefert ein Bearer-Token")
    public LoginResponse login(@Valid @RequestBody LoginRequest request) {
        return authService.login(request);
    }

    @GetMapping("/me")
    @Operation(summary = "Profil des angemeldeten Nutzers", security = @SecurityRequirement(name = "bearer"))
    public UserResponse me(@AuthenticationPrincipal Jwt jwt) {
        return authService.currentUser(Long.valueOf(jwt.getSubject()))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED));
    }

    @PostMapping("/me/password")
    @Operation(summary = "Eigenes Passwort ändern; liefert ein neues Token, alle anderen Sitzungen enden",
            description = "Das neue Passwort: mindestens 10 Zeichen, höchstens 72 Byte, nicht die E-Mail-Adresse "
                    + "(auch nicht ihr Teil vor dem @) und nicht das aktuelle. Tokens von vor der Änderung gelten "
                    + "danach nicht mehr (401), auch das mitgeschickte; weiter geht es mit dem Token der Antwort.",
            security = @SecurityRequirement(name = "bearer"),
            responses = {
                    @ApiResponse(responseCode = "200", description = "Geändert, neues Token in der Antwort"),
                    @ApiResponse(responseCode = "400", description = "Aktuelles Passwort falsch (errors."
                            + "currentPassword) oder neues erfüllt die Regeln nicht (errors.newPassword)"),
                    @ApiResponse(responseCode = "401", description = "Nicht angemeldet oder Konto deaktiviert")})
    public LoginResponse changePassword(@AuthenticationPrincipal Jwt jwt,
            @Valid @RequestBody ChangePasswordRequest request) {
        return authService.changePassword(Long.valueOf(jwt.getSubject()), request);
    }
}
