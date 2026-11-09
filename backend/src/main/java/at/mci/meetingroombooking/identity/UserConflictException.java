package at.mci.meetingroombooking.identity;

/** Konto kann so nicht gespeichert werden (409 mit {@code code}, INT-14). */
public class UserConflictException extends RuntimeException {

    public enum Code {
        /** Für die E-Mail-Adresse gibt es schon ein Konto (Groß-/Kleinschreibung egal). */
        EMAIL_TAKEN,
        /** Ein Admin wollte sich selbst deaktivieren oder sich die Rolle nehmen. */
        OWN_ACCOUNT,
        /** Danach gäbe es keinen aktiven Admin mehr. */
        LAST_ADMIN
    }

    private final Code code;

    public UserConflictException(Code code, String message) {
        super(message);
        this.code = code;
    }

    public Code getCode() {
        return code;
    }
}
