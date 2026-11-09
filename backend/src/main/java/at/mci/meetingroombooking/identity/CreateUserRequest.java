package at.mci.meetingroombooking.identity;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/** Konto anlegen (INT-14). Die E-Mail wird klein geschrieben gespeichert und ist eindeutig. */
@Schema(description = "Neues Konto mit Startpasswort; die Person ändert es danach unter „Konto“")
public record CreateUserRequest(
        @Schema(example = "Mia Muster") @NotBlank(message = "Name fehlt.")
        @Size(max = 100, message = "Höchstens 100 Zeichen.") String name,
        @Schema(example = "mia.muster@mci.edu") @NotBlank(message = "E-Mail fehlt.")
        @Size(max = 255, message = "Höchstens 255 Zeichen.")
        @Email(regexp = UserRequests.EMAIL_PATTERN, message = UserRequests.EMAIL_MESSAGE) String email,
        @NotNull(message = "Rolle fehlt.") Role role,
        @Schema(description = "Startpasswort: mindestens 10 Zeichen, höchstens 72 Byte, nicht die E-Mail-Adresse")
        @NotBlank(message = "Passwort fehlt.") String password) {

    /** Ohne Passwort: Spring loggt den Body mit DEBUG. */
    @Override
    public String toString() {
        return "CreateUserRequest[name=" + name + ", email=" + email + ", role=" + role + ", password=***]";
    }
}
