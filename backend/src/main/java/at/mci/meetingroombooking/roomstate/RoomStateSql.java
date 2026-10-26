package at.mci.meetingroombooking.roomstate;

/**
 * Die Regel für den Raumstatus (CLAUDE.md „Raumstatus“) als SQL, damit Raumsuche ({@code facility}) und
 * {@link RoomStateService} dieselbe Regel verwenden. Beide Teile erwarten den Parameter {@code :now}.
 *
 * <ul>
 *   <li>belegt: CHECKED_IN, Beginn erreicht, Ende nicht erreicht</li>
 *   <li>reserviert: RESERVED, Beginn erreicht, Check-in-Frist läuft noch</li>
 *   <li>frei: sonst; auch RESERVED mit abgelaufener Frist, wenn der Freigabe-Job noch nicht gelaufen ist</li>
 * </ul>
 */
public final class RoomStateSql {

    /** Alias der laufenden Buchung aus {@link #runningBookingJoin}; Spalten {@code status}, {@code start_ts},
     * {@code end_ts}, {@code checked_in_at}. */
    public static final String RUNNING = "cb";

    /** Status als {@code 'FREE'}, {@code 'RESERVED'} oder {@code 'OCCUPIED'} aus der laufenden Buchung. */
    public static final String STATE = """
            CASE cb.status WHEN 'CHECKED_IN' THEN 'OCCUPIED' WHEN 'RESERVED' THEN 'RESERVED' ELSE 'FREE' END""";

    private RoomStateSql() {
    }

    /**
     * {@code LEFT JOIN LATERAL} auf die Buchung, die den Raum zum Zeitpunkt {@code :now} blockiert (Alias
     * {@value #RUNNING}). Höchstens eine, weil sich aktive Buchungen eines Raums nicht überschneiden
     * ({@code ex_booking_no_overlap}); die Sortierung legt nur fest, dass „belegt“ vor „reserviert“ gewinnt.
     *
     * @param roomIdColumn Spalte mit der Raum-ID in der äußeren Abfrage, z. B. {@code r.id}
     */
    public static String runningBookingJoin(String roomIdColumn) {
        return """
                LEFT JOIN LATERAL (SELECT b.status, b.start_ts, b.end_ts, b.checked_in_at FROM booking b
                                   WHERE b.room_id = %s AND b.start_ts <= :now AND b.end_ts > :now
                                     AND (b.status = 'CHECKED_IN'
                                          OR (b.status = 'RESERVED' AND b.checkin_deadline > :now))
                                   ORDER BY b.status = 'CHECKED_IN' DESC, b.start_ts
                                   LIMIT 1) cb ON TRUE
                """.formatted(roomIdColumn);
    }
}
