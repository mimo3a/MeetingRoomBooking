package at.mci.meetingroombooking.booking;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import at.mci.meetingroombooking.booking.BookingAlternatives.RoomOption;
import at.mci.meetingroombooking.config.InvalidFieldException;
import at.mci.meetingroombooking.identity.Role;
import at.mci.meetingroombooking.identity.User;
import at.mci.meetingroombooking.identity.UserRepository;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

/**
 * {@link BookingAlternativesService} ohne Datenbank (INT-25): prüft die Wunschzeit wie beim Buchen (400), lehnt Räume
 * ab, die die Person nicht buchen darf (404 wie {@code POST /bookings}), und gibt Tag, Uhr, Rolle, Standort und die
 * eigenen Buchungen des Tages an die Auswahl. Die Auswahl selbst prüft {@code AlternativeSelectionTest}.
 */
class BookingAlternativesServiceTest {

    private static final ZoneId VIENNA = ZoneId.of("Europe/Vienna");
    private static final LocalDate MONDAY = LocalDate.of(2026, 11, 9);
    private static final Instant NOW = at(9, 50);
    private static final long USER_ID = 2L;
    private static final long ROOM_ID = 20L;

    private final AlternativesRepository candidates = mock(AlternativesRepository.class);
    private final BookingRepository bookings = mock(BookingRepository.class);
    private final UserRepository users = mock(UserRepository.class);
    private final User user = mock(User.class);
    private final BookingAlternativesService service = new BookingAlternativesService(candidates, bookings, users,
            new BookingProperties(5, 5, 2, 2, 240, 30, 60, 30, 16), Clock.fixed(NOW, VIENNA));

    private static Instant at(int hour, int minute) {
        return MONDAY.atTime(hour, minute).atZone(VIENNA).toInstant();
    }

    private static CandidateRoom room(long id, int seats, boolean active, boolean studentBookable, TimeSlot... busy) {
        return new CandidateRoom(id, "Raum " + id, 1, "MCI I", seats, 2, active, studentBookable, Map.of(),
                LocalTime.of(7, 0), LocalTime.of(22, 0), List.of(busy));
    }

    private void signedIn(Role role) {
        when(user.isActive()).thenReturn(true);
        when(user.getRole()).thenReturn(role);
        when(users.findById(USER_ID)).thenReturn(Optional.of(user));
    }

    @Test
    void passesDayClockRoleLocationAndOwnBookingsToTheSelection() {
        signedIn(Role.USER);
        TimeSlot taken = new TimeSlot(at(10, 0), at(11, 0));
        when(candidates.roomsOfBuilding(ROOM_ID, MONDAY, NOW))
                .thenReturn(List.of(room(ROOM_ID, 2, true, true, taken), room(21, 6, true, true)));
        // Zwei eigene Buchungen von 10:00 bis 11:00: keine anderen Räume zur Wunschzeit (Limit)
        when(bookings.findActiveSlotsOfUser(USER_ID, MONDAY.atStartOfDay(VIENNA).toInstant(),
                MONDAY.plusDays(1).atStartOfDay(VIENNA).toInstant(), NOW, BookingStatus.RESERVED,
                BookingStatus.CHECKED_IN)).thenReturn(List.of(taken, taken));

        BookingAlternatives result = service.find(USER_ID, ROOM_ID, at(10, 0), at(11, 0),
                SimulatedLocation.inBuilding(1));

        assertThat(result.largerRooms()).isEmpty();
        assertThat(result.sameRoom()).isNotEmpty()
                .allSatisfy(option -> assertThat(option.end().isAfter(at(10, 0)) && option.start().isBefore(at(11, 0)))
                        .isFalse());
    }

    @Test
    void suggestsLargerRoomsAtTheWishedTime() {
        signedIn(Role.USER);
        when(candidates.roomsOfBuilding(ROOM_ID, MONDAY, NOW)).thenReturn(List.of(
                room(ROOM_ID, 2, true, true, new TimeSlot(at(10, 0), at(11, 0))), room(21, 6, true, true)));

        BookingAlternatives result = service.find(USER_ID, ROOM_ID, at(10, 0), at(11, 0),
                SimulatedLocation.inBuilding(1));

        assertThat(result.largerRooms()).containsExactly(new RoomOption(21L, "Raum 21", "MCI I", 6, 2, List.of(),
                at(10, 0), at(11, 0)));
    }

    @Test
    void conflictUsesTheRejectedBooking() {
        signedIn(Role.USER);
        when(candidates.roomsOfBuilding(ROOM_ID, MONDAY, NOW)).thenReturn(List.of(
                room(ROOM_ID, 2, true, true, new TimeSlot(at(10, 0), at(11, 0))), room(21, 6, true, true)));

        BookingAlternatives result = service.forConflict(USER_ID,
                new CreateBookingRequest(ROOM_ID, at(10, 0), at(11, 0), null), SimulatedLocation.inBuilding(1));

        assertThat(result.largerRooms()).extracting(RoomOption::roomId).containsExactly(21L);
    }

    @Test
    void wishMustBeABookingShape() {
        assertThatThrownBy(() -> service.find(USER_ID, ROOM_ID, at(11, 0), at(10, 0), SimulatedLocation.REMOTE))
                .isInstanceOfSatisfying(InvalidFieldException.class, ex -> assertThat(ex.getField()).isEqualTo("end"));
        assertThatThrownBy(() -> service.find(USER_ID, ROOM_ID, at(10, 5), at(11, 0), SimulatedLocation.REMOTE))
                .isInstanceOfSatisfying(InvalidFieldException.class,
                        ex -> assertThat(ex.getField()).isEqualTo("start"));
        assertThatThrownBy(() -> service.find(USER_ID, ROOM_ID, at(10, 0), at(14, 15), SimulatedLocation.REMOTE))
                .isInstanceOfSatisfying(InvalidFieldException.class,
                        ex -> assertThat(ex.getMessage()).isEqualTo("Eine Buchung dauert höchstens 240 Minuten."));
        verifyNoInteractions(candidates);
    }

    @Test
    void aWishTooSoonOrBeyondTheHorizonIsNoError() {
        signedIn(Role.USER);
        when(candidates.roomsOfBuilding(anyLong(), any(), any())).thenReturn(List.of(room(ROOM_ID, 2, true, true)));

        // 09:50 jetzt, 10:00 ist für „nicht im MCI-Netz“ zu früh: keine 400, sondern Vorschläge ab 11:00
        assertThat(service.find(USER_ID, ROOM_ID, at(10, 0), at(11, 0), SimulatedLocation.REMOTE).sameRoom())
                .isNotEmpty().allSatisfy(option -> assertThat(option.start()).isAfterOrEqualTo(at(11, 0)));
        Instant far = MONDAY.plusDays(40).atTime(10, 0).atZone(VIENNA).toInstant();
        assertThat(service.find(USER_ID, ROOM_ID, far, far.plusSeconds(3_600), SimulatedLocation.REMOTE))
                .isEqualTo(BookingAlternatives.NONE);
    }

    @Test
    void unknownInactiveOrStudentLockedRoomsAreNotFound() {
        signedIn(Role.STUDENT);
        when(candidates.roomsOfBuilding(eq(99L), any(), any())).thenReturn(List.of());
        when(candidates.roomsOfBuilding(eq(ROOM_ID), any(), any())).thenReturn(List.of(room(ROOM_ID, 2, true, false)));
        when(candidates.roomsOfBuilding(eq(21L), any(), any())).thenReturn(List.of(room(21, 6, false, true)));

        for (long id : List.of(99L, ROOM_ID, 21L)) {
            assertThatThrownBy(() -> service.find(USER_ID, id, at(10, 0), at(11, 0), SimulatedLocation.REMOTE))
                    .as("Raum %d", id)
                    .isInstanceOfSatisfying(ResponseStatusException.class, ex -> {
                        assertThat(ex.getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);
                        assertThat(ex.getReason()).isEqualTo("Raum " + id + " existiert nicht.");
                    });
        }
    }

    @Test
    void inactiveAccountIsUnauthorized() {
        when(user.isActive()).thenReturn(false);
        when(users.findById(USER_ID)).thenReturn(Optional.of(user));

        assertThatThrownBy(() -> service.find(USER_ID, ROOM_ID, at(10, 0), at(11, 0), SimulatedLocation.REMOTE))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        ex -> assertThat(ex.getStatusCode()).isEqualTo(HttpStatus.UNAUTHORIZED));
        verify(users).findById(USER_ID);
        verifyNoInteractions(candidates);
    }
}
