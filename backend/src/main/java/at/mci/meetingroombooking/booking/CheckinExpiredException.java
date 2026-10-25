package at.mci.meetingroombooking.booking;

/** Die Check-in-Frist ist abgelaufen, die Buchung ist freigegeben; wird als 410 Gone beantwortet. */
public class CheckinExpiredException extends RuntimeException {

    public CheckinExpiredException(String message) {
        super(message);
    }
}
