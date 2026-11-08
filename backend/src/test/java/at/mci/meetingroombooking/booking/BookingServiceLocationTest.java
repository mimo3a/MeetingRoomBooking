package at.mci.meetingroombooking.booking;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import at.mci.meetingroombooking.config.InvalidFieldException;
import at.mci.meetingroombooking.facility.Building;
import at.mci.meetingroombooking.facility.Floor;
import at.mci.meetingroombooking.facility.OpeningHours;
import at.mci.meetingroombooking.facility.OpeningHoursRepository;
import at.mci.meetingroombooking.facility.Room;
import at.mci.meetingroombooking.facility.RoomRepository;
import at.mci.meetingroombooking.identity.Role;
import at.mci.meetingroombooking.identity.User;
import at.mci.meetingroombooking.identity.UserRepository;
import java.time.Clock;
import java.time.DayOfWeek;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.springframework.context.ApplicationEventPublisher;

/**
 * Standort bis zur Regel (INT-29): {@link BookingService#create(Long, CreateBookingRequest, SimulatedLocation)}
 * rechnet den Mindestvorlauf mit dem übergebenen Standort (aus dem Header {@value SimulatedLocation#HEADER}), nicht
 * mit dem veralteten Feld {@code networkBuildingId} im Body. Echter Dienst mit gemockten Repositories, läuft ohne
 * Docker; {@code BookingControllerLocationTest} prüft den Weg vom Header bis zum Dienst, {@code LeadTimeTest} die
 * Regel allein. Zusammen fällt ein Dienst auf, der den Header ignoriert.
 */
class BookingServiceLocationTest {

    private static final ZoneId VIENNA = ZoneId.of("Europe/Vienna");
    /** Montag, 2. November 2026, 09:50 in Wien */
    private static final LocalDate MONDAY = LocalDate.of(2026, 11, 2);
    private static final Instant NOW = MONDAY.atTime(9, 50).atZone(VIENNA).toInstant();
    private static final long USER_ID = 2L;
    private static final long ROOM_ID = 11L;
    private static final long MCI_I = 1L;
    private static final long MCI_IV = 4L;
    /** 10:00 bis 11:00: mit 4 Minuten Gehzeit erlaubt, mit 60 Minuten Vorlauf zu früh */
    private static final Instant START = MONDAY.atTime(10, 0).atZone(VIENNA).toInstant();
    private static final Instant END = MONDAY.atTime(11, 0).atZone(VIENNA).toInstant();

    private final BookingRepository bookings = mock(BookingRepository.class);
    private final BookingService service;

    BookingServiceLocationTest() {
        User user = mock(User.class);
        when(user.isActive()).thenReturn(true);
        when(user.getRole()).thenReturn(Role.USER);
        UserRepository users = mock(UserRepository.class);
        when(users.findByIdForUpdate(USER_ID)).thenReturn(Optional.of(user));

        Building building = mock(Building.class);
        when(building.getId()).thenReturn(MCI_I);
        when(building.getName()).thenReturn("MCI I");
        Floor floor = mock(Floor.class);
        when(floor.getBuilding()).thenReturn(building);
        Room room = mock(Room.class);
        when(room.getId()).thenReturn(ROOM_ID);
        when(room.getName()).thenReturn("I-0.12 Besprechung");
        when(room.getFloor()).thenReturn(floor);
        when(room.getWalkMinutes()).thenReturn(4);
        RoomRepository rooms = mock(RoomRepository.class);
        when(rooms.findActiveById(ROOM_ID)).thenReturn(Optional.of(room));

        // Montags 07:00 bis 22:00 offen (Öffnungszeit des Gebäudes)
        OpeningHours monday = mock(OpeningHours.class);
        when(monday.getWeekday()).thenReturn(DayOfWeek.MONDAY);
        when(monday.getOpenTime()).thenReturn(LocalTime.of(7, 0));
        when(monday.getCloseTime()).thenReturn(LocalTime.of(22, 0));
        OpeningHoursRepository openingHours = mock(OpeningHoursRepository.class);
        when(openingHours.findForBuildingAndRooms(eq(MCI_I), anyList())).thenReturn(List.of(monday));

        when(bookings.saveAndFlush(any(Booking.class))).thenAnswer(call -> call.getArgument(0));

        // min-lead-minutes-remote = 60 wie in application.yml
        BookingProperties properties = new BookingProperties(5, 15, 5, 2, 240, 30, 60, 60, 16);
        service = new BookingService(bookings, rooms, openingHours, users, mock(BookingReleaseService.class),
                mock(RoomBookingLock.class), mock(DoorPins.class), properties, mock(ApplicationEventPublisher.class),
                Clock.fixed(NOW, VIENNA));
    }

    private static CreateBookingRequest request(Long networkBuildingId) {
        return new CreateBookingRequest(ROOM_ID, START, END, networkBuildingId);
    }

    @Test
    void walkingTimeFromTheHeaderAllowsTheBookingWithoutTheBodyField() {
        BookingResponse booked = service.create(USER_ID, request(null), SimulatedLocation.inBuilding(MCI_I));

        assertThat(booked.start()).isEqualTo(START);
        verify(bookings).saveAndFlush(any(Booking.class));
    }

    @Test
    void remoteFromTheHeaderWinsOverTheBuildingInTheBody() {
        assertThatThrownBy(() -> service.create(USER_ID, request(MCI_I), SimulatedLocation.REMOTE))
                .isInstanceOfSatisfying(InvalidFieldException.class, ex -> {
                    assertThat(ex.getField()).isEqualTo("start");
                    assertThat(ex.getMessage())
                            .isEqualTo("Nicht im MCI-Netz frühestens ab 11:00 buchbar (60 Minuten Vorlauf).");
                });
        verify(bookings, never()).saveAndFlush(any(Booking.class));
    }

    @Test
    void anotherBuildingFromTheHeaderWinsOverTheRoomsBuildingInTheBody() {
        assertThatThrownBy(() -> service.create(USER_ID, request(MCI_I), SimulatedLocation.inBuilding(MCI_IV)))
                .isInstanceOfSatisfying(InvalidFieldException.class, ex -> assertThat(ex.getMessage())
                        .isEqualTo("Aus dem Netz eines anderen Gebäudes frühestens ab 11:00 buchbar (60 Minuten Vorlauf)."));
        verify(bookings, never()).saveAndFlush(any(Booking.class));
    }

    @Test
    void withoutHeaderTheDeprecatedBodyFieldStillCounts() {
        // Rückfall für ältere Aufrufer (Integrationstests von INT-24): create(userId, request) ohne Header
        BookingResponse booked = service.create(USER_ID, request(MCI_I));
        assertThat(booked.start()).isEqualTo(START);

        assertThatThrownBy(() -> service.create(USER_ID, request(null)))
                .isInstanceOfSatisfying(InvalidFieldException.class, ex -> assertThat(ex.getMessage())
                        .startsWith("Nicht im MCI-Netz frühestens ab 11:00"));
    }
}
