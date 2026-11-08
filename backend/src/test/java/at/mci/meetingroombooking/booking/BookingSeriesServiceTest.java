package at.mci.meetingroombooking.booking;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.assertj.core.api.Assertions.catchThrowable;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.inOrder;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import at.mci.meetingroombooking.config.InvalidFieldException;
import at.mci.meetingroombooking.facility.AccessType;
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
import org.mockito.ArgumentCaptor;
import org.mockito.InOrder;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.web.server.ResponseStatusException;

/**
 * {@link BookingSeriesService} mit gemockten Repositories, ohne Datenbank (läuft ohne Docker): wer eine Serie anlegen,
 * lesen und stornieren darf (Rolle aus der Datenbank), die Reihenfolge der Prüfungen (Anfrage, Konto, Rolle, Raum), und
 * dass das Anlegen nur freie Termine bucht, nach den Sperren Person → Raum, mit einem Tür-PIN je Termin. Gegen
 * PostgreSQL prüfen das {@code BookingSeriesIntegrationTest} und {@code SeriesAutoCancelIntegrationTest}.
 */
class BookingSeriesServiceTest {

    private static final ZoneId VIENNA = ZoneId.of("Europe/Vienna");
    /** Montag, 9. November 2026, 09:50 in Wien */
    private static final Instant NOW = LocalDate.of(2026, 11, 9).atTime(9, 50).atZone(VIENNA).toInstant();
    private static final long LENA = 2L;
    private static final long SARA = 4L;
    private static final long ANNA = 1L;
    private static final long ROOM_ID = 11L;
    private static final long SERIES_ID = 7L;

    private final BookingSeriesRepository seriesRepository = mock(BookingSeriesRepository.class);
    private final BookingRepository bookings = mock(BookingRepository.class);
    private final RoomRepository rooms = mock(RoomRepository.class);
    private final UserRepository users = mock(UserRepository.class);
    private final RoomBookingLock roomLock = mock(RoomBookingLock.class);
    private final DoorPins doorPins = mock(DoorPins.class);
    private final BookingReleaseService releases = mock(BookingReleaseService.class);
    private final ApplicationEventPublisher events = mock(ApplicationEventPublisher.class);
    private final User lena = user(LENA, Role.USER);
    private final Room room = mock(Room.class);
    private final BookingSeriesService service;

    BookingSeriesServiceTest() {
        User sara = user(SARA, Role.STUDENT);
        User anna = user(ANNA, Role.ADMIN);
        for (User user : List.of(lena, sara, anna)) {
            when(users.findById(user.getId())).thenReturn(Optional.of(user));
            when(users.findByIdForUpdate(user.getId())).thenReturn(Optional.of(user));
        }

        Building building = mock(Building.class);
        when(building.getId()).thenReturn(1L);
        when(building.getName()).thenReturn("MCI I");
        Floor floor = mock(Floor.class);
        when(floor.getBuilding()).thenReturn(building);
        when(room.getId()).thenReturn(ROOM_ID);
        when(room.getName()).thenReturn("I-0.12 Besprechung");
        when(room.getFloor()).thenReturn(floor);
        when(room.getWalkMinutes()).thenReturn(2);
        when(rooms.findActiveById(ROOM_ID)).thenReturn(Optional.of(room));
        when(rooms.findAccessTypeById(ROOM_ID)).thenReturn(AccessType.DIGITAL);

        // Dienstags 07:00 bis 22:00 offen (Öffnungszeit des Gebäudes)
        OpeningHours tuesday = mock(OpeningHours.class);
        when(tuesday.getWeekday()).thenReturn(DayOfWeek.TUESDAY);
        when(tuesday.getOpenTime()).thenReturn(LocalTime.of(7, 0));
        when(tuesday.getCloseTime()).thenReturn(LocalTime.of(22, 0));
        OpeningHoursRepository openingHours = mock(OpeningHoursRepository.class);
        when(openingHours.findForBuildingAndRooms(eq(1L), anyList())).thenReturn(List.of(tuesday));

        when(seriesRepository.save(any(BookingSeries.class))).thenAnswer(call -> call.getArgument(0));
        when(bookings.saveAndFlush(any(Booking.class))).thenAnswer(call -> call.getArgument(0));

        service = new BookingSeriesService(seriesRepository, bookings, rooms, openingHours, users, releases, roomLock,
                doorPins, mock(BookingAlternativesService.class), new BookingProperties(5, 5, 2, 2, 240, 30, 60, 30,
                        16), events, mock(PlatformTransactionManager.class), Clock.fixed(NOW, VIENNA));
    }

    private static User user(long id, Role role) {
        User user = mock(User.class);
        when(user.getId()).thenReturn(id);
        when(user.getRole()).thenReturn(role);
        when(user.isActive()).thenReturn(true);
        when(user.getName()).thenReturn("Person " + id);
        return user;
    }

    private static Instant tuesday(int month, int day, int hour) {
        return LocalDate.of(2026, month, day).atTime(hour, 0).atZone(VIENNA).toInstant();
    }

    /** Dienstags 10:00 bis 11:00 vom 10. November bis zum 1. Dezember: 4 Termine. */
    private static BookingSeriesRequest request() {
        return new BookingSeriesRequest(ROOM_ID, tuesday(11, 10, 10), tuesday(11, 10, 11), SeriesRhythm.WEEKLY,
                LocalDate.of(2026, 12, 1));
    }

    private BookingSeries seriesOf(User owner) {
        BookingSeries series = mock(BookingSeries.class);
        when(series.getId()).thenReturn(SERIES_ID);
        when(series.getUser()).thenReturn(owner);
        when(series.getRoom()).thenReturn(room);
        when(series.getRhythm()).thenReturn(SeriesRhythm.WEEKLY);
        when(series.getFirstStart()).thenReturn(tuesday(11, 10, 10));
        when(series.getDurationMinutes()).thenReturn(60);
        when(series.getUntilDate()).thenReturn(LocalDate.of(2026, 12, 1));
        when(series.getStatus()).thenReturn(SeriesStatus.ACTIVE);
        return series;
    }

    private static void assertStatus(Throwable thrown, HttpStatus status, String reason) {
        assertThat(thrown).isInstanceOfSatisfying(ResponseStatusException.class, ex -> {
            assertThat(ex.getStatusCode()).isEqualTo(status);
            assertThat(ex.getReason()).isEqualTo(reason);
        });
    }

    @Test
    void studentsMayNeitherPreviewNorCreateEvenForStudentRooms() {
        when(room.isStudentBookable()).thenReturn(true);

        assertStatus(catchThrowable(() -> service.preview(SARA, request(), SimulatedLocation.REMOTE)),
                HttpStatus.FORBIDDEN, "Serienbuchungen sind für Studierende nicht möglich.");
        assertStatus(catchThrowable(() -> service.create(SARA, request(), SimulatedLocation.REMOTE)),
                HttpStatus.FORBIDDEN, "Serienbuchungen sind für Studierende nicht möglich.");
        verify(rooms, never()).findActiveById(anyLong());
        verifyNoInteractions(roomLock, seriesRepository);
    }

    @Test
    void theRequestIsCheckedBeforeTheAccountAndTheAccountBeforeTheRoom() {
        BookingSeriesRequest tooLong = new BookingSeriesRequest(ROOM_ID, tuesday(11, 10, 10), tuesday(11, 10, 11),
                SeriesRhythm.WEEKLY, LocalDate.of(2027, 3, 2));
        assertThatThrownBy(() -> service.create(SARA, tooLong, SimulatedLocation.REMOTE))
                .isInstanceOfSatisfying(InvalidFieldException.class, ex -> assertThat(ex.getField()).isEqualTo("until"));
        verifyNoInteractions(users);

        when(users.findById(99L)).thenReturn(Optional.empty());
        assertStatus(catchThrowable(() -> service.preview(99L, request(), SimulatedLocation.REMOTE)),
                HttpStatus.UNAUTHORIZED, "Konto nicht gefunden.");

        when(rooms.findActiveById(ROOM_ID)).thenReturn(Optional.empty());
        assertStatus(catchThrowable(() -> service.create(LENA, request(), SimulatedLocation.REMOTE)),
                HttpStatus.NOT_FOUND, "Raum 11 existiert nicht.");
        verifyNoInteractions(roomLock);
    }

    @Test
    void createBooksOnlyTheFreeOccurrencesAfterLockingPersonThenRoom() {
        // Der zweite Termin ist belegt
        when(seriesRepository.findHoldingSlots(eq(ROOM_ID), any(), any(), any(), any(), any()))
                .thenReturn(List.of(new TimeSlot(tuesday(11, 17, 10), tuesday(11, 17, 11))));

        BookingSeriesCreated created = service.create(LENA, request(), SimulatedLocation.inBuilding(1));

        InOrder order = inOrder(users, roomLock, rooms, seriesRepository, bookings);
        order.verify(users).findByIdForUpdate(LENA);
        order.verify(roomLock).lock(ROOM_ID);
        order.verify(rooms).findAccessTypeById(ROOM_ID);
        // Belegung des Raums und Buchungen der Person erst unter beiden Sperren lesen, sonst sieht eine gleichzeitige
        // Serie im selben Raum die andere nicht und scheitert ganz am Constraint
        order.verify(seriesRepository).findHoldingSlots(eq(ROOM_ID), any(), any(), any(), any(), any());
        order.verify(bookings).findActiveSlotsOfUser(eq(LENA), any(), any(), any(), any(), any());
        order.verify(seriesRepository).save(any(BookingSeries.class));
        order.verify(bookings, times(3)).saveAndFlush(any(Booking.class));

        ArgumentCaptor<Booking> saved = ArgumentCaptor.forClass(Booking.class);
        verify(bookings, times(3)).saveAndFlush(saved.capture());
        assertThat(saved.getAllValues()).extracting(Booking::getStart)
                .containsExactly(tuesday(11, 10, 10), tuesday(11, 24, 10), tuesday(12, 1, 10));
        assertThat(saved.getAllValues()).allSatisfy(booking -> {
            assertThat(booking.getSeries()).isNotNull();
            assertThat(booking.getCheckinDeadline()).isEqualTo(booking.getStart().plusSeconds(300));
        });
        // DIGITAL: ein eigener Tür-PIN je Termin; abgelaufene Reservierungen werden je Termin freigegeben
        verify(doorPins, times(3)).assign(any(Booking.class));
        verify(releases, times(3)).releaseExpiredOverlapping(eq(ROOM_ID), any(), any(), eq(NOW));
        verify(events, times(3)).publishEvent(any(BookingCreated.class));

        assertThat(created.skipped()).extracting(SeriesOccurrencePreview::number).containsExactly(2);
        assertThat(created.skipped().get(0).reason()).isEqualTo(OccurrenceReason.ROOM_TAKEN);
        assertThat(created.series().occurrences()).extracting(SeriesOccurrence::status)
                .containsExactly(BookingStatus.RESERVED, null, BookingStatus.RESERVED, BookingStatus.RESERVED);
        assertThat(created.series().remaining()).isEqualTo(3);
        assertThat(created.series().userName()).isEqualTo("Person 2");
    }

    @Test
    void createWithNothingFreeBooksNothing() {
        when(rooms.findAccessTypeById(ROOM_ID)).thenReturn(AccessType.OPEN);
        // Zwei eigene Buchungen zu jedem Termin: überall das Limit
        List<TimeSlot> own = List.of(new TimeSlot(tuesday(11, 10, 9), tuesday(12, 1, 12)),
                new TimeSlot(tuesday(11, 10, 9), tuesday(12, 1, 12)));
        when(bookings.findActiveSlotsOfUser(eq(LENA), any(), any(), any(), any(), any())).thenReturn(own);

        assertThatThrownBy(() -> service.create(LENA, request(), SimulatedLocation.inBuilding(1)))
                .isInstanceOfSatisfying(SeriesNothingFreeException.class, ex -> assertThat(ex.getOccurrences())
                        .extracting(SeriesOccurrencePreview::reason).containsOnly(OccurrenceReason.LIMIT_REACHED));
        verify(bookings, never()).saveAndFlush(any(Booking.class));
        verifyNoInteractions(doorPins, events);
    }

    @Test
    void onlyTheOwnerAndTheAdministrationReadASeries() {
        BookingSeries series = seriesOf(lena);
        when(seriesRepository.findWithRoomById(SERIES_ID)).thenReturn(Optional.of(series));
        User max = user(3L, Role.USER);
        when(users.findById(3L)).thenReturn(Optional.of(max));

        assertThat(service.get(SERIES_ID, LENA).id()).isEqualTo(SERIES_ID);
        assertThat(service.get(SERIES_ID, ANNA).occurrences()).hasSize(4);
        assertStatus(catchThrowable(() -> service.get(SERIES_ID, 3L)), HttpStatus.FORBIDDEN,
                "Nur die buchende Person und die Verwaltung sehen diese Serie.");
        assertStatus(catchThrowable(() -> service.get(8L, LENA)), HttpStatus.NOT_FOUND, "Serie 8 existiert nicht.");
    }

    @Test
    void anOwnerWhoIsNowAStudentStillReadsAndCancelsTheSeries() {
        BookingSeries series = seriesOf(users.findById(SARA).orElseThrow());
        when(seriesRepository.findWithRoomById(SERIES_ID)).thenReturn(Optional.of(series));
        when(seriesRepository.findByIdForUpdate(SERIES_ID)).thenReturn(Optional.of(series));

        assertThat(service.get(SERIES_ID, SARA).id()).isEqualTo(SERIES_ID);
        assertThat(service.cancel(SERIES_ID, SARA, null).cancelledBookingIds()).isEmpty();
        assertStatus(catchThrowable(() -> service.cancel(SERIES_ID, LENA, null)), HttpStatus.FORBIDDEN,
                "Nur eigene Serien können storniert werden.");
        assertStatus(catchThrowable(() -> service.cancel(8L, SARA, null)), HttpStatus.NOT_FOUND,
                "Serie 8 existiert nicht.");
        // Nichts zu stornieren: kein Ereignis, die Serie bleibt
        verify(events, never()).publishEvent(any(BookingSeriesCancelled.class));
        verify(series, never()).end(any(), any());
    }
}
