package at.mci.meetingroombooking.identity;

import io.swagger.v3.oas.annotations.media.Schema;

/** Konto in der Nutzerverwaltung (INT-14), ohne Passwort. */
@Schema(description = "Konto aus Sicht der Verwaltung, ohne Passwort")
public record AdminUserResponse(
        @Schema(example = "2") Long id,
        @Schema(example = "Lena Lehrende") String name,
        @Schema(example = "lena@demo.mci.local") String email,
        Role role,
        @Schema(description = "false: kann sich nicht anmelden, laufende Sitzungen gelten nicht mehr") boolean active) {

    static AdminUserResponse of(User user) {
        return new AdminUserResponse(user.getId(), user.getName(), user.getEmail(), user.getRole(), user.isActive());
    }
}
