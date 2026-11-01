package at.mci.meetingroombooking.devices;

import at.mci.meetingroombooking.devices.DoorEntryRejectedException.Code;
import at.mci.meetingroombooking.facility.AccessType;
import at.mci.meetingroombooking.facility.Room;
import at.mci.meetingroombooking.facility.RoomRepository;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.time.format.DateTimeFormatter;
import org.springframework.stereotype.Service;

/**
 * Türsystem-Simulator im Admin-Bereich (INT-36, CLAUDE.md „Türsystem-Simulator statt echter Anbindung“): Ein Admin
 * gibt an einem Raum einen PIN ein, als stünde jemand an der Tür. Geprüft und eingecheckt wird im simulierten
 * Türsystem ({@link SimulatedDoorSystem#enter}) mit derselben Logik wie beim Check-in in der App
 * ({@code CheckInService}); hier kommen nur der Schalter {@code devices.door-simulator.enabled}, die Prüfung des
 * Raums und die Meldungen dazu. Jede Eingabe an einer Tür steht im Ereignislog ({@code PIN_ACCEPTED} bzw.
 * {@code PIN_REJECTED}); ohne Tür (Raum unbekannt, kein DIGITAL, Simulator aus) gibt es keinen Eintrag.
 */
@Service
class DoorSimulatorService {

    /** Meldungen in Wiener Ortszeit, wie die Oberfläche (CLAUDE.md, UTC nur in der DB). */
    static final ZoneId MCI_ZONE = ZoneId.of("Europe/Vienna");
    private static final DateTimeFormatter TIME = DateTimeFormatter.ofPattern("HH:mm");
    private static final DateTimeFormatter DAY = DateTimeFormatter.ofPattern("dd.MM.");

    private final SimulatedDoorSystem door;
    private final DeviceBookingQueries bookings;
    private final RoomRepository rooms;
    private final DevicesProperties properties;
    private final Clock clock;

    DoorSimulatorService(SimulatedDoorSystem door, DeviceBookingQueries bookings, RoomRepository rooms,
            DevicesProperties properties, Clock clock) {
        this.door = door;
        this.bookings = bookings;
        this.rooms = rooms;
        this.properties = properties;
        this.clock = clock;
    }

    /**
     * PIN an der Tür des Raums eingeben. Öffnet die Tür, kommt die Buchung zurück (eingecheckt oder schon vorher
     * eingecheckt); sonst {@link DoorEntryRejectedException} mit dem Grund.
     */
    DoorEntryResponse enter(long roomId, String pin) {
        if (!properties.doorSimulatorEnabled()) {
            throw new DoorEntryRejectedException(Code.SIMULATOR_DISABLED, "Der Türsystem-Simulator ist ausgeschaltet.");
        }
        Room room = rooms.findById(roomId).orElseThrow(() ->
                new DoorEntryRejectedException(Code.ROOM_NOT_FOUND, "Raum " + roomId + " existiert nicht."));
        if (room.getAccessType() != AccessType.DIGITAL) {
            throw new DoorEntryRejectedException(Code.NO_DOOR_SYSTEM, "Raum " + room.getName()
                    + " hat kein Türsystem. Den Simulator gibt es nur für Räume mit PIN an der Tür.");
        }

        DoorEntry entry = door.enter(roomId, pin);
        return switch (entry.result()) {
            case CHECKED_IN, OPENED -> bookings.doorEntryBooking(entry.bookingId())
                    .map(booking -> DoorEntryResponse.of(entry.result(), booking))
                    // Die Buchung gibt es, sie wurde eben gesperrt und eingecheckt; fehlt sie, ist etwas faul
                    .orElseThrow(() -> new IllegalStateException("Buchung " + entry.bookingId() + " fehlt"));
            // Schon freigegeben (No-Show), Zeitraum läuft noch: wie beim Check-in in der App 410 (INT-31)
            case REJECTED_INVALID -> throw entry.released() ? expired(entry, "der Raum wurde freigegeben")
                    : new DoorEntryRejectedException(Code.PIN_INVALID,
                            "PIN ungültig: Er gehört zu keiner laufenden oder kommenden Buchung in diesem Raum.");
            case REJECTED_NOT_YET_VALID -> throw new DoorEntryRejectedException(Code.CHECKIN_NOT_OPEN,
                    "Zu früh: Der PIN gilt erst ab Beginn der Buchung " + when(entry.start()) + ".");
            case REJECTED_EXPIRED -> throw expired(entry, "der Raum wird freigegeben");
        };
    }

    private static DoorEntryRejectedException expired(DoorEntry entry, String release) {
        return new DoorEntryRejectedException(Code.CHECKIN_EXPIRED,
                "Frist abgelaufen: Einchecken ging nur bis " + time(entry.checkinDeadline()) + ", " + release + ".");
    }

    /** „um 10:00“ am selben Tag, sonst „am 03.11. um 10:00“ (Wiener Zeit). */
    private String when(Instant instant) {
        ZonedDateTime at = instant.atZone(MCI_ZONE);
        boolean today = at.toLocalDate().equals(clock.instant().atZone(MCI_ZONE).toLocalDate());
        return (today ? "" : "am " + DAY.format(at) + " ") + "um " + TIME.format(at);
    }

    private static String time(Instant instant) {
        return TIME.format(instant.atZone(MCI_ZONE));
    }
}
