package at.mci.meetingroombooking.booking;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Component;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Ghost-Schutz der Serien (INT-93, Linear: „Nach 2 verpassten Check-ins in Folge storniert der Freigabe-Job die
 * restlichen Termine und benachrichtigt die Person“, docs/serienbuchungen.md 2.8). Läuft im Freigabe-Job
 * ({@link BookingReleaseService#run}) nach dem Freigeben und Abschließen; so zählen auch Termine, die beim Buchen
 * desselben Zeitraums freigegeben wurden ({@link BookingReleaseService#releaseExpiredOverlapping}).
 *
 * <p>Sind die letzten zwei entschiedenen Termine einer aktiven Serie freigegeben ({@link SeriesRules#twoNoShowsInARow}),
 * werden alle noch nicht begonnenen Reservierungen der Serie storniert und die Serie {@code AUTO_CANCELLED}; die
 * Person bekommt einen Hinweis ({@link BookingSeriesCancelled}). Gibt es keinen künftigen Termin mehr, bleibt die
 * Serie, wie sie ist.
 *
 * <p>Jede Serie in einer eigenen Transaktion: Serie sperren, Status und Folge neu prüfen, dann die Termine sperren und
 * ändern. Ein zweiter Lauf, eine zweite Instanz oder ein gleichzeitiges Stornieren findet die Serie nicht mehr aktiv
 * und tut nichts (idempotent); ein Fehler bei einer Serie hält die anderen nicht auf. Ein eigener Baustein statt einer
 * Methode in {@link BookingSeriesService}, weil dieser den Freigabe-Job braucht (sonst ein Kreis).
 */
@Component
class SeriesAutoCancel {

    private static final Logger log = LoggerFactory.getLogger(SeriesAutoCancel.class);

    private final BookingSeriesRepository seriesRepository;
    private final BookingRepository bookings;
    private final ApplicationEventPublisher events;
    private final TransactionTemplate transaction;

    SeriesAutoCancel(BookingSeriesRepository seriesRepository, BookingRepository bookings,
            ApplicationEventPublisher events, PlatformTransactionManager transactionManager) {
        this.seriesRepository = seriesRepository;
        this.bookings = bookings;
        this.events = events;
        this.transaction = new TransactionTemplate(transactionManager);
    }

    /** Ein Durchgang zum Zeitpunkt {@code now}; liefert die Zahl der stornierten Serien. */
    int run(Instant now) {
        int cancelled = 0;
        for (Long id : seriesRepository.findAutoCancelCandidateIds(now)) {
            try {
                if (Boolean.TRUE.equals(transaction.execute(status -> cancelAfterTwoNoShows(id, now)))) {
                    cancelled++;
                }
            } catch (RuntimeException e) {
                log.error("Freigabe-Job: Serie {} nicht bearbeitet", id, e);
            }
        }
        return cancelled;
    }

    private boolean cancelAfterTwoNoShows(Long seriesId, Instant now) {
        BookingSeries series = seriesRepository.findByIdForUpdate(seriesId).orElse(null);
        if (series == null || series.getStatus() != SeriesStatus.ACTIVE) {
            return false;
        }
        // Nach der Sperre der Serie neu gelesen: hat inzwischen jemand eingecheckt, gilt die Folge nicht mehr
        List<SeriesOccurrenceRow> rows = seriesRepository.findOccurrenceRows(seriesId);
        if (!SeriesRules.twoNoShowsInARow(rows.stream().map(SeriesOccurrenceRow::status).toList())) {
            return false;
        }
        Long ownerId = series.getUser() == null ? null : series.getUser().getId();

        int cancelled = 0;
        Instant firstStart = null;
        for (SeriesOccurrenceRow row : rows) {
            if (row.status() != BookingStatus.RESERVED || !row.start().isAfter(now)) {
                continue;
            }
            Booking booking = bookings.findByIdForUpdate(row.bookingId()).orElse(null);
            if (booking == null || booking.getStatus() != BookingStatus.RESERVED || !booking.getStart().isAfter(now)) {
                continue;
            }
            // Über setStatus, damit der Tür-PIN in derselben Transaktion ungültig wird (ck_booking_door_pin_valid)
            booking.setStatus(BookingStatus.CANCELLED);
            // cancelledBy = null: Teil der Stornierung der Serie; den einen Hinweis schickt BookingSeriesCancelled
            events.publishEvent(new BookingCancelled(booking.getId(), booking.getRoom().getId(), ownerId,
                    booking.getStart(), booking.getEnd(), null));
            cancelled++;
            if (firstStart == null) {
                firstStart = booking.getStart();
            }
        }
        if (cancelled == 0) {
            return false;
        }
        series.end(SeriesStatus.AUTO_CANCELLED, now.truncatedTo(ChronoUnit.SECONDS));
        events.publishEvent(new BookingSeriesCancelled(seriesId, ownerId, null, cancelled, firstStart));
        return true;
    }
}
