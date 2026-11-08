package at.mci.meetingroombooking.booking;

import io.swagger.v3.oas.annotations.media.Schema;
import java.net.URI;
import java.util.Map;

/**
 * Nur für die API-Beschreibung (Swagger): die Fehler 400, 401, 403 und 404 der Serien-Endpunkte, wie sie
 * {@code ApiExceptionHandler} und Spring als Problem Details schreiben (INT-93). Ohne diese Angabe nennt springdoc für
 * jeden Fehler das Schema der erfolgreichen Antwort. Die 409 hat ein eigenes Schema ({@link SeriesConflictProblem}).
 */
@Schema(name = "SeriesProblem",
        description = "Fehler der Serien-Endpunkte als Problem Details (RFC 9457). errors nur bei 400 wegen der "
                + "Eingaben: Feld (roomId, start, end, rhythm, until, X-Simulated-Location) und Meldung.")
record SeriesProblem(
        @Schema(example = "about:blank") URI type,
        @Schema(example = "Ungültige Eingabe") String title,
        @Schema(example = "400") int status,
        @Schema(example = "Die Eingaben sind ungültig.") String detail,
        @Schema(example = "/api/v1/booking-series") URI instance,
        @Schema(description = "Nur bei 400 wegen der Eingaben: Feld und Meldung (bei fehlenden Feldern alle auf "
                + "einmal, sonst der erste Verstoß), z. B. until: „Das Enddatum liegt vor dem ersten Termin.“")
        Map<String, String> errors) {
}
