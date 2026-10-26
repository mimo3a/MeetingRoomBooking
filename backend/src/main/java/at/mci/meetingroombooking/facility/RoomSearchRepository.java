package at.mci.meetingroombooking.facility;

import at.mci.meetingroombooking.roomstate.RoomState;
import at.mci.meetingroombooking.roomstate.RoomStateSql;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;

/**
 * Raumsuche als native SQL gegen {@code room} und {@code booking} (CLAUDE.md, Persistenz-Leitplanken).
 * Liefert nur IDs, Status und nächste Buchung; die Räume selbst lädt der Service über JPA.
 *
 * <p>Der Status wird berechnet, nicht gespeichert; die Regel steht in {@link RoomStateSql} und gilt ebenso für
 * {@code RoomStateService}. Eine RESERVED-Buchung mit abgelaufener Frist zählt nirgends mehr, auch wenn der
 * Freigabe-Job noch nicht gelaufen ist.
 */
@Repository
class RoomSearchRepository {

    /**
     * Status jetzt, die laufende Buchung, aus der er folgt (bei frei leer), und die nächste aktive Buchung, die nach
     * jetzt beginnt (falls es eine gibt).
     */
    record Occupancy(RoomState state, CurrentBooking currentBooking, NextBooking nextBooking) {
    }

    /** Eine Seite der Suche in Sortierreihenfolge; {@code total} zählt alle Treffer. */
    record Page(Map<Long, Occupancy> occupancyByRoomId, long total) {
    }

    private static final String SELECT_OCCUPANCY = """
            SELECT r.id,
                   %s AS state,
                   cb.start_ts AS current_start,
                   cb.end_ts AS current_end,
                   nb.start_ts AS next_start,
                   nb.end_ts AS next_end
            """.formatted(RoomStateSql.STATE);

    private static final String FROM_ROOM = """
            FROM room r
            JOIN floor f ON f.id = r.floor_id
            JOIN building bu ON bu.id = f.building_id
            %s\
            LEFT JOIN LATERAL (SELECT b.start_ts, b.end_ts FROM booking b
                               WHERE b.room_id = r.id AND b.status IN ('RESERVED', 'CHECKED_IN')
                                 AND b.start_ts > :now
                               ORDER BY b.start_ts LIMIT 1) nb ON TRUE
            """.formatted(RoomStateSql.runningBookingJoin("r.id"));

    private final NamedParameterJdbcTemplate jdbc;

    RoomSearchRepository(NamedParameterJdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    /** Aktive Räume in aktiven Gebäuden, gefiltert, sortiert und auf eine Seite begrenzt. */
    Page search(RoomSearchCriteria criteria, boolean studentsOnly, Instant now) {
        MapSqlParameterSource params = new MapSqlParameterSource("now", Timestamp.from(now));
        StringBuilder where = new StringBuilder("WHERE r.active AND bu.active\n");
        if (studentsOnly) {
            where.append("AND r.student_bookable\n");
        }
        if (criteria.buildingId() != null) {
            where.append("AND bu.id = :building\n");
            params.addValue("building", criteria.buildingId());
        }
        if (criteria.minSeats() != null) {
            where.append("AND r.seats >= :minSeats\n");
            params.addValue("minSeats", criteria.minSeats());
        }
        if (criteria.accessibleOnly()) {
            where.append("AND r.accessible\n");
        }
        if (!criteria.tagIds().isEmpty()) {
            where.append("""
                    AND (SELECT count(*) FROM room_tag rt
                         WHERE rt.room_id = r.id AND rt.tag_id IN (:tags)) = :tagCount
                    """);
            params.addValue("tags", criteria.tagIds());
            params.addValue("tagCount", criteria.tagIds().size());
        }
        if (criteria.from() != null) {
            where.append("""
                    AND NOT EXISTS (SELECT 1 FROM booking b
                                    WHERE b.room_id = r.id
                                      AND (b.status = 'CHECKED_IN'
                                           OR (b.status = 'RESERVED' AND b.checkin_deadline > :now))
                                      AND b.start_ts < :to AND b.end_ts > :from)
                    """);
            params.addValue("from", Timestamp.from(criteria.from()));
            params.addValue("to", Timestamp.from(criteria.to()));
        }
        params.addValue("limit", criteria.size());
        params.addValue("offset", (long) criteria.page() * criteria.size());

        String sql = SELECT_OCCUPANCY + ", count(*) OVER () AS total\n" + FROM_ROOM + where
                + "ORDER BY " + criteria.sort().column() + (criteria.descending() ? " DESC" : " ASC")
                + ", r.name, r.id\nLIMIT :limit OFFSET :offset";

        Map<Long, Occupancy> occupancy = new LinkedHashMap<>();
        List<Long> totals = new ArrayList<>();
        jdbc.query(sql, params, rs -> {
            occupancy.put(rs.getLong("id"), mapOccupancy(rs));
            totals.add(rs.getLong("total"));
        });
        if (!totals.isEmpty()) {
            return new Page(occupancy, totals.get(0));
        }
        // Seite hinter dem letzten Treffer: die Gesamtzahl kommt dann nicht mehr über die Fensterfunktion
        Long total = criteria.page() == 0 ? Long.valueOf(0)
                : jdbc.queryForObject("SELECT count(*)\n" + FROM_ROOM + where, params, Long.class);
        return new Page(occupancy, total == null ? 0 : total);
    }

    /** Status und nächste Buchung für einzelne Räume, unabhängig von Filtern. */
    Map<Long, Occupancy> occupancy(Collection<Long> roomIds, Instant now) {
        Map<Long, Occupancy> occupancy = new LinkedHashMap<>();
        if (roomIds.isEmpty()) {
            return occupancy;
        }
        MapSqlParameterSource params = new MapSqlParameterSource("now", Timestamp.from(now))
                .addValue("ids", roomIds);
        jdbc.query(SELECT_OCCUPANCY + FROM_ROOM + "WHERE r.id IN (:ids)", params,
                rs -> {
                    occupancy.put(rs.getLong("id"), mapOccupancy(rs));
                });
        return occupancy;
    }

    private static Occupancy mapOccupancy(ResultSet rs) throws SQLException {
        OffsetDateTime currentStart = rs.getObject("current_start", OffsetDateTime.class);
        OffsetDateTime currentEnd = rs.getObject("current_end", OffsetDateTime.class);
        CurrentBooking current = currentStart == null ? null
                : new CurrentBooking(currentStart.toInstant(), currentEnd.toInstant());
        OffsetDateTime nextStart = rs.getObject("next_start", OffsetDateTime.class);
        OffsetDateTime nextEnd = rs.getObject("next_end", OffsetDateTime.class);
        NextBooking next = nextStart == null ? null : new NextBooking(nextStart.toInstant(), nextEnd.toInstant());
        return new Occupancy(RoomState.valueOf(rs.getString("state")), current, next);
    }
}
