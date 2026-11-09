package at.mci.meetingroombooking.devices;

import org.springframework.http.HttpStatus;

/**
 * Der Türsystem-Simulator hat die Eingabe abgelehnt oder gar nicht erst angenommen (INT-36). Wird als Problem Details
 * mit {@code code}, eigenem Titel und einer Meldung in Du-Form beantwortet ({@link AdminDoorSimulatorController}).
 */
class DoorEntryRejectedException extends RuntimeException {

    /** Codes der Antwort; die Check-in-Codes wie bei {@code POST /bookings/{id}/checkin} (INT-31). */
    enum Code {
        /** {@code devices.door-simulator.enabled=false}: 404. */
        SIMULATOR_DISABLED(HttpStatus.NOT_FOUND, "Simulator ausgeschaltet"),
        /** Raum unbekannt: 404. */
        ROOM_NOT_FOUND(HttpStatus.NOT_FOUND, "Raum nicht gefunden"),
        /** Raum ist nicht DIGITAL, hat also kein Türsystem: 409. */
        NO_DOOR_SYSTEM(HttpStatus.CONFLICT, "Kein Türsystem"),
        /** Kein gültiger PIN einer Buchung dieses Raums: 422. */
        PIN_INVALID(HttpStatus.UNPROCESSABLE_ENTITY, "PIN ungültig"),
        /** PIN gehört zu einer Buchung, die noch nicht begonnen hat: 409. */
        CHECKIN_NOT_OPEN(HttpStatus.CONFLICT, "Zu früh"),
        /** Check-in-Frist abgelaufen: 410. */
        CHECKIN_EXPIRED(HttpStatus.GONE, "Frist abgelaufen");

        final HttpStatus status;
        final String title;

        Code(HttpStatus status, String title) {
            this.status = status;
            this.title = title;
        }
    }

    private final Code code;

    DoorEntryRejectedException(Code code, String message) {
        super(message);
        this.code = code;
    }

    Code getCode() {
        return code;
    }
}
