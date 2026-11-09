package at.mci.meetingroombooking.booking;

import java.time.LocalTime;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * Ein Raum im Gebäude des Wunschraums, wie ihn {@link AlternativesRepository} für die Alternativvorschläge lädt
 * (INT-25): Stammdaten, Tags, die Öffnungszeit am Tag der Wunschzeit und die Buchungen, die ihn an diesem Tag halten.
 *
 * @param active          Raum und Gebäude aktiv ({@code RoomRepository.findActiveById})
 * @param tags            Tags des Raums, ID auf Name (der Name steht in {@code missingTags} eines Vorschlags)
 * @param open            Öffnung am Tag der Wunschzeit, Raum vor Gebäude; {@code null} = an diesem Tag geschlossen
 * @param close           Schluss am selben Tag; {@code null} wie {@code open}
 * @param busy            Buchungen, die den Raum an diesem Tag halten: CHECKED_IN sowie RESERVED mit laufender
 *                        Check-in-Frist (abgelaufene Reservierungen gibt {@code POST /bookings} vor dem Anlegen frei,
 *                        INT-30)
 */
record CandidateRoom(long id, String name, long buildingId, String buildingName, int seats, int walkMinutes,
        boolean active, boolean studentBookable, Map<Long, String> tags, LocalTime open, LocalTime close,
        List<TimeSlot> busy) {

    /** IDs der Tags des Raums. */
    Set<Long> tagIds() {
        return tags.keySet();
    }
}
