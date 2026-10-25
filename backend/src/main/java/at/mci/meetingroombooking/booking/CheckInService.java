package at.mci.meetingroombooking.booking;

import at.mci.meetingroombooking.booking.BookingConflictException.Code;
import java.time.Clock;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

/**
 * Check-in einer Buchung. Das Fenster beginnt mit dem Buchungsbeginn und endet (exklusiv) mit der
 * {@code checkin_deadline}; davor 409 {@code CHECKIN_NOT_OPEN}, danach 410. In der App checkt nur die buchende
 * Person ein ({@link #checkInAsOwner}); das Türsystem prüft den PIN selbst und ruft {@link #checkIn} mit
 * {@link CheckinSource#DOOR_SYSTEM} auf.
 */
@Service
public class CheckInService {

    private final BookingRepository bookings;
    private final ApplicationEventPublisher events;
    private final Clock clock;

    public CheckInService(BookingRepository bookings, ApplicationEventPublisher events, Clock clock) {
        this.bookings = bookings;
        this.events = events;
        this.clock = clock;
    }

    /** Check-in über die App: nur die buchende Person. */
    @Transactional
    public BookingResponse checkInAsOwner(Long bookingId, Long userId) {
        Booking booking = lockedBooking(bookingId);
        Long ownerId = booking.getUser() == null ? null : booking.getUser().getId();
        if (!userId.equals(ownerId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Nur die buchende Person kann einchecken.");
        }
        return checkIn(booking, CheckinSource.APP);
    }

    /** Check-in ohne Personenprüfung, für das Türsystem nach erfolgreicher PIN-Eingabe. */
    @Transactional
    public BookingResponse checkIn(Long bookingId, CheckinSource source) {
        return checkIn(lockedBooking(bookingId), source);
    }

    private BookingResponse checkIn(Booking booking, CheckinSource source) {
        Instant now = clock.instant().truncatedTo(ChronoUnit.SECONDS);
        if (booking.getStatus() == BookingStatus.CHECKED_IN) {
            throw new BookingConflictException(Code.INVALID_STATUS, "Bereits eingecheckt.");
        }
        if (booking.getStatus() == BookingStatus.RELEASED) {
            throw new CheckinExpiredException(expiredMessage(booking));
        }
        if (booking.getStatus() != BookingStatus.RESERVED) {
            throw new BookingConflictException(Code.INVALID_STATUS,
                    "Einchecken ist nicht möglich (Status " + booking.getStatus() + ").");
        }
        if (now.isBefore(booking.getStart())) {
            throw new BookingConflictException(Code.CHECKIN_NOT_OPEN,
                    "Einchecken ist erst ab Beginn der Buchung möglich.");
        }
        if (!now.isBefore(booking.getCheckinDeadline())) {
            throw new CheckinExpiredException(expiredMessage(booking));
        }

        booking.checkIn(now, source);
        events.publishEvent(new CheckedIn(booking.getId(), booking.getRoom().getId(),
                booking.getUser() == null ? null : booking.getUser().getId(), booking.getStart(), booking.getEnd(),
                now, source));
        return BookingResponse.of(booking);
    }

    private static String expiredMessage(Booking booking) {
        return "Die Check-in-Frist ist abgelaufen (bis " + booking.getCheckinDeadline()
                + "), der Raum wurde freigegeben.";
    }

    private Booking lockedBooking(Long bookingId) {
        return bookings.findByIdForUpdate(bookingId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "Buchung " + bookingId + " existiert nicht."));
    }
}
