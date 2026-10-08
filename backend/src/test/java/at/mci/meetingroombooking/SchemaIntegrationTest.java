package at.mci.meetingroombooking;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import at.mci.meetingroombooking.booking.Booking;
import at.mci.meetingroombooking.booking.BookingRepository;
import at.mci.meetingroombooking.booking.BookingStatus;
import at.mci.meetingroombooking.booking.CheckinSource;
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
import java.time.DayOfWeek;
import java.time.Duration;
import java.time.Instant;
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
}
