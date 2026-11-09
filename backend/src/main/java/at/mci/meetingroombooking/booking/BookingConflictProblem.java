package at.mci.meetingroombooking.booking;

import io.swagger.v3.oas.annotations.media.Schema;
import java.net.URI;

/**
 * Nur für die API-Beschreibung (Swagger): die Antwort 409 von {@code POST /bookings}, wie sie
 * {@link BookingExceptionHandler} als Problem Details schreibt. Der Handler baut sie als {@code ProblemDetail}; dieser
 * Record nennt die Felder, damit Swagger und Client-Generatoren {@code code} und {@code alternatives} kennen.
 */
@Schema(name = "BookingConflictProblem",
        description = "409 von POST /bookings als Problem Details (RFC 9457). code ROOM_TAKEN: Raum im Zeitraum "
                + "gebucht; code LIMIT_REACHED: zu viele aktive Buchungen gleichzeitig. Beide tragen alternatives "
                + "wie GET /bookings/alternatives (INT-25); alternatives fehlt nur, wenn die Suche scheitert.")
record BookingConflictProblem(
        @Schema(example = "about:blank") URI type,
        @Schema(example = "Raum bereits gebucht") String title,
        @Schema(example = "409") int status,
        @Schema(example = "Der Raum ist in diesem Zeitraum bereits gebucht.") String detail,
        @Schema(example = "/api/v1/bookings") URI instance,
        @Schema(allowableValues = {"ROOM_TAKEN", "LIMIT_REACHED"}, example = "ROOM_TAKEN") String code,
        @Schema(description = "Vorschläge; bei LIMIT_REACHED sind otherRooms und largerRooms leer (das Limit gilt zur "
                + "Wunschzeit in jedem Raum), sameRoom nennt Zeiten, an denen das Limit nicht greift")
        BookingAlternatives alternatives) {
}
