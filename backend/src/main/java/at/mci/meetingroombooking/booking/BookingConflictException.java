package at.mci.meetingroombooking.booking;

/** Buchung widerspricht bestehenden Buchungen; wird als 409 mit {@code code} beantwortet. */
public class BookingConflictException extends RuntimeException {

    public enum Code {
        /** Der Raum ist im Zeitraum schon gebucht (Exclusion Constraint). */
        ROOM_TAKEN,
        /** {@code booking.max-parallel-per-user} aktive Buchungen erreicht. */
        LIMIT_REACHED
    }

    private final Code code;

    public BookingConflictException(Code code, String message) {
        super(message);
        this.code = code;
    }

    public Code getCode() {
        return code;
    }
}
