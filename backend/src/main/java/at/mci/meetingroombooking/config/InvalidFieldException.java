package at.mci.meetingroombooking.config;

/**
 * Fachliche Prüfung eines Eingabefelds ist fehlgeschlagen (z. B. feldübergreifende Regeln, die Bean Validation
 * nicht abdeckt). Wird wie Bean-Validation-Fehler als 400 mit {@code errors} beantwortet.
 */
public class InvalidFieldException extends RuntimeException {

    private final String field;

    public InvalidFieldException(String field, String message) {
        super(message);
        this.field = field;
    }

    public String getField() {
        return field;
    }
}
