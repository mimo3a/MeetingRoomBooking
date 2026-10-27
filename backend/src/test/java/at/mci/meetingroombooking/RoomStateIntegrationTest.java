package at.mci.meetingroombooking;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import at.mci.meetingroombooking.booking.Booking;
import at.mci.meetingroombooking.booking.BookingCompleted;
import at.mci.meetingroombooking.booking.BookingReleaseService;
import at.mci.meetingroombooking.booking.BookingReleased;
import at.mci.meetingroombooking.booking.BookingRepository;
import at.mci.meetingroombooking.booking.BookingService;
import at.mci.meetingroombooking.booking.BookingStatus;
import at.mci.meetingroombooking.booking.CheckInService;
import at.mci.meetingroombooking.booking.CheckinSource;
import at.mci.meetingroombooking.facility.AccessType;
import at.mci.meetingroombooking.facility.Building;
import at.mci.meetingroombooking.facility.BuildingRepository;
import at.mci.meetingroombooking.facility.Floor;
import at.mci.meetingroombooking.facility.FloorRepository;
import at.mci.meetingroombooking.facility.Room;
import at.mci.meetingroombooking.facility.RoomRepository;
import at.mci.meetingroombooking.identity.Role;
import at.mci.meetingroombooking.identity.User;
import at.mci.meetingroombooking.identity.UserRepository;
import at.mci.meetingroombooking.roomstate.RoomState;
import at.mci.meetingroombooking.roomstate.RoomStateCause;
import at.mci.meetingroombooking.roomstate.RoomStateEventRepository;
import at.mci.meetingroombooking.roomstate.RoomStateService;
import java.time.Clock;
import java.time.DayOfWeek;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.time.temporal.TemporalAdjusters;
import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.context.annotation.Primary;
import org.springframework.context.event.EventListener;
import org.springframework.jdbc.core.JdbcTemplate;

/**
 * INT-30: Statusberechnung ({@link RoomStateService#currentState}), Status-Events ({@code room_state_event}) und
 * Freigabe-Job ({@link BookingReleaseService#run}). Die Uhr stellt der Test selbst; den Job ruft er direkt auf
 * (die Zeitsteuerung ist im Profil {@code test} aus).
 */
@SpringBootTest
@Import({TestcontainersConfiguration.class, RoomStateIntegrationTest.Config.class})
class RoomStateIntegrationTest {

    private static final ZoneId VIENNA = ZoneId.of("Europe/Vienna");
    /** Ein Montag in der Zukunft; Zeiten im Test sind Wiener Ortszeit an diesem Tag. */
    private static final LocalDate MONDAY = LocalDate.now(VIENNA).plusDays(7)
            .with(TemporalAdjusters.next(DayOfWeek.MONDAY));

    /** Uhr, die der Test vorstellen kann. */
    static class MutableClock extends Clock {

        volatile Instant now = at(8, 0);

        @Override
        public ZoneId getZone() {
            return ZoneOffset.UTC;
        }

        @Override
        public Clock withZone(ZoneId zone) {
            return this;
        }

        @Override
        public Instant instant() {
            return now;
        }
    }

    static class EventRecorder {

        final List<Object> events = new CopyOnWriteArrayList<>();

        @EventListener
        public void on(BookingReleased event) {
            events.add(event);
        }

        @EventListener
        public void on(BookingCompleted event) {
            events.add(event);
        }
    }

    @TestConfiguration(proxyBeanMethods = false)
    static class Config {

        @Bean
        @Primary
        MutableClock mutableClock() {
            return new MutableClock();
        }

        @Bean
        EventRecorder roomStateEventRecorder() {
            return new EventRecorder();
        }
    }

    /** Ein Status-Event, wie es in {@code room_state_event} steht. */
    record Event(RoomState state, String cause, Instant at) {
    }

    @Autowired JdbcTemplate jdbc;
    @Autowired UserRepository users;
    @Autowired BuildingRepository buildings;
    @Autowired FloorRepository floors;
    @Autowired RoomRepository rooms;
    @Autowired BookingRepository bookings;
    @Autowired RoomStateEventRepository roomStateEvents;
    @Autowired RoomStateService roomStates;
    @Autowired BookingReleaseService releases;
    @Autowired BookingService bookingService;
    @Autowired CheckInService checkInService;
    @Autowired MutableClock clock;
    @Autowired EventRecorder recorder;

    private User uwe;
    private Floor floor;
    private Room room;

    @BeforeEach
    void setUp() {
        clearDatabase();
        clock.now = at(8, 0);
        recorder.events.clear();
        uwe = users.save(new User("Uwe User", "uwe@test.local", "x", Role.USER));
        Building building = buildings.save(new Building("MCI I", null));
        floor = floors.save(new Floor(building, 1, "1. OG"));
        room = room("1.01");
    }

    @AfterEach
    void tearDown() {
        clearDatabase();
    }

    private void clearDatabase() {
        jdbc.execute("TRUNCATE room_state_event, device_event, room_device_state, booking, room, floor, building, "
                + "app_user RESTART IDENTITY CASCADE");
    }

    private static Instant at(int hour, int minute) {
        return MONDAY.atTime(hour, minute).atZone(VIENNA).toInstant();
    }

    private Room room(String name) {
        return rooms.save(new Room(floor, name, 6, AccessType.OPEN));
    }

    /** RESERVED mit Frist fünf Minuten nach Beginn, wie beim Buchen. */
    private Booking reserved(Room target, Instant start, Instant end) {
        return bookings.save(new Booking(target, uwe, start, end, start.plus(Duration.ofMinutes(5))));
    }

    private Booking checkedIn(Room target, Instant start, Instant end, Instant checkedInAt) {
        Booking booking = new Booking(target, uwe, start, end, start.plus(Duration.ofMinutes(5)));
        booking.checkIn(checkedInAt, CheckinSource.APP);
        return bookings.save(booking);
    }

    private BookingStatus statusOf(Booking booking) {
        return bookings.findById(booking.getId()).orElseThrow().getStatus();
    }

    private List<Event> eventsOf(Room target) {
        return roomStateEvents.findByRoomIdOrderByAtAscIdAsc(target.getId()).stream()
                .map(e -> new Event(e.getState(), e.getCause(), e.getAt()))
                .toList();
    }

    private BookingReleaseService.Result runJobAt(Instant now) {
        clock.now = now;
        return releases.run();
    }

    // ---------- Statusberechnung ----------

    @Test
    void currentStateFollowsTheRulesFromClaudeMd() {
        Room occupiedRoom = room("1.02");
        reserved(room, at(9, 0), at(10, 0));
        checkedIn(occupiedRoom, at(10, 0), at(11, 0), at(10, 1));

        assertThat(roomStates.currentState(room.getId(), at(8, 59))).isEqualTo(RoomState.FREE);
        assertThat(roomStates.currentState(room.getId(), at(9, 0))).isEqualTo(RoomState.RESERVED);
        assertThat(roomStates.currentState(room.getId(), at(9, 5).minusSeconds(1))).isEqualTo(RoomState.RESERVED);
        // Frist abgelaufen: frei, auch wenn der Freigabe-Job noch nicht gelaufen ist (Frist exklusiv)
        assertThat(roomStates.currentState(room.getId(), at(9, 5))).isEqualTo(RoomState.FREE);

        assertThat(roomStates.currentState(occupiedRoom.getId(), at(10, 30))).isEqualTo(RoomState.OCCUPIED);
        assertThat(roomStates.currentState(occupiedRoom.getId(), at(11, 0))).isEqualTo(RoomState.FREE);

        assertThatThrownBy(() -> roomStates.currentState(room.getId() + 999, at(9, 0)))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void cancelledAndReleasedBookingsDoNotCount() {
        Booking cancelled = reserved(room, at(9, 0), at(10, 0));
        cancelled.setStatus(BookingStatus.CANCELLED);
        bookings.save(cancelled);
        Room other = room("1.02");
        Booking released = reserved(other, at(9, 0), at(10, 0));
        released.setStatus(BookingStatus.RELEASED);
        bookings.save(released);

        assertThat(roomStates.currentState(room.getId(), at(9, 1))).isEqualTo(RoomState.FREE);
        assertThat(roomStates.currentState(other.getId(), at(9, 1))).isEqualTo(RoomState.FREE);
    }

    // ---------- Freigabe-Job ----------

    @Test
    void jobReleasesExpiredReservationsAndCompletesEndedCheckIns() {
        Booking expired = reserved(room, at(9, 0), at(10, 0));
        // Frist 09:06, beim Lauf um 09:05 noch offen
        Booking stillOpen = reserved(room("1.02"), at(9, 1), at(10, 0));
        Booking ended = checkedIn(room("1.03"), at(8, 0), at(9, 5), at(8, 1));
        Booking running = checkedIn(room("1.04"), at(8, 0), at(10, 0), at(8, 1));

        BookingReleaseService.Result result = runJobAt(at(9, 5));

        // Grenzen exklusiv wie beim Check-in: Frist bzw. Ende genau jetzt zählt schon als abgelaufen
        assertThat(result.released()).isEqualTo(1);
        assertThat(result.completed()).isEqualTo(1);
        assertThat(statusOf(expired)).isEqualTo(BookingStatus.RELEASED);
        assertThat(statusOf(stillOpen)).isEqualTo(BookingStatus.RESERVED);
        assertThat(statusOf(ended)).isEqualTo(BookingStatus.COMPLETED);
        assertThat(statusOf(running)).isEqualTo(BookingStatus.CHECKED_IN);
        assertThat(recorder.events).containsExactly(
                new BookingReleased(expired.getId(), room.getId(), uwe.getId(), at(9, 0), at(10, 0), at(9, 5)),
                new BookingCompleted(ended.getId(), ended.getRoom().getId(), uwe.getId(), at(8, 0), at(9, 5),
                        false));
        // Ende bleibt das gebuchte, nicht der Zeitpunkt des Laufs
        assertThat(bookings.findById(ended.getId()).orElseThrow().getEnd()).isEqualTo(at(9, 5));
    }

    @Test
    void jobIsIdempotent() {
        Booking expired = reserved(room, at(9, 0), at(10, 0));
        Booking ended = checkedIn(room("1.02"), at(8, 0), at(9, 0), at(8, 1));
        reserved(room("1.03"), at(9, 0), at(11, 0));
        runJobAt(at(9, 1));
        BookingReleaseService.Result first = runJobAt(at(9, 10));
        List<Object> eventsAfterFirst = List.copyOf(recorder.events);
        long stateEventsAfterFirst = roomStateEvents.count();

        BookingReleaseService.Result second = releases.run();
        BookingReleaseService.Result third = releases.run();

        assertThat(first.released()).isEqualTo(2);
        assertThat(second).isEqualTo(new BookingReleaseService.Result(0, 0, 0));
        assertThat(third).isEqualTo(new BookingReleaseService.Result(0, 0, 0));
        assertThat(recorder.events).isEqualTo(eventsAfterFirst);
        assertThat(roomStateEvents.count()).isEqualTo(stateEventsAfterFirst);
        assertThat(statusOf(expired)).isEqualTo(BookingStatus.RELEASED);
        assertThat(statusOf(ended)).isEqualTo(BookingStatus.COMPLETED);
    }

    // ---------- Status-Events ----------

    @Test
    void lifecycleWithCheckInAndRegularEndWritesOneEventPerChange() {
        Booking booking = reserved(room, at(9, 0), at(10, 0));

        runJobAt(at(8, 30));
        assertThat(eventsOf(room)).isEmpty();

        // Beginn erreicht: der Job trägt den Wechsel zum Zeitpunkt des Beginns nach
        runJobAt(at(9, 0).plusSeconds(20));
        clock.now = at(9, 2);
        checkInService.checkInAsOwner(booking.getId(), uwe.getId());
        runJobAt(at(9, 30));
        runJobAt(at(10, 0).plusSeconds(10));

        assertThat(statusOf(booking)).isEqualTo(BookingStatus.COMPLETED);
        assertThat(eventsOf(room)).containsExactly(
                new Event(RoomState.RESERVED, "BOOKING_STARTED", at(9, 0)),
                new Event(RoomState.OCCUPIED, "CHECKED_IN", at(9, 2)),
                new Event(RoomState.FREE, "BOOKING_ENDED", at(10, 0)));
    }

    @Test
    void noShowWritesReleasedAtTheDeadline() {
        reserved(room, at(9, 0), at(10, 0));

        runJobAt(at(9, 1));
        runJobAt(at(9, 5).plusSeconds(25));

        assertThat(eventsOf(room)).containsExactly(
                new Event(RoomState.RESERVED, "BOOKING_STARTED", at(9, 0)),
                new Event(RoomState.FREE, "RELEASED", at(9, 5)));
    }

    @Test
    void checkoutAndCancelWriteEventsButCancellingAFutureBookingDoesNot() {
        Booking occupied = checkedIn(room, at(9, 0), at(10, 0), at(9, 1));
        Room reservedRoom = room("1.02");
        Booking reservation = reserved(reservedRoom, at(9, 15), at(10, 0));
        Room futureRoom = room("1.03");
        Booking future = reserved(futureRoom, at(11, 0), at(12, 0));

        // Eingecheckt ohne Ereignis (direkt gespeichert): der Abgleich trägt den Check-in nach
        runJobAt(at(9, 16));
        clock.now = at(9, 17);
        bookingService.checkout(occupied.getId(), uwe.getId());
        bookingService.cancel(reservation.getId(), uwe.getId());
        bookingService.cancel(future.getId(), uwe.getId());

        assertThat(eventsOf(room)).containsExactly(
                new Event(RoomState.OCCUPIED, "CHECKED_IN", at(9, 1)),
                new Event(RoomState.FREE, "CHECKED_OUT", at(9, 17)));
        assertThat(eventsOf(reservedRoom)).containsExactly(
                new Event(RoomState.RESERVED, "BOOKING_STARTED", at(9, 15)),
                new Event(RoomState.FREE, "CANCELLED", at(9, 17)));
        assertThat(eventsOf(futureRoom)).isEmpty();
    }

    /** Endet eine Buchung genau dort, wo die nächste beginnt, ist der Raum nie frei: kein Event „frei“. */
    @Test
    void adjacentBookingGoesStraightFromOccupiedToReserved() {
        checkedIn(room, at(8, 0), at(9, 0), at(8, 1));
        reserved(room, at(9, 0), at(10, 0));

        runJobAt(at(8, 30));
        runJobAt(at(9, 0).plusSeconds(30));

        assertThat(eventsOf(room)).containsExactly(
                new Event(RoomState.OCCUPIED, "CHECKED_IN", at(8, 1)),
                new Event(RoomState.RESERVED, "BOOKING_ENDED", at(9, 0)));
    }

    @Test
    void recordWritesNothingWhenTheStateDidNotChange() {
        assertThat(roomStates.record(room.getId(), at(9, 0), RoomStateCause.SYNC)).isEmpty();
        reserved(room, at(9, 0), at(10, 0));

        assertThat(roomStates.syncAll(at(9, 1))).isEqualTo(1);
        assertThat(roomStates.syncAll(at(9, 2))).isZero();
        assertThat(eventsOf(room)).hasSize(1);
    }
}
