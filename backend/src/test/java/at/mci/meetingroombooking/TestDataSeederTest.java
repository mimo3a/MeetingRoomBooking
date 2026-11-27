package at.mci.meetingroombooking;

import static org.assertj.core.api.Assertions.assertThat;

import at.mci.meetingroombooking.analytics.StatsResponse;
import at.mci.meetingroombooking.analytics.StatsService;
import at.mci.meetingroombooking.booking.BookingRepository;
import at.mci.meetingroombooking.config.TestDataSeeder;
import at.mci.meetingroombooking.identity.UserRepository;
import at.mci.meetingroombooking.roomstate.RoomStateEventRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.DefaultApplicationArguments;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;

/** Zusätzliche Testdaten für die Testinstanz (INT-103) auf den Demo-Daten, gegen PostgreSQL. */
@SpringBootTest(properties = "demo.test-data=true")
@ActiveProfiles("dev")
@Import(TestcontainersConfiguration.class)
class TestDataSeederTest {

    @Autowired TestDataSeeder seeder;
    @Autowired UserRepository users;
    @Autowired BookingRepository bookings;
    @Autowired RoomStateEventRepository events;
    @Autowired JdbcTemplate jdbc;

    private int count(String sql) {
        return jdbc.queryForObject(sql, Integer.class);
    }

    @Test
    void addsPeopleHistoryWithStateEventsAndFutureBookings() {
        assertThat(users.count()).isEqualTo(5 + 12);
        assertThat(count("SELECT count(*) FROM booking WHERE end_ts < now() - interval '7 days'"))
                .isGreaterThan(200);
        assertThat(count("SELECT count(*) FROM booking WHERE status = 'COMPLETED' AND checkin_source = 'DOOR_SYSTEM'"))
                .isPositive();
        assertThat(count("SELECT count(*) FROM booking WHERE status = 'RELEASED'")).isPositive();
        assertThat(count("SELECT count(*) FROM booking WHERE status = 'CANCELLED'")).isPositive();
        assertThat(count("SELECT count(*) FROM room_state_event WHERE state = 'OCCUPIED'")).isGreaterThan(100);
        assertThat(count("SELECT count(*) FROM booking WHERE status = 'RESERVED' AND start_ts > now()"))
                .isGreaterThan(50);
    }

    @Test
    void everyDemoAccountHasUpcomingBookings() {
        for (String email : java.util.List.of("lena@demo.mci.local", "max@demo.mci.local", "sara@demo.mci.local",
                "tom@demo.mci.local", "admin@demo.mci.local")) {
            assertThat(jdbc.queryForObject("""
                    SELECT count(*) FROM booking b JOIN app_user u ON u.id = b.user_id
                    WHERE u.email = ? AND b.status = 'RESERVED' AND b.start_ts > now()
                    """, Integer.class, email)).as(email).isGreaterThanOrEqualTo(3);
        }
    }

    @Test
    void respectsStudentFlagAndParallelLimit() {
        assertThat(count("""
                SELECT count(*) FROM booking b JOIN app_user u ON u.id = b.user_id JOIN room r ON r.id = b.room_id
                WHERE u.role = 'STUDENT' AND NOT r.student_bookable
                """)).isZero();
        // Höchstens 2 gleichzeitig (pro Zeitpunkt): Am Beginn jeder aktiven Buchung laufen höchstens 2 der Person
        assertThat(count("""
                SELECT count(*) FROM booking a
                WHERE a.status IN ('RESERVED', 'CHECKED_IN')
                  AND (SELECT count(*) FROM booking o
                       WHERE o.user_id = a.user_id AND o.status IN ('RESERVED', 'CHECKED_IN')
                         AND o.start_ts <= a.start_ts AND a.start_ts < o.end_ts) > 2
                """)).isZero();
        // Kein Raum doppelt belegt, auch nicht in der Vergangenheit
        assertThat(count("""
                SELECT count(*) FROM booking a JOIN booking o ON o.room_id = a.room_id AND o.id > a.id
                WHERE a.status <> 'CANCELLED' AND o.status <> 'CANCELLED'
                  AND o.start_ts < a.end_ts AND a.start_ts < o.end_ts
                """)).isZero();
    }

    @Test
    void createsRunningAndAutoCancelledSeries() {
        assertThat(jdbc.queryForList("SELECT status FROM booking_series ORDER BY id", String.class))
                .containsExactly("ACTIVE", "ACTIVE", "AUTO_CANCELLED");
        assertThat(count("""
                SELECT count(*) FROM booking b JOIN booking_series s ON s.id = b.series_id
                WHERE s.status = 'ACTIVE' AND b.status = 'RESERVED' AND b.start_ts > now()
                """)).isGreaterThanOrEqualTo(8);
        assertThat(count("""
                SELECT count(*) FROM booking b JOIN booking_series s ON s.id = b.series_id
                WHERE s.status = 'AUTO_CANCELLED' AND b.status = 'RELEASED'
                """)).isEqualTo(2);
    }

    @Test
    void statisticsShowUtilisationAndGhostRate(@Autowired StatsService stats) {
        StatsResponse response = stats.stats(null, null, "day", null);
        assertThat(response.summary().utilizationPercent()).isPositive();
        assertThat(response.summary().ghostRatePercent()).isPositive();
        assertThat(response.top()).isNotEmpty();
    }

    @Test
    void runningAgainAddsNothing() {
        long before = bookings.count();
        long eventsBefore = events.count();

        seeder.run(new DefaultApplicationArguments());

        assertThat(bookings.count()).isEqualTo(before);
        assertThat(events.count()).isEqualTo(eventsBefore);
        assertThat(users.count()).isEqualTo(5 + 12);
    }
}
