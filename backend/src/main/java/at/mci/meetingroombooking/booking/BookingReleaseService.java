package at.mci.meetingroombooking.booking;

import at.mci.meetingroombooking.roomstate.RoomStateService;
import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.function.BiPredicate;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Freigabe-Job (ohne Zeitsteuerung, die macht {@link BookingReleaseJob}):
 * <ul>
 *   <li>RESERVED mit erreichter Check-in-Frist → RELEASED, Ereignis {@link BookingReleased}</li>
 *   <li>CHECKED_IN mit erreichtem Ende → COMPLETED, Ereignis {@link BookingCompleted}</li>
 *   <li>Serien mit zwei verpassten Check-ins in Folge → restliche Termine CANCELLED, Serie AUTO_CANCELLED
 *   ({@link SeriesAutoCancel}, INT-93)</li>
 *   <li>danach Abgleich der Status-Events ({@link RoomStateService#syncAll})</li>
 * </ul>
 * Die Frist ist exklusiv wie beim Check-in (INT-31): Ab {@code checkin_deadline <= now} ist die Buchung abgelaufen,
 * ab {@code end_ts <= now} beendet. Jede Buchung wird in einer eigenen Transaktion gesperrt
 * ({@link BookingRepository#findByIdForUpdate}) und erneut geprüft, damit der Job nicht mit Check-in, Storno oder
 * Auschecken kollidiert. Ein zweiter Lauf ändert deshalb nichts (idempotent).
 *
 * <p>Die Anzeige hängt nicht vom Job ab: Status, Timeline und Limits behandeln abgelaufene Reservierungen schon als
 * frei. Den Zeitraum gibt erst die Freigabe für den Constraint frei; deshalb gibt auch {@link BookingService#create}
 * abgelaufene Reservierungen im gewünschten Zeitraum sofort frei ({@link #releaseExpiredOverlapping}).
 */
@Service
public class BookingReleaseService {

    private static final Logger log = LoggerFactory.getLogger(BookingReleaseService.class);

    /**
     * Ergebnis eines Laufs: freigegebene und abgeschlossene Buchungen, geschriebene Status-Events und automatisch
     * stornierte Serien (INT-93).
     */
    public record Result(int released, int completed, int stateEvents, int seriesCancelled) {

        /** Ohne Serien (wie vor INT-93). */
        public Result(int released, int completed, int stateEvents) {
            this(released, completed, stateEvents, 0);
        }
    }

    private final BookingRepository bookings;
    private final RoomStateService roomStates;
    private final SeriesAutoCancel seriesAutoCancel;
    private final ApplicationEventPublisher events;
    private final TransactionTemplate transaction;
    private final Clock clock;

    BookingReleaseService(BookingRepository bookings, RoomStateService roomStates, SeriesAutoCancel seriesAutoCancel,
            ApplicationEventPublisher events, PlatformTransactionManager transactionManager, Clock clock) {
        this.bookings = bookings;
        this.roomStates = roomStates;
        this.seriesAutoCancel = seriesAutoCancel;
        this.events = events;
        this.transaction = new TransactionTemplate(transactionManager);
        this.clock = clock;
    }

    /** Ein Lauf des Freigabe-Jobs zum Zeitpunkt der {@link Clock}. */
    public Result run() {
        Instant now = clock.instant();
        int released = each(bookings.findExpiredReservationIds(BookingStatus.RESERVED, now), now,
                this::releaseIfExpired);
        int completed = each(bookings.findEndedCheckInIds(BookingStatus.CHECKED_IN, now), now,
                this::completeIfEnded);
        // Nach den Freigaben, damit die gerade freigegebenen Termine schon als verpasst zählen (INT-93)
        int seriesCancelled = seriesAutoCancel.run(now);
        // Nach den Freigaben: deren Status-Events schreibt der Listener nach dem Commit mit dem genauen Zeitpunkt
        int stateEvents = roomStates.syncAll(now);
        if (released + completed + seriesCancelled + stateEvents > 0) {
            log.info("Freigabe-Job: {} freigegeben, {} abgeschlossen, {} Serien storniert, {} Status-Events",
                    released, completed, seriesCancelled, stateEvents);
        }
        return new Result(released, completed, stateEvents, seriesCancelled);
    }

    /**
     * Gibt abgelaufene Reservierungen eines Raums frei, die sich mit {@code [start, end)} überschneiden. Läuft in
     * der Transaktion des Aufrufers ({@link BookingService#create}) und schreibt die Änderung sofort, damit die
     * neue Buchung danach nicht am Constraint scheitert.
     */
    void releaseExpiredOverlapping(Long roomId, Instant start, Instant end, Instant now) {
        List<Booking> expired = bookings.findExpiredReservationsForUpdate(roomId, start, end,
                BookingStatus.RESERVED, now);
        expired.forEach(this::release);
        if (!expired.isEmpty()) {
            bookings.flush();
        }
    }

    /** Jede Buchung in einer eigenen Transaktion; ein Fehler bei einer hält die anderen nicht auf. */
    private int each(List<Long> ids, Instant now, BiPredicate<Long, Instant> change) {
        int changed = 0;
        for (Long id : ids) {
            try {
                if (Boolean.TRUE.equals(transaction.execute(status -> change.test(id, now)))) {
                    changed++;
                }
            } catch (RuntimeException e) {
                log.error("Freigabe-Job: Buchung {} nicht bearbeitet", id, e);
            }
        }
        return changed;
    }

    private boolean releaseIfExpired(Long id, Instant now) {
        Booking booking = bookings.findByIdForUpdate(id).orElse(null);
        if (booking == null || booking.getStatus() != BookingStatus.RESERVED
                || booking.getCheckinDeadline().isAfter(now)) {
            return false;
        }
        release(booking);
        return true;
    }

    private boolean completeIfEnded(Long id, Instant now) {
        Booking booking = bookings.findByIdForUpdate(id).orElse(null);
        if (booking == null || booking.getStatus() != BookingStatus.CHECKED_IN || booking.getEnd().isAfter(now)) {
            return false;
        }
        booking.setStatus(BookingStatus.COMPLETED);
        events.publishEvent(new BookingCompleted(booking.getId(), booking.getRoom().getId(), ownerId(booking),
                booking.getStart(), booking.getEnd(), false));
        return true;
    }

    private void release(Booking booking) {
        booking.setStatus(BookingStatus.RELEASED);
        events.publishEvent(new BookingReleased(booking.getId(), booking.getRoom().getId(), ownerId(booking),
                booking.getStart(), booking.getEnd(), booking.getCheckinDeadline()));
    }

    /** Leer nach der Anonymisierung; liest nur den Fremdschlüssel, ohne den Nutzer zu laden. */
    private static Long ownerId(Booking booking) {
        return booking.getUser() == null ? null : booking.getUser().getId();
    }
}
