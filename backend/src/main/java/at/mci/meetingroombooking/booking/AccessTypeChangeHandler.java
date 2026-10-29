package at.mci.meetingroombooking.booking;

import at.mci.meetingroombooking.facility.AccessType;
import at.mci.meetingroombooking.facility.RoomAccessTypeChanged;
import java.time.Clock;
import java.time.Instant;
import java.util.List;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;

/**
 * Zieht die Tür-PINs nach, wenn ein Admin die Zugangsart eines Raums ändert (INT-96). Läuft in der Transaktion der
 * Raumänderung, damit Raum und Buchungen gemeinsam committet oder zurückgerollt werden:
 * <ul>
 *   <li>weg von DIGITAL: Gültige PINs aller noch nicht abgeschlossenen Buchungen gelten nicht mehr (auch abgelaufene,
 *   die der Freigabe-Job noch nicht erfasst hat; danach fände ihn das Türsystem nicht mehr, weil der Raum nicht mehr
 *   DIGITAL ist).</li>
 *   <li>hin zu DIGITAL: Buchungen, die den Raum noch blockieren ({@link Booking#isActiveAt}), bekommen einen neuen
 *   PIN, auch laufende eingecheckte.</li>
 * </ul>
 * Für jede betroffene Buchung folgt {@link BookingAccessChanged}; Türsystem und Benachrichtigung reagieren nach dem
 * Commit. Die Sperre pro Raum ({@link RoomBookingLock}) verhindert, dass eine gleichzeitige Buchung die alte
 * Zugangsart sieht und danach committet.
 */
@Component
class AccessTypeChangeHandler {

    private static final List<BookingStatus> OPEN = List.of(BookingStatus.RESERVED, BookingStatus.CHECKED_IN);

    private final BookingRepository bookings;
    private final RoomBookingLock roomLock;
    private final DoorPins doorPins;
    private final ApplicationEventPublisher events;
    private final Clock clock;

    AccessTypeChangeHandler(BookingRepository bookings, RoomBookingLock roomLock, DoorPins doorPins,
            ApplicationEventPublisher events, Clock clock) {
        this.bookings = bookings;
        this.roomLock = roomLock;
        this.doorPins = doorPins;
        this.events = events;
        this.clock = clock;
    }

    @EventListener
    void on(RoomAccessTypeChanged event) {
        // Wie beim Buchen: erst der Raum, dann die Buchungszeilen
        roomLock.lock(event.roomId());
        Instant now = clock.instant();
        boolean wasDigital = event.previous() == AccessType.DIGITAL;
        boolean isDigital = event.current() == AccessType.DIGITAL;

        for (Booking booking : bookings.findByRoomAndStatusForUpdate(event.roomId(), OPEN)) {
            boolean active = booking.isActiveAt(now);
            boolean invalidated = false;
            boolean assigned = false;
            if (wasDigital && booking.isDoorPinValid()) {
                booking.invalidateDoorPin();
                invalidated = true;
            }
            if (isDigital && active) {
                doorPins.assign(booking);
                assigned = true;
            }
            if (active || invalidated) {
                events.publishEvent(new BookingAccessChanged(booking.getId(), event.roomId(),
                        booking.getUser() == null ? null : booking.getUser().getId(), event.previous(),
                        event.current(), invalidated, assigned, active));
            }
        }
    }
}
