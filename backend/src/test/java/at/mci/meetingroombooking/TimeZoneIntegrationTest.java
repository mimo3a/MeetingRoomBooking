package at.mci.meetingroombooking;

import static org.assertj.core.api.Assertions.assertThat;

import at.mci.meetingroombooking.booking.Booking;
import at.mci.meetingroombooking.booking.BookingRepository;
import at.mci.meetingroombooking.facility.AccessType;
import at.mci.meetingroombooking.facility.Building;
import at.mci.meetingroombooking.facility.BuildingRepository;
import at.mci.meetingroombooking.facility.Floor;
import at.mci.meetingroombooking.facility.FloorRepository;
import at.mci.meetingroombooking.facility.OpeningHours;
import at.mci.meetingroombooking.facility.OpeningHoursRepository;
import at.mci.meetingroombooking.facility.Room;
import at.mci.meetingroombooking.facility.RoomRepository;
import at.mci.meetingroombooking.identity.Role;
import at.mci.meetingroombooking.identity.User;
import at.mci.meetingroombooking.identity.UserRepository;
import jakarta.persistence.EntityManager;
import java.time.DayOfWeek;
import java.time.Instant;
import java.time.LocalTime;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.time.temporal.ChronoUnit;
import java.util.TimeZone;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.jdbc.AutoConfigureTestDatabase;
import org.springframework.boot.test.autoconfigure.orm.jpa.DataJpaTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;

/**
 * Bug INT-90: Uhrzeiten und Zeitpunkte dürfen nicht von der Zeitzone der JVM abhängen. Die Tests stellen die
 * JVM auf Europe/Vienna (wie auf den Laptops im Team) und prüfen die Rohwerte in der Datenbank.
 */
@DataJpaTest
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@Import(TestcontainersConfiguration.class)
class TimeZoneIntegrationTest {

    @Autowired BuildingRepository buildings;
    @Autowired FloorRepository floors;
    @Autowired RoomRepository rooms;
    @Autowired UserRepository users;
    @Autowired OpeningHoursRepository openingHours;
    @Autowired BookingRepository bookings;
    @Autowired EntityManager entityManager;
    @Autowired JdbcTemplate jdbc;

    private TimeZone previousDefault;
    private Building building;

    @BeforeEach
    void setUp() {
        previousDefault = TimeZone.getDefault();
        TimeZone.setDefault(TimeZone.getTimeZone("Europe/Vienna"));
        building = buildings.save(new Building("MCI I", "Universitätsstraße 15, 6020 Innsbruck"));
    }

    @AfterEach
    void restoreTimeZone() {
        TimeZone.setDefault(previousDefault);
    }

    @Test
    void openingHoursAreStoredAndReadWithoutShift() {
        OpeningHours saved = openingHours.saveAndFlush(
                OpeningHours.forBuilding(building, DayOfWeek.MONDAY, LocalTime.MIDNIGHT, LocalTime.of(23, 59)));
        entityManager.clear();

        String stored = jdbc.queryForObject(
                "SELECT open_time::text || '-' || close_time::text FROM opening_hours WHERE id = ?", String.class,
                saved.getId());
        assertThat(stored).isEqualTo("00:00:00-23:59:00");

        OpeningHours reloaded = openingHours.findById(saved.getId()).orElseThrow();
        assertThat(reloaded.getOpenTime()).isEqualTo(LocalTime.MIDNIGHT);
        assertThat(reloaded.getCloseTime()).isEqualTo(LocalTime.of(23, 59));
    }

    @Test
    void bookingInstantsStayUtc() {
        Floor floor = floors.save(new Floor(building, 1, "1. OG"));
        Room room = rooms.save(new Room(floor, "101", 8, AccessType.OPEN));
        User user = users.save(new User("Test Nutzer", "test@mci.edu", "{bcrypt}hash", Role.USER));
        Instant start = Instant.parse("2026-11-02T08:00:00Z");
        Booking saved = bookings.saveAndFlush(new Booking(room, user, start, start.plus(1, ChronoUnit.HOURS),
                start.plus(5, ChronoUnit.MINUTES)));
        entityManager.clear();

        OffsetDateTime stored = jdbc.queryForObject(
                "SELECT start_ts AT TIME ZONE 'UTC' FROM booking WHERE id = ?",
                (rs, row) -> rs.getObject(1, java.time.LocalDateTime.class).atOffset(ZoneOffset.UTC), saved.getId());
        assertThat(stored.toInstant()).isEqualTo(start);
        assertThat(bookings.findById(saved.getId()).orElseThrow().getStart()).isEqualTo(start);
    }
}
