package at.mci.meetingroombooking.booking;

import at.mci.meetingroombooking.config.InvalidFieldException;
import java.time.Instant;
import java.time.format.DateTimeParseException;

/**
 * Parameter von {@code GET /bookings/alternatives?roomId=&start=&end=} (INT-25). Gelesen werden sie hier statt von
 * Spring, damit fehlende oder unlesbare Werte wie beim Buchen als 400 mit {@code errors} und deutscher Meldung
 * kommen (Spring meldete „Failed to convert …“ ohne {@code errors}). Gemeldet wird der erste Fehler in der
 * Reihenfolge {@code roomId}, {@code start}, {@code end}.
 *
 * @param roomId Wunschraum
 * @param start  Beginn der Wunschzeit (UTC)
 * @param end    Ende der Wunschzeit (UTC)
 */
record AlternativesQuery(long roomId, Instant start, Instant end) {

    static final String ROOM_ID = "roomId";
    static final String INSTANT_HINT = "ein Zeitpunkt mit Zone sein, z. B. 2026-11-09T09:00:00Z";

    static AlternativesQuery parse(String roomId, String start, String end) {
        return new AlternativesQuery(roomId(roomId), instant(BookingRules.START, "Beginn", start),
                instant(BookingRules.END, "Ende", end));
    }

    private static long roomId(String value) {
        if (isBlank(value)) {
            throw new InvalidFieldException(ROOM_ID, "Raum fehlt.");
        }
        try {
            long id = Long.parseLong(value.strip());
            if (id > 0) {
                return id;
            }
        } catch (NumberFormatException ex) {
            // unten: dieselbe Meldung wie für 0 und negative Zahlen
        }
        throw new InvalidFieldException(ROOM_ID, "Raum muss eine ganze Zahl größer als 0 sein.");
    }

    private static Instant instant(String field, String label, String value) {
        if (isBlank(value)) {
            throw new InvalidFieldException(field, label + " fehlt.");
        }
        try {
            return Instant.parse(value.strip());
        } catch (DateTimeParseException ex) {
            throw new InvalidFieldException(field, label + " muss " + INSTANT_HINT + ".");
        }
    }

    private static boolean isBlank(String value) {
        return value == null || value.isBlank();
    }
}
