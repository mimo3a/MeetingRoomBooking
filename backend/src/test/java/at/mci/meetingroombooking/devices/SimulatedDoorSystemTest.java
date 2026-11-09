package at.mci.meetingroombooking.devices;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.inOrder;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import at.mci.meetingroombooking.booking.BookingConflictException;
import at.mci.meetingroombooking.booking.CheckInService;
import at.mci.meetingroombooking.booking.CheckinExpiredException;
import at.mci.meetingroombooking.booking.CheckinSource;
import at.mci.meetingroombooking.config.SecretCipher;
import at.mci.meetingroombooking.devices.DeviceBookingQueries.DoorPinRow;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentMatcher;
import org.mockito.InOrder;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.TransactionStatus;

/**
 * PIN-Eingabe am simulierten Türsystem ohne Datenbank (INT-35, INT-36): welches Ergebnis zu welcher Buchung gehört,
 * dass nur ein gültiger PIN im Fenster eincheckt und dass jede Eingabe im Ereignislog steht („PIN angenommen“ beim
 * Check-in in dessen Transaktion, damit es vor den Geräten im Log steht). Die Regeln mit echter
 * Datenbank prüfen {@code DoorPinIntegrationTest} und {@code DoorSimulatorIntegrationTest}.
 */
class SimulatedDoorSystemTest {

    private static final long ROOM = 3;
    private static final Instant NOW = Instant.parse("2026-11-02T09:02:00Z");

    private final DeviceBookingQueries bookings = mock(DeviceBookingQueries.class);
    private final SecretCipher cipher = mock(SecretCipher.class);
    private final CheckInService checkIns = mock(CheckInService.class);
    private final DoorEventLog eventLog = mock(DoorEventLog.class);
    private final PlatformTransactionManager transactions = mock(PlatformTransactionManager.class);
    /** Die einzige schreibende Transaktion des Türsystems: Check-in mit „PIN angenommen“. */
    private final TransactionStatus checkInTx = mock(TransactionStatus.class);
    private final SimulatedDoorSystem door = new SimulatedDoorSystem(bookings, cipher, checkIns, eventLog,
            mock(ApplicationEventPublisher.class), Clock.fixed(NOW, ZoneOffset.UTC), transactions);

    @BeforeEach
    void digitalRoom() {
        when(bookings.accessType(ROOM)).thenReturn(Optional.of("DIGITAL"));
        // „Verschlüsselt“ ist hier der PIN mit Präfix
        when(cipher.decrypt(any())).thenAnswer(call -> call.getArgument(0, String.class).substring("enc:".length()));
        when(transactions.getTransaction(argThat(writable()))).thenReturn(checkInTx);
    }

    private static ArgumentMatcher<TransactionDefinition> writable() {
        return definition -> definition != null && !definition.isReadOnly();
    }

    /** Buchung mit PIN, Beginn {@code minutesFromNow} Minuten ab jetzt, Frist 5 Minuten nach Beginn. */
    private static DoorPinRow booking(long id, int minutesFromNow, String status, String pin) {
        Instant start = NOW.plus(Duration.ofMinutes(minutesFromNow));
        return new DoorPinRow(id, ROOM, 7L, start, start.plus(Duration.ofHours(1)), start.plus(Duration.ofMinutes(5)),
                status, "enc:" + pin, true);
    }

    private void validPins(DoorPinRow... rows) {
        when(bookings.validDoorPins(ROOM, NOW)).thenReturn(List.of(rows));
    }

    @Test
    void validPinInTheWindowChecksInFromTheDoorSystem() {
        validPins(booking(41, -2, "RESERVED", "123456"));

        DoorEntry entry = door.enter(ROOM, "123456");

        assertThat(entry).isEqualTo(new DoorEntry(DoorEntryResult.CHECKED_IN, 41L, NOW.minus(Duration.ofMinutes(2)),
                NOW.plus(Duration.ofMinutes(3))));
        // „PIN angenommen“ in der Transaktion des Check-ins, vor deren Commit: Die Geräte reagieren erst danach
        InOrder order = inOrder(transactions, checkIns, eventLog);
        order.verify(transactions).getTransaction(argThat(writable()));
        order.verify(checkIns).checkIn(41L, CheckinSource.DOOR_SYSTEM);
        order.verify(eventLog).recordInCurrentTransaction(ROOM, DoorEventLog.ACCEPTED, Actor.USER, NOW);
        order.verify(transactions).commit(checkInTx);
        verify(eventLog, never()).record(anyLong(), any(), any(), any());
    }

    @Test
    void wrongPinIsRejectedWithoutBookingAndCheckIn() {
        validPins(booking(41, -2, "RESERVED", "123456"));

        DoorEntry entry = door.enter(ROOM, "654321");

        assertThat(entry).isEqualTo(DoorEntry.invalid());
        verify(checkIns, never()).checkIn(anyLong(), any());
        verify(eventLog).record(ROOM, DoorEventLog.REJECTED, Actor.USER, NOW);
    }

    @Test
    void pinOfALaterBookingIsTooEarly() {
        validPins(booking(41, -62, "CHECKED_IN", "111111"), booking(42, 58, "RESERVED", "222222"));

        DoorEntry entry = door.enter(ROOM, "222222");

        assertThat(entry.result()).isEqualTo(DoorEntryResult.REJECTED_NOT_YET_VALID);
        assertThat(entry.bookingId()).isEqualTo(42L);
        assertThat(entry.start()).isEqualTo(NOW.plus(Duration.ofMinutes(58)));
        verify(checkIns, never()).checkIn(anyLong(), any());
        verify(eventLog).record(ROOM, DoorEventLog.REJECTED, Actor.USER, NOW);
    }

    @Test
    void pinIsExpiredAfterTheDeadlineEvenBeforeTheReleaseJob() {
        validPins(booking(41, -5, "RESERVED", "123456"));

        DoorEntry entry = door.enter(ROOM, "123456");

        assertThat(entry.result()).isEqualTo(DoorEntryResult.REJECTED_EXPIRED);
        assertThat(entry.checkinDeadline()).isEqualTo(NOW);
        verify(checkIns, never()).checkIn(anyLong(), any());
    }

    @Test
    void checkedInBookingOpensAgainWithoutSecondCheckIn() {
        validPins(booking(41, -30, "CHECKED_IN", "123456"));

        assertThat(door.enter(ROOM, "123456").result()).isEqualTo(DoorEntryResult.OPENED);
        verify(checkIns, never()).checkIn(anyLong(), any());
        verify(eventLog).record(ROOM, DoorEventLog.ACCEPTED, Actor.USER, NOW);
    }

    @Test
    void deadlinePassingBetweenCheckAndCheckInIsExpired() {
        validPins(booking(41, -2, "RESERVED", "123456"));
        when(checkIns.checkIn(41L, CheckinSource.DOOR_SYSTEM)).thenThrow(new CheckinExpiredException("zu spät"));

        assertThat(door.enter(ROOM, "123456").result()).isEqualTo(DoorEntryResult.REJECTED_EXPIRED);
        // Die Transaktion des Check-ins rollt ganz zurück, die Ablehnung kommt in einer eigenen ins Log
        verify(transactions).rollback(checkInTx);
        verify(transactions, never()).commit(checkInTx);
        verify(eventLog, never()).recordInCurrentTransaction(anyLong(), any(), any(), any());
        verify(eventLog).record(ROOM, DoorEventLog.REJECTED, Actor.USER, NOW);
    }

    @Test
    void concurrentCheckInInTheAppOpensTheDoor() {
        DoorPinRow reserved = booking(41, -2, "RESERVED", "123456");
        validPins(reserved);
        when(checkIns.checkIn(41L, CheckinSource.DOOR_SYSTEM)).thenThrow(new BookingConflictException(
                BookingConflictException.Code.INVALID_STATUS, "Bereits eingecheckt."));
        when(bookings.doorPin(41L)).thenReturn(Optional.of(new DoorPinRow(41, ROOM, 7L, reserved.start(),
                reserved.end(), reserved.checkinDeadline(), "CHECKED_IN", reserved.pinEncrypted(), true)));

        assertThat(door.enter(ROOM, "123456").result()).isEqualTo(DoorEntryResult.OPENED);
        verify(transactions).rollback(checkInTx);
        verify(eventLog).record(ROOM, DoorEventLog.ACCEPTED, Actor.USER, NOW);
    }

    @Test
    void concurrentCancellationRejectsThePin() {
        DoorPinRow reserved = booking(41, -2, "RESERVED", "123456");
        validPins(reserved);
        when(checkIns.checkIn(41L, CheckinSource.DOOR_SYSTEM)).thenThrow(new BookingConflictException(
                BookingConflictException.Code.INVALID_STATUS, "Einchecken ist nicht möglich (Status CANCELLED)."));
        when(bookings.doorPin(41L)).thenReturn(Optional.of(new DoorPinRow(41, ROOM, 7L, reserved.start(),
                reserved.end(), reserved.checkinDeadline(), "CANCELLED", reserved.pinEncrypted(), false)));

        assertThat(door.enter(ROOM, "123456").result()).isEqualTo(DoorEntryResult.REJECTED_INVALID);
        verify(eventLog).record(eq(ROOM), eq(DoorEventLog.REJECTED), eq(Actor.USER), any());
    }

    /** Freigegeben (No-Show) um {@code NOW - 5 min}, Zeitraum läuft noch; der PIN gilt nicht mehr. */
    private static DoorPinRow released(long id, String pin) {
        Instant start = NOW.minus(Duration.ofMinutes(10));
        return new DoorPinRow(id, ROOM, 7L, start, start.plus(Duration.ofHours(1)), start.plus(Duration.ofMinutes(5)),
                "RELEASED", "enc:" + pin, false);
    }

    @Test
    void pinOfAReleasedBookingStaysRejectedButNamesTheBooking() {
        validPins();
        DoorPinRow released = released(41, "123456");
        when(bookings.releasedDoorPins(ROOM, NOW)).thenReturn(List.of(released));

        DoorEntry entry = door.enter(ROOM, "123456");

        // Die Tür kennt den PIN nicht mehr (INT-35); der Simulator erfährt, zu welcher Buchung er gehörte
        assertThat(entry).isEqualTo(new DoorEntry(DoorEntryResult.REJECTED_INVALID, 41L, released.start(),
                released.checkinDeadline(), true));
        assertThat(door.enterPin(ROOM, "123456")).isEqualTo(DoorEntryResult.REJECTED_INVALID);
        verify(checkIns, never()).checkIn(anyLong(), any());
        verify(eventLog, times(2)).record(ROOM, DoorEventLog.REJECTED, Actor.USER, NOW);
    }

    @Test
    void wrongPinIsNotTakenForAReleasedBooking() {
        validPins();
        when(bookings.releasedDoorPins(ROOM, NOW)).thenReturn(List.of(released(41, "123456")));

        assertThat(door.enter(ROOM, "654321")).isEqualTo(DoorEntry.invalid());
        assertThat(door.enter(ROOM, null)).isEqualTo(DoorEntry.invalid());
    }

    @Test
    void enterPinReturnsOnlyTheResult() {
        validPins(booking(41, -2, "RESERVED", "123456"));

        assertThat(door.enterPin(ROOM, " 123456 ")).isEqualTo(DoorEntryResult.CHECKED_IN);
        assertThat(door.enterPin(ROOM, null)).isEqualTo(DoorEntryResult.REJECTED_INVALID);
    }
}
