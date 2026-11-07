package at.mci.meetingroombooking.identity;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;

/** Eigenes Passwort ändern ({@code POST /api/v1/me/password}, INT-14). */
@Schema(description = "Aktuelles und neues Passwort; das neue gilt nach PasswordPolicy (mind. 10 Zeichen)")
public record ChangePasswordRequest(
        @NotBlank(message = "Gib dein aktuelles Passwort ein.") String currentPassword,
        @Schema(description = "Mindestens 10 Zeichen, höchstens 72 Byte, nicht die E-Mail-Adresse, nicht das aktuelle")
        @NotBlank(message = "Gib ein neues Passwort ein.") String newPassword) {

    /** Ohne Passwörter: Spring loggt den Body mit DEBUG. */
    @Override
    public String toString() {
        return "ChangePasswordRequest[***]";
    }
}
