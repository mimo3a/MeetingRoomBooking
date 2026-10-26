package at.mci.meetingroombooking.devices;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.HashSet;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;

/**
 * Lesende Abfragen auf {@code room} und {@code booking}, die die Geräte brauchen. Ein Raum ist „in Benutzung“,
 * solange eine eingecheckte Buchung läuft (CLAUDE.md, Raumstatus „belegt“). Nur DIGITAL-Räume haben Geräte.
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

    boolean isInUse(long roomId, Instant now) {
        Boolean inUse = jdbc.queryForObject("SELECT EXISTS (SELECT 1 FROM booking b WHERE b.room_id = :room AND "
                        + IN_USE + ")",
                new MapSqlParameterSource("room", roomId).addValue("now", Timestamp.from(now)), Boolean.class);
        return Boolean.TRUE.equals(inUse);
    }
}
