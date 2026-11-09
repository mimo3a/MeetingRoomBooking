package at.mci.meetingroombooking.booking;

/**
 * Buchung widerspricht bestehenden Buchungen oder ihrem Status; wird als 409 mit {@code code} beantwortet. Bei
 * {@link Code#ROOM_TAKEN} und {@link Code#LIMIT_REACHED} aus {@code POST /bookings} hängt der Controller die
 * Alternativvorschläge an ({@link #withAlternatives}, INT-25); sie stehen dann als {@code alternatives} in der
 * Antwort.
 */
public class BookingConflictException extends RuntimeException {

    public enum Code {
        /** Der Raum ist im Zeitraum schon gebucht (Exclusion Constraint). */
        ROOM_TAKEN,
        /** {@code booking.max-parallel-per-user} aktive Buchungen erreicht. */
        LIMIT_REACHED,
        /** Die Aktion passt nicht zum Status (z. B. Auschecken ohne Check-in, Stornieren nach dem Ende). */
        INVALID_STATUS,
        /** Einchecken vor dem Beginn der Buchung. */
        CHECKIN_NOT_OPEN
    }

    private final Code code;
    /** Vorschläge für die Antwort; {@code null} = keine (Status-Konflikte, oder die Suche ist gescheitert). */
    private final transient BookingAlternatives alternatives;

    public BookingConflictException(Code code, String message) {
        this(code, message, null);
    }

    private BookingConflictException(Code code, String message, BookingAlternatives alternatives) {
        super(message);
        this.code = code;
        this.alternatives = alternatives;
    }

    /** Derselbe Konflikt mit Alternativvorschlägen für die 409-Antwort. */
    public BookingConflictException withAlternatives(BookingAlternatives alternatives) {
        BookingConflictException copy = new BookingConflictException(code, getMessage(), alternatives);
        copy.setStackTrace(getStackTrace());
        return copy;
    }

    public Code getCode() {
        return code;
    }

    public BookingAlternatives getAlternatives() {
        return alternatives;
    }
}
