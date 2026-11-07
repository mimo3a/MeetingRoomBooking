package at.mci.meetingroombooking.identity;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/**
 * Konto ändern (INT-14). PUT ersetzt Name, E-Mail und Rolle. {@code active} ist optional: ohne bleibt der Status,
 * wie er gerade ist (nur den Status ändern {@code POST .../deactivate} und {@code .../activate}). {@code password} ist
 * optional und setzt ein neues Passwort (vergessen), ohne bleibt das bisherige.
 */
@Schema(description = "Konto ändern; active und password nur, wenn sie sich ändern sollen")
public record UpdateUserRequest(
        @Schema(example = "Lena Lehrende") @NotBlank(message = "Name fehlt.")
        @Size(max = 100, message = "Höchstens 100 Zeichen.") String name,
        @Schema(example = "lena@demo.mci.local") @NotBlank(message = "E-Mail fehlt.")
        @Size(max = 255, message = "Höchstens 255 Zeichen.")
        @Email(regexp = UserRequests.EMAIL_PATTERN, message = UserRequests.EMAIL_MESSAGE) String email,
        @NotNull(message = "Rolle fehlt.") Role role,
        @Schema(description = "false deaktiviert: keine Anmeldung mehr, laufende Sitzungen enden, laufende und "
                + "künftige Buchungen werden storniert; null oder fehlend: Status bleibt", nullable = true)
        Boolean active,
        @Schema(description = "Neues Passwort, sonst null; nicht für das eigene Konto (dafür POST /me/password)",
                nullable = true) String password) {

    /** Ohne Passwort: Spring loggt den Body mit DEBUG. */
    @Override
    public String toString() {
        return "UpdateUserRequest[name=" + name + ", email=" + email + ", role=" + role + ", active=" + active
                + ", password=" + (password == null ? "null" : "***") + "]";
    }
}
