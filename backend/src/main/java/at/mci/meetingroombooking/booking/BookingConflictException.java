package at.mci.meetingroombooking.booking;

/** Buchung widerspricht bestehenden Buchungen oder ihrem Status; wird als 409 mit {@code code} beantwortet. */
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

    public BookingConflictException(Code code, String message) {
        super(message);
        this.code = code;
    }

    public Code getCode() {
        return code;
    }
}
