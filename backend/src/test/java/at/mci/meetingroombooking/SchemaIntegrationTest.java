package at.mci.meetingroombooking;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import at.mci.meetingroombooking.booking.Booking;
import at.mci.meetingroombooking.booking.BookingRepository;
import at.mci.meetingroombooking.booking.BookingSeries;
import at.mci.meetingroombooking.booking.BookingSeriesRepository;
import at.mci.meetingroombooking.booking.BookingStatus;
import at.mci.meetingroombooking.booking.CheckinSource;
import at.mci.meetingroombooking.booking.SeriesRhythm;
import at.mci.meetingroombooking.booking.SeriesStatus;
import at.mci.meetingroombooking.devices.Actor;
import at.mci.meetingroombooking.devices.Device;
import at.mci.meetingroombooking.devices.DeviceEvent;
import at.mci.meetingroombooking.devices.DeviceEventRepository;
import at.mci.meetingroombooking.facility.AccessType;
import at.mci.meetingroombooking.facility.Building;
import at.mci.meetingroombooking.facility.BuildingRepository;
import at.mci.meetingroombooking.facility.Floor;
import at.mci.meetingroombooking.facility.FloorRepository;
import at.mci.meetingroombooking.facility.OpeningHours;
import at.mci.meetingroombooking.facility.OpeningHoursRepository;
import at.mci.meetingroombooking.facility.Room;
import at.mci.meetingroombooking.facility.RoomRepository;
import at.mci.meetingroombooking.facility.Tag;
import at.mci.meetingroombooking.facility.TagRepository;
import at.mci.meetingroombooking.identity.PushSubscription;
import at.mci.meetingroombooking.identity.PushSubscriptionRepository;
import at.mci.meetingroombooking.identity.Role;
import at.mci.meetingroombooking.identity.User;
import at.mci.meetingroombooking.identity.UserRepository;
import at.mci.meetingroombooking.roomstate.RoomState;
import at.mci.meetingroombooking.roomstate.RoomStateEvent;
import at.mci.meetingroombooking.roomstate.RoomStateEventRepository;
import java.sql.Date;
import java.sql.Timestamp;
import java.time.DayOfWeek;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.temporal.ChronoUnit;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.jdbc.AutoConfigureTestDatabase;
import org.springframework.boot.test.autoconfigure.orm.jpa.DataJpaTest;
import org.springframework.context.annotation.Import;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;

/**
 * Prüft die Flyway-Migration gegen echte PostgreSQL: Entities passen zum Schema (ddl-auto=validate),
 * Constraints greifen, insbesondere der Doppelbuchungsschutz.
 */
@DataJpaTest
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@Import(TestcontainersConfiguration.class)
class SchemaIntegrationTest {

    private static final Instant START = Instant.parse("2026-11-02T08:00:00Z");

    @Autowired BuildingRepository buildings;
    @Autowired FloorRepository floors;
    @Autowired RoomRepository rooms;
    @Autowired TagRepository tags;
    @Autowired OpeningHoursRepository openingHours;
    @Autowired UserRepository users;
    @Autowired PushSubscriptionRepository pushSubscriptions;
    @Autowired BookingRepository bookings;
    @Autowired RoomStateEventRepository roomStateEvents;
    @Autowired DeviceEventRepository deviceEvents;
    @Autowired BookingSeriesRepository series;
    @Autowired JdbcTemplate jdbc;

    private Room room;
    private User user;

    @BeforeEach
    void setUp() {
        Building building = buildings.save(new Building("MCI I", "Universitätsstraße 15, 6020 Innsbruck"));
        Floor floor = floors.save(new Floor(building, 1, "1. OG"));
        room = rooms.save(new Room(floor, "101", 8, AccessType.DIGITAL));
        user = users.save(new User("Test Nutzer", "test@mci.edu", "{bcrypt}hash", Role.USER));
    }

    private Booking booking(Instant start, Duration duration) {
        return new Booking(room, user, start, start.plus(duration), start.plus(5, ChronoUnit.MINUTES));
    }

    @Test
    void allEntitiesCanBeSavedAndLoaded() {
        Tag beamer = tags.save(new Tag("Beamer", true));
        room.getTags().add(beamer);
        rooms.saveAndFlush(room);
        openingHours.saveAndFlush(OpeningHours.forBuilding(room.getFloor().getBuilding(), DayOfWeek.MONDAY,
                LocalTime.of(7, 0), LocalTime.of(22, 0)));
        openingHours.saveAndFlush(OpeningHours.forRoom(room, DayOfWeek.MONDAY, LocalTime.of(8, 0), LocalTime.of(18, 0)));
        pushSubscriptions.saveAndFlush(new PushSubscription(user, "https://push.example/abc", "key", "auth"));
        Booking saved = bookings.saveAndFlush(booking(START, Duration.ofHours(1)));
        saved.checkIn(START.plusSeconds(60), CheckinSource.APP);
        bookings.saveAndFlush(saved);
        roomStateEvents.saveAndFlush(new RoomStateEvent(room, RoomState.OCCUPIED, "CHECKED_IN", START));
        deviceEvents.saveAndFlush(new DeviceEvent(room, Device.DOOR, "UNLOCK", Actor.SYSTEM, START));

        assertThat(rooms.findById(room.getId())).get()
                .satisfies(r -> assertThat(r.getTags()).extracting(Tag::getName).containsExactly("Beamer"));
        assertThat(bookings.findById(saved.getId())).get()
                .satisfies(b -> assertThat(b.getStatus()).isEqualTo(BookingStatus.CHECKED_IN));
        assertThat(jdbc.queryForObject("SELECT weekday FROM opening_hours WHERE room_id = ?", Integer.class, room.getId()))
                .isEqualTo(1);
    }

    @Test
    void overlappingActiveBookingsAreRejected() {
        bookings.saveAndFlush(booking(START, Duration.ofHours(1)));

        assertThatThrownBy(() -> bookings.saveAndFlush(booking(START.plus(30, ChronoUnit.MINUTES), Duration.ofHours(1))))
                .isInstanceOf(DataIntegrityViolationException.class)
                .hasMessageContaining("ex_booking_no_overlap");
    }

    @Test
    void adjacentBookingsAreAllowed() {
        bookings.saveAndFlush(booking(START, Duration.ofHours(1)));
        bookings.saveAndFlush(booking(START.plus(1, ChronoUnit.HOURS), Duration.ofHours(1)));

        assertThat(bookings.count()).isEqualTo(2);
    }

    @Test
    void cancelledAndReleasedBookingsDoNotBlockTheRoom() {
        Booking cancelled = booking(START, Duration.ofHours(1));
        cancelled.setStatus(BookingStatus.CANCELLED);
        bookings.saveAndFlush(cancelled);
        Booking released = booking(START, Duration.ofHours(1));
        released.setStatus(BookingStatus.RELEASED);
        bookings.saveAndFlush(released);

        bookings.saveAndFlush(booking(START, Duration.ofHours(1)));

        assertThat(bookings.count()).isEqualTo(3);
    }

    @Test
    void bookingMustEndAfterStart() {
        assertThatThrownBy(() -> bookings.saveAndFlush(booking(START, Duration.ZERO)))
                .isInstanceOf(DataIntegrityViolationException.class)
                .hasMessageContaining("ck_booking_range");
    }

    @Test
    void keyboxPinOnlyForKeyboxRooms() {
        room.setKeyboxPinEncrypted("verschluesselt");

        assertThatThrownBy(() -> rooms.saveAndFlush(room))
                .isInstanceOf(DataIntegrityViolationException.class)
                .hasMessageContaining("ck_room_keybox_pin");
    }

    @Test
    void emailIsUniqueIgnoringCase() {
        assertThatThrownBy(() -> users.saveAndFlush(new User("Doppelt", "TEST@mci.edu", "hash", Role.STUDENT)))
                .isInstanceOf(DataIntegrityViolationException.class)
                .hasMessageContaining("uq_app_user_email");
    }

    @Test
    void roomWithBookingsCannotBeDeleted() {
        bookings.saveAndFlush(booking(START, Duration.ofHours(1)));

        assertThatThrownBy(() -> jdbc.update("DELETE FROM room WHERE id = ?", room.getId()))
                .isInstanceOf(DataIntegrityViolationException.class);
    }

    // ---------- Serien (V9, INT-93) ----------

    /** Serie direkt in der Tabelle, ohne Entity (für die Proben auf die Constraints). */
    private long insertSeries(Long userId, String status, Instant endedAt) {
        return jdbc.queryForObject("INSERT INTO booking_series (room_id, user_id, rhythm, first_start, "
                + "duration_minutes, until_date, status, ended_at) VALUES (?, ?, 'WEEKLY', ?, 60, ?, ?, ?) RETURNING id",
                Long.class, room.getId(), userId, Timestamp.from(START), Date.valueOf("2026-11-30"),
                status, endedAt == null ? null : Timestamp.from(endedAt));
    }

    private void attach(Booking booking, long seriesId) {
        jdbc.update("UPDATE booking SET series_id = ? WHERE id = ?", seriesId, booking.getId());
    }

    @Test
    void seriesGetsItsCreatedAtFromTheDatabaseAndFindsItsOccurrences() {
        BookingSeries saved = series.saveAndFlush(new BookingSeries(room, user, SeriesRhythm.WEEKLY, START, 60,
                LocalDate.of(2026, 11, 30)));
        Booking first = bookings.saveAndFlush(booking(START, Duration.ofHours(1)));
        Booking second = bookings.saveAndFlush(booking(START.plus(7, ChronoUnit.DAYS), Duration.ofHours(1)));
        attach(second, saved.getId());
        attach(first, saved.getId());

        assertThat(saved.getCreatedAt()).as("created_at aus DEFAULT now()").isNotNull();
        assertThat(saved.getStatus()).isEqualTo(SeriesStatus.ACTIVE);
        assertThat(saved.getEndedAt()).isNull();
        assertThat(series.findOccurrences(saved.getId())).extracting(Booking::getId)
                .containsExactly(first.getId(), second.getId());
        assertThat(series.findOccurrenceRows(saved.getId())).extracting(row -> row.bookingId())
                .containsExactly(first.getId(), second.getId());
    }

    @Test
    void endedSeriesNeedsTheTimeItEnded() {
        insertSeries(user.getId(), "CANCELLED", START);

        assertThatThrownBy(() -> insertSeries(user.getId(), "AUTO_CANCELLED", null))
                .isInstanceOf(DataIntegrityViolationException.class)
                .hasMessageContaining("ck_booking_series_ended");
    }

    @Test
    void activeSeriesKeepsItsEndedAtEmpty() {
        assertThatThrownBy(() -> insertSeries(user.getId(), "ACTIVE", START))
                .isInstanceOf(DataIntegrityViolationException.class)
                .hasMessageContaining("ck_booking_series_ended");
    }

    @Test
    void aSeriesThatEndedOnItsOwnCanBeAnonymisedLikeItsBookings() {
        // Von selbst zu Ende: Status bleibt ACTIVE (docs/serienbuchungen.md 2.7), die Termine sind entschieden
        long seriesId = insertSeries(user.getId(), "ACTIVE", null);
        Booking done = booking(START, Duration.ofHours(1));
        done.setStatus(BookingStatus.RELEASED);
        attach(bookings.saveAndFlush(done), seriesId);
        long cancelledId = insertSeries(user.getId(), "CANCELLED", START);

        // Anonymisierung nach 12 Monaten (INT-48): Termine und Serien, in jedem Status
        assertThat(jdbc.update("UPDATE booking SET user_id = NULL WHERE series_id = ?", seriesId)).isEqualTo(1);
        assertThat(jdbc.update("UPDATE booking_series SET user_id = NULL WHERE id IN (?, ?)", seriesId, cancelledId))
                .isEqualTo(2);

        assertThat(jdbc.queryForObject("SELECT count(*) FROM booking b JOIN booking_series s ON s.id = b.series_id "
                + "WHERE b.user_id IS NOT NULL OR s.user_id IS NOT NULL", Integer.class)).isZero();
    }

    @Test
    void anOccurrenceExistsOnlyOncePerSeriesEvenCancelled() {
        long seriesId = insertSeries(user.getId(), "ACTIVE", null);
        Booking cancelled = booking(START, Duration.ofHours(1));
        cancelled.setStatus(BookingStatus.CANCELLED);
        attach(bookings.saveAndFlush(cancelled), seriesId);
        Booking again = bookings.saveAndFlush(booking(START, Duration.ofHours(1)));

        assertThatThrownBy(() -> attach(again, seriesId))
                .isInstanceOf(DataIntegrityViolationException.class)
                .hasMessageContaining("uq_booking_series_start");
    }

    @Test
    void seriesWithOccurrencesCannotBeDeleted() {
        long seriesId = insertSeries(user.getId(), "ACTIVE", null);
        attach(bookings.saveAndFlush(booking(START, Duration.ofHours(1))), seriesId);

        assertThatThrownBy(() -> jdbc.update("DELETE FROM booking_series WHERE id = ?", seriesId))
                .isInstanceOf(DataIntegrityViolationException.class);
    }

    @Test
    void unknownRhythmIsRejected() {
        assertThatThrownBy(() -> jdbc.update("INSERT INTO booking_series (room_id, user_id, rhythm, first_start, "
                + "duration_minutes, until_date) VALUES (?, ?, 'MONTHLY', ?, 60, ?)", room.getId(), user.getId(),
                Timestamp.from(START), Date.valueOf("2026-11-30")))
                .isInstanceOf(DataIntegrityViolationException.class)
                .hasMessageContaining("booking_series_rhythm_check");
    }

    @Test
    void notificationOfASeriesHasNoBooking() {
        jdbc.update("INSERT INTO notification (user_id, booking_id, kind, title, body, url, created_at) "
                + "VALUES (?, NULL, 'SERIES_CANCELLED', 'Serie storniert', 'Text', '/buchungen?ansicht=vergangen', ?)",
                user.getId(), Timestamp.from(START));

        assertThat(jdbc.queryForObject("SELECT count(*) FROM notification WHERE kind = 'SERIES_CANCELLED'",
                Integer.class)).isEqualTo(1);
        assertThatThrownBy(() -> jdbc.update("INSERT INTO notification (user_id, kind, title, body, created_at) "
                + "VALUES (?, 'SERIES_GONE', 'x', 'y', ?)", user.getId(), Timestamp.from(START)))
                .isInstanceOf(DataIntegrityViolationException.class)
                .hasMessageContaining("notification_kind_check");
    }
}
