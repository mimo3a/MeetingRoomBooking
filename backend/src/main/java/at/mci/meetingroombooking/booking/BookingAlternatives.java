package at.mci.meetingroombooking.booking;

import io.swagger.v3.oas.annotations.media.Schema;
import java.time.Instant;
import java.util.List;

/**
 * Alternativvorschläge zu einer Wunschzeit (INT-25, CLAUDE.md „Hauptszenario“, Schritt 5), in drei Gruppen mit je
 * höchstens {@value AlternativeSelection#MAX_PER_GROUP} Vorschlägen. Jeder Vorschlag besteht dieselben Regeln wie
 * {@code POST /bookings} in diesem Moment (Öffnungszeit, Student-Flag, aktive Räume, Limit, 30 Tage, Mindestvorlauf
 * vom Standort im Header). Steht als {@code alternatives} in den 409-Antworten {@code ROOM_TAKEN} und
 * {@code LIMIT_REACHED} von {@code POST /bookings} (siehe {@link BookingConflictProblem}) und ist die Antwort von
 * {@code GET /bookings/alternatives}.
 */
@Schema(description = "Alternativvorschläge (INT-25): je Gruppe höchstens 3, jeder Vorschlag ist jetzt buchbar")
public record BookingAlternatives(
        @Schema(description = "(a) Gleicher Raum, gleiche Dauer, selber Tag (Wiener Zeit), Beginn auf der "
                + "Viertelstunde: die freien Fenster, die der Wunschzeit am nächsten liegen, davor oder danach, ohne "
                + "sich gegenseitig zu überschneiden; nach Beginn sortiert")
        List<TimeOption> sameRoom,
        @Schema(description = "(b) Andere Räume im selben Gebäude mit mindestens den Tags des Wunschraums und "
                + "höchstens 2 Plätzen mehr oder weniger, frei zur Wunschzeit; nach Gehzeit, dann Name sortiert")
        List<RoomOption> otherRooms,
        @Schema(description = "(c) Größere Räume im selben Gebäude: mehr Plätze als der Wunschraum und nicht schon "
                + "unter (b), Tags egal (fehlende stehen in missingTags), frei zur Wunschzeit; nach Plätzen, dann "
                + "Gehzeit, dann Name sortiert")
        List<RoomOption> largerRooms) {

    /** Keine Vorschläge. */
    public static final BookingAlternatives NONE = new BookingAlternatives(List.of(), List.of(), List.of());

    /** Ein freies Fenster im Wunschraum (UTC). */
    @Schema(description = "Freies Fenster im Wunschraum, Zeiten in UTC")
    public record TimeOption(
            @Schema(example = "2026-11-09T10:00:00Z") Instant start,
            @Schema(example = "2026-11-09T11:00:00Z") Instant end) {
    }

    /** Ein anderer Raum zur Wunschzeit (Zeiten = Wunschzeit, UTC). */
    @Schema(description = "Anderer Raum zur Wunschzeit; start/end sind die Wunschzeit in UTC")
    public record RoomOption(
            @Schema(example = "2") Long roomId,
            @Schema(example = "I-0.15 Projektraum") String roomName,
            @Schema(example = "MCI I") String buildingName,
            @Schema(example = "10") int seats,
            @Schema(description = "Gehzeit vom Haupteingang in Minuten (Vorlauf im Netz des Gebäudes)", example = "3")
            int walkMinutes,
            @Schema(description = "Tags des Wunschraums, die dieser Raum nicht hat (nach Name); unter otherRooms "
                    + "immer leer")
            List<String> missingTags,
            @Schema(example = "2026-11-09T09:00:00Z") Instant start,
            @Schema(example = "2026-11-09T10:00:00Z") Instant end) {
    }
}
