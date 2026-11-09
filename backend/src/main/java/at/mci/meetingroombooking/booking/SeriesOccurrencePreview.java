package at.mci.meetingroombooking.booking;

import com.fasterxml.jackson.annotation.JsonInclude;
import io.swagger.v3.oas.annotations.media.Schema;
import java.time.Instant;

@Schema(description = "Ein Termin der Serie mit Status; Zeiten in UTC")
public record SeriesOccurrencePreview(
        @Schema(description = "Stelle im Plan, ab 1 (übersprungene zählen mit)", example = "2") int number,
        @Schema(example = "2026-11-17T09:00:00Z") Instant start,
        @Schema(example = "2026-11-17T10:00:00Z") Instant end,
        @Schema(description = "FREE = frei, TAKEN = belegt, NOT_POSSIBLE = nicht möglich (Grund in reason)",
                example = "TAKEN") OccurrenceStatus status,
        @Schema(description = "Grund; fehlt bei FREE", example = "ROOM_TAKEN")
        @JsonInclude(JsonInclude.Include.NON_NULL) OccurrenceReason reason,
        @Schema(description = "Meldung wie bei POST /bookings; fehlt bei FREE",
                example = "Der Raum ist in diesem Zeitraum bereits gebucht.")
        @JsonInclude(JsonInclude.Include.NON_NULL) String message,
        @Schema(description = "Nur in der Vorschau, nur bei ROOM_TAKEN und LIMIT_REACHED: Vorschläge wie "
                + "GET /bookings/alternatives, aber je Gruppe höchstens 1 und ohne die 30 Tage (bei LIMIT_REACHED "
                + "sind otherRooms und largerRooms leer); fehlt, wenn die Suche scheitert. Nur ein Hinweis: Das "
                + "Anlegen bucht ihn nicht")
        @JsonInclude(JsonInclude.Include.NON_NULL) BookingAlternatives alternatives) {

    /** Termin ohne Vorschläge (Anlegen, 409 und Termine, zu denen es keine gibt). */
    static SeriesOccurrencePreview of(SeriesRules.Check check) {
        return of(check, null);
    }

    static SeriesOccurrencePreview of(SeriesRules.Check check, BookingAlternatives alternatives) {
        return new SeriesOccurrencePreview(check.number(), check.slot().start(), check.slot().end(), check.status(),
                check.reason(), check.message(), alternatives);
    }
}
