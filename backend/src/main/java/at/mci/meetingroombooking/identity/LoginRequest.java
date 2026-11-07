package at.mci.meetingroombooking.identity;

import jakarta.validation.constraints.NotBlank;

public record LoginRequest(@NotBlank String email, @NotBlank String password) {

    /** Ohne Passwort: Spring loggt den Body mit DEBUG (INT-14). */
    @Override
    public String toString() {
        return "LoginRequest[email=" + email + ", password=***]";
    }
}
