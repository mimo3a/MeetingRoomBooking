package at.mci.meetingroombooking.booking;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyCollection;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import at.mci.meetingroombooking.facility.AccessType;
import at.mci.meetingroombooking.facility.Building;
import at.mci.meetingroombooking.facility.Floor;
import at.mci.meetingroombooking.facility.OpeningHoursRepository;
import at.mci.meetingroombooking.facility.Room;
import at.mci.meetingroombooking.facility.RoomRepository;
import at.mci.meetingroombooking.identity.Role;
import at.mci.meetingroombooking.identity.User;
import at.mci.meetingroombooking.identity.UserDeactivated;
import at.mci.meetingroombooking.identity.UserRepository;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.test.util.ReflectionTestUtils;

/**
 * Konto deaktiviert (INT-14): Die aktiven Buchungen der Person werden storniert, als hätte der Admin storniert;
 * PINs gelten danach nicht mehr. Datenbank ersetzt; mit PostgreSQL prüft das {@code UserAdminIntegrationTest}.
 */
class UserDeactivationCancelTest {

    private static final Instant NOW = Instant.parse("2026-11-09T08:50:00Z");
    private static final Long LENA = 3L;
    private static final Long ADMIN = 1L;

    private final BookingRepository bookings = mock(BookingRepository.class);
    private final List<Object> events = new ArrayList<>();
    private final ApplicationEventPublisher publisher = events::add;
    private final BookingService service = new BookingService(bookings, mock(RoomRepository.class),
            mock(OpeningHoursRepository.class), mock(UserRepository.class), mock(BookingReleaseService.class),
            mock(RoomBookingLock.class), mock(DoorPins.class), mock(BookingProperties.class), publisher,
            Clock.fixed(NOW, ZoneOffset.UTC));
    private final UserDeactivationListener listener = new UserDeactivationListener(service);

    private Room room;
    private User lena;
    private long nextId = 100;

    @BeforeEach
    void setUp() {
        Floor floor = new Floor(new Building("Testgebäude", null), 0, "Erdgeschoss");
        room = new Room(floor, "0.01 Test", 4, AccessType.DIGITAL);
        ReflectionTestUtils.setField(room, "id", 7L);
        lena = new User("Lena Lehrende", "lena@test.local", "$2a$10$x", Role.USER);
        ReflectionTestUtils.setField(lena, "id", LENA);
    }

    private Booking booking(Instant start, Duration length, BookingStatus status) {
        Booking booking = new Booking(room, lena, start, start.plus(length), start.plus(Duration.ofMinutes(5)));
        if (status == BookingStatus.CHECKED_IN) {
            booking.checkIn(start.plus(Duration.ofMinutes(1)), CheckinSource.APP);
        } else {
            booking.setStatus(status);
        }
        ReflectionTestUtils.setField(booking, "id", nextId++);
        when(bookings.findByIdForUpdate(booking.getId())).thenReturn(Optional.of(booking));
        return booking;
    }

    private void unfinished(Booking... found) {
        when(bookings.findUnfinishedIdsOfUser(eq(LENA), anyCollection(), eq(NOW)))
                .thenReturn(List.of(found).stream().map(Booking::getId).toList());
    }

    @Test
    void runningAndFutureBookingsAreCancelledByTheAdmin() {
        Booking running = booking(NOW.minus(Duration.ofMinutes(20)), Duration.ofHours(1), BookingStatus.CHECKED_IN);
        Booking soon = booking(NOW.plus(Duration.ofHours(2)), Duration.ofHours(1), BookingStatus.RESERVED);
        Booking checkinOpen = booking(NOW.minus(Duration.ofMinutes(2)), Duration.ofHours(1), BookingStatus.RESERVED);
        unfinished(running, soon, checkinOpen);

        listener.on(new UserDeactivated(LENA, ADMIN));

        assertThat(List.of(running, soon, checkinOpen)).allSatisfy(b -> {
            assertThat(b.getStatus()).isEqualTo(BookingStatus.CANCELLED);
            assertThat(b.isDoorPinValid()).isFalse();
        });
        assertThat(events).hasSize(3).allSatisfy(event -> {
            BookingCancelled cancelled = (BookingCancelled) event;
            assertThat(cancelled.userId()).isEqualTo(LENA);
            assertThat(cancelled.cancelledBy()).isEqualTo(ADMIN);
        });
    }

    /** Abgelaufene Reservierungen gibt der Freigabe-Job frei; sie bleiben No-Shows für die Ghost-Rate. */
    @Test
    void expiredReservationIsLeftForTheReleaseJob() {
        Booking expired = booking(NOW.minus(Duration.ofMinutes(10)), Duration.ofHours(1), BookingStatus.RESERVED);
        unfinished(expired);

        assertThat(service.cancelAllActiveOf(LENA, ADMIN)).isZero();
        assertThat(expired.getStatus()).isEqualTo(BookingStatus.RESERVED);
        assertThat(events).isEmpty();
    }

    @Test
    void returnsHowManyWereCancelled() {
        unfinished(booking(NOW.plus(Duration.ofDays(1)), Duration.ofHours(1), BookingStatus.RESERVED),
                booking(NOW.plus(Duration.ofDays(2)), Duration.ofHours(1), BookingStatus.RESERVED));

        assertThat(service.cancelAllActiveOf(LENA, ADMIN)).isEqualTo(2);
    }
}
