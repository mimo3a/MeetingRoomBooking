package at.mci.meetingroombooking.devices;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.HashSet;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;

/**
 * Lesende Abfragen auf {@code room} und {@code booking}, die die Geräte brauchen. Ein Raum ist „in Benutzung“,
 * solange eine eingecheckte Buchung läuft (CLAUDE.md, Raumstatus „belegt“). Nur DIGITAL-Räume haben Geräte und
 * Tür-PINs.
 */
@Repository
class DeviceBookingQueries {

    private static final String IN_USE = """
            b.status = 'CHECKED_IN' AND b.start_ts <= :now AND b.end_ts > :now
            """;

    private final NamedParameterJdbcTemplate jdbc;

    DeviceBookingQueries(NamedParameterJdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    /** DIGITAL-Räume, in denen gerade eine eingecheckte Buchung läuft. */
    Set<Long> digitalRoomsInUse(Instant now) {
        List<Long> ids = jdbc.queryForList("""
                SELECT DISTINCT b.room_id FROM booking b JOIN room r ON r.id = b.room_id
                WHERE r.access_type = 'DIGITAL' AND
                """ + IN_USE, new MapSqlParameterSource("now", Timestamp.from(now)), Long.class);
        return new HashSet<>(ids);
    }

    /** Zugangsart des Raums; leer, wenn es ihn nicht gibt. */
    Optional<String> accessType(long roomId) {
        return jdbc.queryForList("SELECT access_type FROM room WHERE id = :id", new MapSqlParameterSource("id", roomId),
                String.class).stream().findFirst();
    }

    boolean isDigital(long roomId) {
        Boolean digital = jdbc.queryForObject("SELECT EXISTS (SELECT 1 FROM room WHERE id = :id AND access_type = 'DIGITAL')",
                new MapSqlParameterSource("id", roomId), Boolean.class);
        return Boolean.TRUE.equals(digital);
    }

    /**
     * Buchende Person der laufenden eingecheckten Buchung; leer, wenn keine läuft oder die Buchung anonymisiert
     * ist. Höchstens eine, weil sich aktive Buchungen eines Raums nicht überschneiden.
     */
    Optional<Long> runningCheckInOwner(long roomId, Instant now) {
        List<Long> owners = jdbc.queryForList("SELECT b.user_id FROM booking b WHERE b.room_id = :room AND " + IN_USE,
                new MapSqlParameterSource("room", roomId).addValue("now", Timestamp.from(now)), Long.class);
        return owners.stream().filter(java.util.Objects::nonNull).findFirst();
    }

    /** Tür-PIN einer Buchung; {@code status} ist der gespeicherte Buchungsstatus. */
    record DoorPinRow(long bookingId, long roomId, Long userId, Instant start, Instant end, Instant checkinDeadline,
            String status, String pinEncrypted, boolean pinValid) {
    }

    private static final String DOOR_PIN_COLUMNS = """
            b.id, b.room_id, b.user_id, b.start_ts, b.end_ts, b.checkin_deadline, b.status, b.door_pin_encrypted,
            b.door_pin_valid
            """;

    private static final RowMapper<DoorPinRow> DOOR_PIN_ROW = (rs, rowNum) -> new DoorPinRow(rs.getLong("id"),
            rs.getLong("room_id"), rs.getObject("user_id", Long.class), rs.getTimestamp("start_ts").toInstant(),
            rs.getTimestamp("end_ts").toInstant(), rs.getTimestamp("checkin_deadline").toInstant(),
            rs.getString("status"), rs.getString("door_pin_encrypted"), rs.getBoolean("door_pin_valid"));

    /** Tür-PIN der Buchung, gültig oder nicht; leer, wenn sie keinen hat oder der Raum nicht (mehr) DIGITAL ist. */
    Optional<DoorPinRow> doorPin(long bookingId) {
        return doorPin(bookingId, true);
    }

    /**
     * Wie {@link #doorPin(long)}, mit {@code digitalOnly = false} auch in Räumen, die nicht mehr DIGITAL sind: Nach
     * einer Änderung der Zugangsart muss das Türsystem den alten PIN noch löschen können (INT-96).
     */
    Optional<DoorPinRow> doorPin(long bookingId, boolean digitalOnly) {
        return jdbc.query("SELECT " + DOOR_PIN_COLUMNS + """
                        FROM booking b JOIN room r ON r.id = b.room_id
                        WHERE b.id = :id AND b.door_pin_encrypted IS NOT NULL
                        """ + (digitalOnly ? " AND r.access_type = 'DIGITAL'" : ""),
                new MapSqlParameterSource("id", bookingId), DOOR_PIN_ROW).stream().findFirst();
    }

    /** Gültige Tür-PINs eines Raums von Buchungen, die noch nicht zu Ende sind, nach Beginn sortiert. */
    List<DoorPinRow> validDoorPins(long roomId, Instant now) {
        return jdbc.query("SELECT " + DOOR_PIN_COLUMNS + """
                        FROM booking b
                        WHERE b.room_id = :room AND b.door_pin_valid AND b.end_ts > :now
                        ORDER BY b.start_ts
                        """, new MapSqlParameterSource("room", roomId).addValue("now", Timestamp.from(now)),
                DOOR_PIN_ROW);
    }

    /**
     * Tür-PINs von Buchungen des Raums, die mangels Check-in freigegeben wurden und deren Zeitraum gerade läuft, nach
     * Beginn sortiert. Die Tür kennt diese PINs nicht mehr; der Simulator nennt damit aber den Grund „Frist
     * abgelaufen“ statt „PIN ungültig“, wie der Check-in in der App (410 auch bei RELEASED, INT-31, INT-36).
     */
    List<DoorPinRow> releasedDoorPins(long roomId, Instant now) {
        return jdbc.query("SELECT " + DOOR_PIN_COLUMNS + """
                        FROM booking b
                        WHERE b.room_id = :room AND b.status = 'RELEASED' AND b.door_pin_encrypted IS NOT NULL
                          AND b.start_ts <= :now AND b.end_ts > :now
                        ORDER BY b.start_ts
                        """, new MapSqlParameterSource("room", roomId).addValue("now", Timestamp.from(now)),
                DOOR_PIN_ROW);
    }

    /**
     * Buchung nach einer angenommenen PIN-Eingabe, wie sie der Simulator dem Admin zeigt (INT-36): Raum, Person (nur
     * der Name, wie in „Alle Buchungen“; leer nach der Anonymisierung) und Check-in. Ohne PIN, ohne E-Mail.
     */
    record DoorEntryBooking(long bookingId, long roomId, String roomName, String userName, Instant start,
            Instant end, Instant checkedInAt, String checkinSource) {
    }

    Optional<DoorEntryBooking> doorEntryBooking(long bookingId) {
        return jdbc.query("""
                        SELECT b.id, b.room_id, r.name AS room_name, u.name AS user_name, b.start_ts, b.end_ts,
                               b.checked_in_at, b.checkin_source
                        FROM booking b JOIN room r ON r.id = b.room_id LEFT JOIN app_user u ON u.id = b.user_id
                        WHERE b.id = :id
                        """, new MapSqlParameterSource("id", bookingId), (rs, rowNum) -> {
                    Timestamp checkedInAt = rs.getTimestamp("checked_in_at");
                    return new DoorEntryBooking(rs.getLong("id"), rs.getLong("room_id"), rs.getString("room_name"),
                            rs.getString("user_name"), rs.getTimestamp("start_ts").toInstant(),
                            rs.getTimestamp("end_ts").toInstant(), checkedInAt == null ? null : checkedInAt.toInstant(),
                            rs.getString("checkin_source"));
                }).stream().findFirst();
    }

    boolean isInUse(long roomId, Instant now) {
        Boolean inUse = jdbc.queryForObject("SELECT EXISTS (SELECT 1 FROM booking b WHERE b.room_id = :room AND "
                        + IN_USE + ")",
                new MapSqlParameterSource("room", roomId).addValue("now", Timestamp.from(now)), Boolean.class);
        return Boolean.TRUE.equals(inUse);
    }
}
