package at.mci.meetingroombooking.booking;

import java.sql.Array;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;

/**
 * Kandidaten für die Alternativvorschläge als native SQL (INT-25, CLAUDE.md „Persistenz-Leitplanken“): alle Räume im
 * Gebäude des Wunschraums mit Tags, Plätzen, Gehzeit, Student-Flag, Aktiv-Status und der Öffnungszeit am Tag der
 * Wunschzeit, dazu die Buchungen, die diese Räume an dem Tag halten. Zwei Abfragen, unabhängig von der Zahl der Räume.
 * Ausgewählt wird in Java ({@link AlternativeSelection}), damit die Regeln dieselben sind wie beim Buchen.
 */
@Repository
class AlternativesRepository {

    /**
     * Wunschraum und die aktiven Räume seines Gebäudes. Der Wunschraum steht immer dabei (auch deaktiviert), damit der
     * Dienst ihn wie {@code POST /bookings} mit 404 ablehnen kann. Öffnungszeit wie in {@code BookingService}: ein
     * Eintrag des Raums für den Wochentag überschreibt den des Gebäudes, keiner = geschlossen. Tags als zwei Arrays in
     * derselben Reihenfolge (ID und Name, für {@code missingTags}).
     */
    private static final String ROOMS = """
            SELECT r.id, r.name, r.seats, r.walk_minutes, r.student_bookable,
                   r.active AND bu.active AS bookable,
                   bu.id AS building_id, bu.name AS building_name,
                   ARRAY(SELECT rt.tag_id FROM room_tag rt WHERE rt.room_id = r.id ORDER BY rt.tag_id) AS tag_ids,
                   ARRAY(SELECT t.name FROM room_tag rt JOIN tag t ON t.id = rt.tag_id WHERE rt.room_id = r.id
                         ORDER BY rt.tag_id) AS tag_names,
                   coalesce(rh.open_time, bh.open_time) AS open_time,
                   coalesce(rh.close_time, bh.close_time) AS close_time
            FROM room w
            JOIN floor wf ON wf.id = w.floor_id
            JOIN floor f ON f.building_id = wf.building_id
            JOIN room r ON r.floor_id = f.id
            JOIN building bu ON bu.id = f.building_id
            LEFT JOIN opening_hours rh ON rh.room_id = r.id AND rh.weekday = :weekday
            LEFT JOIN opening_hours bh ON bh.building_id = bu.id AND bh.weekday = :weekday
            WHERE w.id = :roomId AND (r.id = w.id OR (r.active AND bu.active))
            ORDER BY r.id
            """;

    /**
     * Buchungen, die die Räume am Tag halten: CHECKED_IN sowie RESERVED mit laufender Frist, wie Raumsuche und Limit.
     * Eine abgelaufene Reservierung sperrt den Zeitraum zwar noch über {@code ex_booking_no_overlap}, aber
     * {@code POST /bookings} gibt sie vor dem Anlegen frei (INT-30); sie zählt deshalb nicht.
     */
    private static final String BUSY = """
            SELECT b.room_id, b.start_ts, b.end_ts
            FROM booking b
            WHERE b.room_id IN (:roomIds)
              AND b.start_ts < :dayEnd AND b.end_ts > :dayStart
              AND (b.status = 'CHECKED_IN' OR (b.status = 'RESERVED' AND b.checkin_deadline > :now))
            ORDER BY b.room_id, b.start_ts
            """;

    private final NamedParameterJdbcTemplate jdbc;

    AlternativesRepository(NamedParameterJdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    /**
     * Räume im Gebäude des Raums {@code roomId} mit Öffnungszeit und Belegung am Kalendertag {@code day} (Wiener
     * Zeit); leer, wenn es den Raum nicht gibt.
     */
    List<CandidateRoom> roomsOfBuilding(long roomId, LocalDate day, Instant now) {
        record Row(long id, String name, int seats, int walkMinutes, boolean studentBookable, boolean active,
                long buildingId, String buildingName, Map<Long, String> tags, LocalTime open, LocalTime close) {
        }
        List<Row> rows = jdbc.query(ROOMS, new MapSqlParameterSource("roomId", roomId)
                .addValue("weekday", day.getDayOfWeek().getValue()), (rs, index) -> new Row(rs.getLong("id"),
                        rs.getString("name"), rs.getInt("seats"), rs.getInt("walk_minutes"),
                        rs.getBoolean("student_bookable"), rs.getBoolean("bookable"), rs.getLong("building_id"),
                        rs.getString("building_name"), tags(rs.getArray("tag_ids"), rs.getArray("tag_names")),
                        rs.getObject("open_time", LocalTime.class), rs.getObject("close_time", LocalTime.class)));
        if (rows.isEmpty()) {
            return List.of();
        }

        Map<Long, List<TimeSlot>> busy = new HashMap<>();
        MapSqlParameterSource params = new MapSqlParameterSource("roomIds", rows.stream().map(Row::id).toList())
                .addValue("dayStart", utc(day.atStartOfDay(TimelineService.MCI_ZONE).toInstant()))
                .addValue("dayEnd", utc(day.plusDays(1).atStartOfDay(TimelineService.MCI_ZONE).toInstant()))
                .addValue("now", utc(now));
        jdbc.query(BUSY, params, rs -> {
            busy.computeIfAbsent(rs.getLong("room_id"), id -> new ArrayList<>()).add(new TimeSlot(
                    rs.getObject("start_ts", OffsetDateTime.class).toInstant(),
                    rs.getObject("end_ts", OffsetDateTime.class).toInstant()));
        });

        return rows.stream().map(row -> new CandidateRoom(row.id(), row.name(), row.buildingId(), row.buildingName(),
                row.seats(), row.walkMinutes(), row.active(), row.studentBookable(), row.tags(), row.open(),
                row.close(), List.copyOf(busy.getOrDefault(row.id(), List.of())))).toList();
    }

    private static OffsetDateTime utc(Instant instant) {
        return instant.atOffset(ZoneOffset.UTC);
    }

    /** Tags aus den beiden Arrays der Abfrage (gleiche Reihenfolge), ID auf Name. */
    private static Map<Long, String> tags(Array ids, Array names) throws SQLException {
        List<Object> idValues = values(ids);
        List<Object> nameValues = values(names);
        Map<Long, String> tags = new LinkedHashMap<>();
        for (int i = 0; i < idValues.size(); i++) {
            tags.put(((Number) idValues.get(i)).longValue(), (String) nameValues.get(i));
        }
        return tags;
    }

    private static List<Object> values(Array array) throws SQLException {
        List<Object> values = new ArrayList<>();
        if (array == null) {
            return values;
        }
        try (ResultSet rows = array.getResultSet()) {
            while (rows.next()) {
                // Spalte 1 ist der Index, Spalte 2 der Wert (java.sql.Array#getResultSet)
                values.add(rows.getObject(2));
            }
        }
        return values;
    }
}
