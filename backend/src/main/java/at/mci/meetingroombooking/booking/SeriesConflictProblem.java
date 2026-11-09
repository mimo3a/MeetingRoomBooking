package at.mci.meetingroombooking.booking;

import io.swagger.v3.oas.annotations.media.Schema;
import java.net.URI;
import java.util.List;

/**
 * Nur für die API-Beschreibung (Swagger): die Antwort 409 von {@code POST /booking-series}, wie sie
 * {@link BookingExceptionHandler} als Problem Details schreibt (INT-93). Wie {@link BookingConflictProblem}.
 */
@Schema(name = "SeriesConflictProblem",
        description = "409 von POST /booking-series als Problem Details (RFC 9457). code SERIES_NOTHING_FREE: kein "
                + "Termin der Serie ist frei, es wurde nichts gebucht und keine Serie angelegt; occurrences nennt "
                + "jeden Termin mit Grund. code ROOM_TAKEN nur, wenn trotz der Sperren eine andere Buchung "
                + "dazwischenkam (Exclusion Constraint); dann ohne occurrences, und nichts ist gespeichert.")
record SeriesConflictProblem(
        @Schema(example = "about:blank") URI type,
        @Schema(example = "Kein Termin frei") String title,
        @Schema(example = "409") int status,
        @Schema(example = "Kein Termin der Serie ist frei. Es wurde nichts gebucht.") String detail,
        @Schema(example = "/api/v1/booking-series") URI instance,
        @Schema(allowableValues = {"SERIES_NOTHING_FREE", "ROOM_TAKEN"}, example = "SERIES_NOTHING_FREE") String code,
        @Schema(description = "Jeder Termin des Plans wie in der Vorschau, ohne alternatives (nur bei "
                + "SERIES_NOTHING_FREE)") List<SeriesOccurrencePreview> occurrences) {
}
