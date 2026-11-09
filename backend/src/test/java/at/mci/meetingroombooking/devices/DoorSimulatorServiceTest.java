package at.mci.meetingroombooking.devices;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import at.mci.meetingroombooking.booking.CheckinSource;
import at.mci.meetingroombooking.devices.DeviceBookingQueries.DoorEntryBooking;
import at.mci.meetingroombooking.devices.DoorEntryRejectedException.Code;
import at.mci.meetingroombooking.facility.AccessType;
import at.mci.meetingroombooking.facility.Room;
import at.mci.meetingroombooking.facility.RoomRepository;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

/**
 * Türsystem-Simulator (INT-36) ohne Datenbank: Schalter, Prüfung des Raums und die Meldungen zu jedem Ergebnis der
 * Tür. Uhr: Montag, 2. November 2026, 10:02 in Wien (09:02 UTC).
 */
class DoorSimulatorServiceTest {

    private static final Instant NOW = Instant.parse("2026-11-02T09:02:00Z");
    private static final long ROOM = 3;

    private final SimulatedDoorSystem door = mock(SimulatedDoorSystem.class);
    private final DeviceBookingQueries bookings = mock(DeviceBookingQueries.class);
    private final RoomRepository rooms = mock(RoomRepository.class);

    private DoorSimulatorService service(boolean enabled) {
        DevicesProperties properties = new DevicesProperties(10, null, new DevicesProperties.DoorSimulator(enabled));
        return new DoorSimulatorService(door, bookings, rooms, properties, Clock.fixed(NOW, ZoneOffset.UTC));
    }

    private void room(AccessType accessType) {
        Room room = mock(Room.class);
        when(room.getName()).thenReturn("I-0.12 Besprechung");
        when(room.getAccessType()).thenReturn(accessType);
        when(rooms.findById(ROOM)).thenReturn(Optional.of(room));
    }

    private static DoorEntryRejectedException rejection(Runnable call) {
        try {
            call.run();
        } catch (DoorEntryRejectedException e) {
            return e;
        }
        throw new AssertionError("keine Ablehnung");
    }

    @Test
    void checkInReturnsTheBookingAsAdminsSeeIt() {
        room(AccessType.DIGITAL);
        Instant start = Instant.parse("2026-11-02T09:00:00Z");
        when(door.enter(ROOM, "123456")).thenReturn(new DoorEntry(DoorEntryResult.CHECKED_IN, 41L, start,
                start.plusSeconds(300)));
        when(bookings.doorEntryBooking(41)).thenReturn(Optional.of(new DoorEntryBooking(41, ROOM,
                "I-0.12 Besprechung", "Lena Lehrende", start, start.plusSeconds(3600), NOW, "DOOR_SYSTEM")));

        DoorEntryResponse response = service(true).enter(ROOM, "123456");

        assertThat(response).isEqualTo(new DoorEntryResponse(DoorEntryResult.CHECKED_IN, ROOM, "I-0.12 Besprechung",
                41, "Lena Lehrende", start, start.plusSeconds(3600), NOW, CheckinSource.DOOR_SYSTEM));
    }

    @Test
    void anonymisedBookingHasNoName() {
        room(AccessType.DIGITAL);
        Instant start = Instant.parse("2026-11-02T08:00:00Z");
        when(door.enter(ROOM, "123456")).thenReturn(new DoorEntry(DoorEntryResult.OPENED, 41L, start,
                start.plusSeconds(300)));
        when(bookings.doorEntryBooking(41)).thenReturn(Optional.of(new DoorEntryBooking(41, ROOM,
                "I-0.12 Besprechung", null, start, start.plusSeconds(7200), start.plusSeconds(60), "APP")));

        DoorEntryResponse response = service(true).enter(ROOM, "123456");

        assertThat(response.result()).isEqualTo(DoorEntryResult.OPENED);
        assertThat(response.userName()).isNull();
        assertThat(response.checkinSource()).isEqualTo(CheckinSource.APP);
    }

    @Test
    void wrongPinIsInvalid() {
        room(AccessType.DIGITAL);
        when(door.enter(ROOM, "000000")).thenReturn(DoorEntry.invalid());

        DoorEntryRejectedException e = rejection(() -> service(true).enter(ROOM, "000000"));

        assertThat(e.getCode()).isEqualTo(Code.PIN_INVALID);
        assertThat(e.getCode().status).isEqualTo(HttpStatus.UNPROCESSABLE_ENTITY);
        assertThat(e.getMessage()).startsWith("PIN ungültig");
    }

    @Test
    void tooEarlyNamesTheStartInViennaTime() {
        room(AccessType.DIGITAL);
        Instant start = Instant.parse("2026-11-02T10:00:00Z");
        when(door.enter(ROOM, "123456")).thenReturn(new DoorEntry(DoorEntryResult.REJECTED_NOT_YET_VALID, 42L,
                start, start.plusSeconds(300)));

        DoorEntryRejectedException e = rejection(() -> service(true).enter(ROOM, "123456"));

        assertThat(e.getCode()).isEqualTo(Code.CHECKIN_NOT_OPEN);
        assertThat(e.getCode().status).isEqualTo(HttpStatus.CONFLICT);
        assertThat(e.getMessage()).isEqualTo("Zu früh: Der PIN gilt erst ab Beginn der Buchung um 11:00.");
    }

    @Test
    void tooEarlyOnAnotherDayNamesTheDay() {
        room(AccessType.DIGITAL);
        Instant start = Instant.parse("2026-11-03T13:30:00Z");
        when(door.enter(ROOM, "123456")).thenReturn(new DoorEntry(DoorEntryResult.REJECTED_NOT_YET_VALID, 42L,
                start, start.plusSeconds(300)));

        assertThat(rejection(() -> service(true).enter(ROOM, "123456")).getMessage())
                .isEqualTo("Zu früh: Der PIN gilt erst ab Beginn der Buchung am 03.11. um 14:30.");
    }

    @Test
    void expiredNamesTheDeadline() {
        room(AccessType.DIGITAL);
        Instant start = Instant.parse("2026-11-02T08:45:00Z");
        when(door.enter(ROOM, "123456")).thenReturn(new DoorEntry(DoorEntryResult.REJECTED_EXPIRED, 41L, start,
                start.plusSeconds(300)));

        DoorEntryRejectedException e = rejection(() -> service(true).enter(ROOM, "123456"));

        assertThat(e.getCode()).isEqualTo(Code.CHECKIN_EXPIRED);
        assertThat(e.getCode().status).isEqualTo(HttpStatus.GONE);
        assertThat(e.getMessage())
                .isEqualTo("Frist abgelaufen: Einchecken ging nur bis 09:50, der Raum wird freigegeben.");
    }

    @Test
    void releasedBookingIsExpiredLikeTheCheckInInTheApp() {
        room(AccessType.DIGITAL);
        Instant start = Instant.parse("2026-11-02T08:45:00Z");
        // Der Freigabe-Job war schneller: Die Tür kennt den PIN nicht mehr, die Buchung läuft aber noch
        when(door.enter(ROOM, "123456")).thenReturn(DoorEntry.released(41L, start, start.plusSeconds(300)));

        DoorEntryRejectedException e = rejection(() -> service(true).enter(ROOM, "123456"));

        assertThat(e.getCode()).isEqualTo(Code.CHECKIN_EXPIRED);
        assertThat(e.getCode().status).isEqualTo(HttpStatus.GONE);
        assertThat(e.getMessage())
                .isEqualTo("Frist abgelaufen: Einchecken ging nur bis 09:50, der Raum wurde freigegeben.");
    }

    @Test
    void roomWithoutDoorSystemIsRejectedBeforeTheDoor() {
        room(AccessType.KEYBOX);

        DoorEntryRejectedException e = rejection(() -> service(true).enter(ROOM, "2580"));

        assertThat(e.getCode()).isEqualTo(Code.NO_DOOR_SYSTEM);
        assertThat(e.getMessage()).contains("I-0.12 Besprechung").contains("kein Türsystem");
        verify(door, never()).enter(anyLong(), anyString());
    }

    @Test
    void unknownRoomIsNotFound() {
        when(rooms.findById(99L)).thenReturn(Optional.empty());

        DoorEntryRejectedException e = rejection(() -> service(true).enter(99, "123456"));

        assertThat(e.getCode()).isEqualTo(Code.ROOM_NOT_FOUND);
        assertThat(e.getMessage()).isEqualTo("Raum 99 existiert nicht.");
    }

    @Test
    void switchedOffSimulatorTouchesNoDoor() {
        room(AccessType.DIGITAL);

        assertThatThrownBy(() -> service(false).enter(ROOM, "123456"))
                .isInstanceOf(DoorEntryRejectedException.class)
                .hasMessage("Der Türsystem-Simulator ist ausgeschaltet.")
                .extracting(e -> ((DoorEntryRejectedException) e).getCode())
                .isEqualTo(Code.SIMULATOR_DISABLED);
        verify(door, never()).enter(anyLong(), anyString());
    }

    @Test
    void simulatorIsOnWithoutConfiguration() {
        assertThat(new DevicesProperties(10, null, null).doorSimulatorEnabled()).isTrue();
    }
}
