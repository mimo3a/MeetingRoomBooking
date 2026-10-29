package at.mci.meetingroombooking.analytics;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.List;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;

/**
 * Statistik als native SQL auf {@code booking}, {@code room_state_event} und {@code opening_hours} (CLAUDE.md,
 * Persistenz-Leitplanken). Liefert nur Summen pro Raum, Zeiteinheit oder Wochentag/Stunde, keine Nutzerdaten.
 *
 * <p>Gemeinsame Bausteine aller Abfragen:
 * <ul>
 *   <li>{@code p}: Zeitraum {@code [f, t)} und {@code n} = jetzt</li>
 *   <li>{@code rooms}: aktive Räume aktiver Gebäude, dazu deaktivierte mit Buchungen im Zeitraum (sonst
 *       verschwände ihre Historie); optional nur ein Gebäude</li>
 *   <li>{@code occupied}: Zeitspannen im Status OCCUPIED. Ein Status gilt bis zum nächsten Event des Raums
 *       (INT-30), das letzte bis zum Ende des Zeitraums; alles auf den Zeitraum zugeschnitten.</li>
 * </ul>
 * Öffnungszeiten sind Ortszeiten (Europe/Vienna); ein Raum-Eintrag überschreibt das Gebäude für den Wochentag, wie
 * in der Timeline. Es gelten die heutigen Öffnungszeiten, auch für vergangene Tage (es gibt keine Historie).
 */
@Repository
class StatsRepository {

    /** Ortszeit des MCI, wie {@code TimelineService.MCI_ZONE}. */
    static final String ZONE = "'Europe/Vienna'";

    /** Buchungen, die zählen: alles außer storniert. */
    private static final String COUNTED = "b.status <> 'CANCELLED'";

    /** No-Show: freigegeben, oder Frist abgelaufen, bevor der Freigabe-Job lief. */
    private static final String NO_SHOW =
            "(b.status = 'RELEASED' OR (b.status = 'RESERVED' AND b.checkin_deadline <= p.n))";

    record RoomRow(long roomId, String roomName, long buildingId, String buildingName, int seats, boolean active,
            double openSeconds, double occupiedSeconds, double bookedOpenSeconds, long bookings,
            double bookedSeconds, long noShows, long decided) {
    }

    record BucketRow(LocalDate start, long bookings, double bookedSeconds) {
    }

    record CellRow(int weekday, int hour, double occupiedSeconds) {
    }

    private final NamedParameterJdbcTemplate jdbc;

    StatsRepository(NamedParameterJdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    /** Kennzahlen pro Raum, sortiert nach Gebäude, Raumname, ID. */
    List<RoomRow> rooms(Instant from, Instant to, Instant now, Long buildingId) {
        String sql = base(buildingId) + """
                ,
                booked AS (
                    SELECT b.room_id, tstzrange(b.start_ts, b.end_ts) * tstzrange(p.f, p.t) AS r
                    FROM booking b JOIN rooms ro ON ro.id = b.room_id CROSS JOIN p
                    WHERE %1$s AND b.start_ts < p.t AND b.end_ts > p.f
                ),
                intervals AS (
                    SELECT room_id, 'OCCUPIED' AS kind, r FROM occupied WHERE NOT isempty(r)
                    UNION ALL
                    SELECT room_id, 'BOOKED', r FROM booked WHERE NOT isempty(r)
                ),
                days AS (
                    SELECT d::date AS day
                    FROM p CROSS JOIN generate_series((p.f AT TIME ZONE %2$s)::date,
                                                      ((p.t - interval '1 microsecond') AT TIME ZONE %2$s)::date,
                                                      interval '1 day') AS d
                ),
                windows AS (
                    SELECT ro.id AS room_id, d.day,
                           tstzrange((d.day + coalesce(rh.open_time, bh.open_time)) AT TIME ZONE %2$s,
                                     (d.day + coalesce(rh.close_time, bh.close_time)) AT TIME ZONE %2$s)
                               * tstzrange(p.f, p.t) AS w
                    FROM rooms ro
                    CROSS JOIN days d
                    CROSS JOIN p
                    LEFT JOIN opening_hours rh ON rh.room_id = ro.id AND rh.weekday = extract(isodow FROM d.day)
                    LEFT JOIN opening_hours bh ON bh.building_id = ro.building_id
                                              AND bh.weekday = extract(isodow FROM d.day)
                    WHERE coalesce(rh.open_time, bh.open_time) IS NOT NULL
                ),
                opening AS (
                    SELECT room_id, sum(extract(epoch FROM upper(w) - lower(w))) AS seconds
                    FROM windows WHERE NOT isempty(w)
                    GROUP BY room_id
                ),
                -- Zeitspannen nach Kalendertag aufteilen und mit dem Öffnungsfenster dieses Tages schneiden.
                -- MATERIALIZED, damit der Join über (Raum, Tag) als Hash-Join läuft; sonst verbindet der Planer
                -- nur über den Raum und prüft jede Zeitspanne gegen jeden Tag (INT-39, Lasttest).
                split AS MATERIALIZED (
                    SELECT i.room_id, i.kind, i.r, d::date AS day
                    FROM intervals i
                    CROSS JOIN LATERAL generate_series((lower(i.r) AT TIME ZONE %2$s)::date,
                                                       (upper(i.r) AT TIME ZONE %2$s)::date,
                                                       interval '1 day') AS d
                ),
                within AS (
                    SELECT s.room_id, s.kind,
                           sum(extract(epoch FROM upper(s.r * w.w) - lower(s.r * w.w))) AS seconds
                    FROM split s
                    JOIN windows w ON w.room_id = s.room_id AND w.day = s.day
                    WHERE s.r && w.w
                    GROUP BY s.room_id, s.kind
                ),
                counts AS (
                    SELECT b.room_id,
                           count(*) AS bookings,
                           sum(extract(epoch FROM b.end_ts - b.start_ts)) AS booked_seconds,
                           count(*) FILTER (WHERE %3$s) AS no_shows,
                           count(*) FILTER (WHERE %3$s OR b.status IN ('CHECKED_IN', 'COMPLETED')) AS decided
                    FROM booking b JOIN rooms ro ON ro.id = b.room_id CROSS JOIN p
                    WHERE %1$s AND b.start_ts >= p.f AND b.start_ts < p.t
                    GROUP BY b.room_id
                )
                SELECT ro.id, ro.name, ro.building_id, ro.building_name, ro.seats, ro.active,
                       coalesce(op.seconds, 0) AS open_seconds,
                       coalesce(oc.seconds, 0) AS occupied_seconds,
                       coalesce(bk.seconds, 0) AS booked_open_seconds,
                       coalesce(c.bookings, 0) AS bookings,
                       coalesce(c.booked_seconds, 0) AS booked_seconds,
                       coalesce(c.no_shows, 0) AS no_shows,
                       coalesce(c.decided, 0) AS decided
                FROM rooms ro
                LEFT JOIN opening op ON op.room_id = ro.id
                LEFT JOIN within oc ON oc.room_id = ro.id AND oc.kind = 'OCCUPIED'
                LEFT JOIN within bk ON bk.room_id = ro.id AND bk.kind = 'BOOKED'
                LEFT JOIN counts c ON c.room_id = ro.id
                ORDER BY ro.building_name, ro.name, ro.id
                """.formatted(COUNTED, ZONE, NO_SHOW);
        return jdbc.query(sql, params(from, to, now, buildingId), (rs, i) -> new RoomRow(rs.getLong("id"),
                rs.getString("name"), rs.getLong("building_id"), rs.getString("building_name"), rs.getInt("seats"),
                rs.getBoolean("active"), rs.getDouble("open_seconds"), rs.getDouble("occupied_seconds"),
                rs.getDouble("booked_open_seconds"), rs.getLong("bookings"), rs.getDouble("booked_seconds"),
                rs.getLong("no_shows"), rs.getLong("decided")));
    }

    /** Buchungen pro Zeiteinheit (nach Beginn), nur Einheiten mit Buchungen. */
    List<BucketRow> series(Instant from, Instant to, Instant now, Long buildingId, Granularity granularity) {
        String sql = base(buildingId) + """
                SELECT (date_trunc('%1$s', b.start_ts, %2$s) AT TIME ZONE %2$s)::date AS bucket,
                       count(*) AS bookings,
                       sum(extract(epoch FROM b.end_ts - b.start_ts)) AS booked_seconds
                FROM booking b JOIN rooms ro ON ro.id = b.room_id CROSS JOIN p
                WHERE %3$s AND b.start_ts >= p.f AND b.start_ts < p.t
                GROUP BY 1
                ORDER BY 1
                """.formatted(granularity.sqlUnit(), ZONE, COUNTED);
        return jdbc.query(sql, params(from, to, now, buildingId), (rs, i) -> new BucketRow(
                rs.getObject("bucket", LocalDate.class), rs.getLong("bookings"), rs.getDouble("booked_seconds")));
    }

    /** Belegte Sekunden pro Wochentag und Stunde (Ortszeit), nur Zellen mit Belegung. */
    List<CellRow> heatmap(Instant from, Instant to, Instant now, Long buildingId) {
        String sql = base(buildingId) + """
                SELECT extract(isodow FROM g.h AT TIME ZONE %1$s)::int AS weekday,
                       extract(hour FROM g.h AT TIME ZONE %1$s)::int AS hour,
                       sum(extract(epoch FROM upper(o.r * tstzrange(g.h, g.h + interval '1 hour'))
                                             - lower(o.r * tstzrange(g.h, g.h + interval '1 hour')))) AS seconds
                FROM occupied o
                CROSS JOIN LATERAL generate_series(date_trunc('hour', lower(o.r), %1$s),
                                                   upper(o.r) - interval '1 microsecond',
                                                   interval '1 hour') AS g(h)
                WHERE NOT isempty(o.r)
                GROUP BY 1, 2
                """.formatted(ZONE);
        List<CellRow> cells = new ArrayList<>();
        jdbc.query(sql, params(from, to, now, buildingId), rs -> {
            cells.add(new CellRow(rs.getInt("weekday"), rs.getInt("hour"), rs.getDouble("seconds")));
        });
        return cells;
    }

    private static String base(Long buildingId) {
        String buildingFilter = buildingId == null ? "" : "AND bu.id = :building\n";
        return """
                WITH p AS (
                    SELECT CAST(:from AS timestamptz) AS f, CAST(:to AS timestamptz) AS t,
                           CAST(:now AS timestamptz) AS n
                ),
                rooms AS (
                    SELECT r.id, r.name, r.seats, r.active, bu.id AS building_id, bu.name AS building_name
                    FROM room r
                    JOIN floor fl ON fl.id = r.floor_id
                    JOIN building bu ON bu.id = fl.building_id
                    CROSS JOIN p
                    WHERE ((r.active AND bu.active)
                           OR EXISTS (SELECT 1 FROM booking b
                                      WHERE b.room_id = r.id AND b.start_ts < p.t AND b.end_ts > p.f))
                    %s),
                occupied AS (
                    SELECT x.room_id, tstzrange(x.at, coalesce(x.next_at, p.t)) * tstzrange(p.f, p.t) AS r
                    FROM (SELECT e.room_id, e.state, e.at,
                                 lead(e.at) OVER (PARTITION BY e.room_id ORDER BY e.at, e.id) AS next_at
                          FROM room_state_event e
                          JOIN rooms ro ON ro.id = e.room_id
                          CROSS JOIN p
                          WHERE e.at < p.t) x
                    CROSS JOIN p
                    WHERE x.state = 'OCCUPIED' AND coalesce(x.next_at, p.t) > p.f
                )
                """.formatted(buildingFilter);
    }

    private static MapSqlParameterSource params(Instant from, Instant to, Instant now, Long buildingId) {
        MapSqlParameterSource params = new MapSqlParameterSource()
                .addValue("from", from.atOffset(ZoneOffset.UTC))
                .addValue("to", to.atOffset(ZoneOffset.UTC))
                .addValue("now", now.atOffset(ZoneOffset.UTC));
        if (buildingId != null) {
            params.addValue("building", buildingId);
        }
        return params;
    }
}
