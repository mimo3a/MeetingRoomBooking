package at.mci.meetingroombooking.notification;

import at.mci.meetingroombooking.booking.BookingAccessChanged;
import at.mci.meetingroombooking.booking.BookingCancelled;
import at.mci.meetingroombooking.booking.BookingCompleted;
import at.mci.meetingroombooking.booking.BookingReleased;
import at.mci.meetingroombooking.booking.BookingSeriesCancelled;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

/**
 * Hinweise auf Buchungsereignisse, erst nach dem Commit. Die Ereignisse kommen vom Freigabe-Job
 * ({@code BookingReleaseService}: Freigabe, reguläres Ende) bzw. aus Anfragen (Auschecken, Storno, Freigabe beim
 * Buchen desselben Zeitraums). Ein Fehler wird nur geloggt; die Buchung ist schon gespeichert.
 */
@Component
class BookingNotificationListener {

    private static final Logger log = LoggerFactory.getLogger(BookingNotificationListener.class);

    private final BookingNotifier notifier;

    BookingNotificationListener(BookingNotifier notifier) {
        this.notifier = notifier;
    }

    /** No-Show: Frist ohne Check-in abgelaufen. */
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    void on(BookingReleased event) {
        notify(event.bookingId(), NotificationKind.RELEASED, false);
    }

    /**
     * Reguläres Ende: Hinweis für jede Zugangsart (KEYBOX: „Schlüssel zurücklegen“). Vorzeitiges Auschecken hat die
     * Person selbst ausgelöst; dann nur bei KEYBOX, als Erinnerung an den Schlüssel.
     */
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    void on(BookingCompleted event) {
        notify(event.bookingId(), NotificationKind.ENDED, event.checkedOut());
    }

    /**
     * Nur wenn ein Admin storniert hat, nicht bei der eigenen Stornierung. Ohne {@code cancelledBy} gehört der Termin
     * zu einer Stornierung seiner Serie (INT-93); dann gibt es einen Hinweis für die ganze Serie
     * ({@link BookingSeriesCancelled}) statt einen je Termin.
     */
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    void on(BookingCancelled event) {
        if (event.userId() != null && event.cancelledBy() != null && !event.userId().equals(event.cancelledBy())) {
            notify(event.bookingId(), NotificationKind.CANCELLED, false);
        }
    }

    /**
     * Serie storniert (INT-93): vom Freigabe-Job nach zwei verpassten Check-ins ({@code cancelledBy} leer) oder von der
     * Verwaltung. Die eigene Stornierung bekommt keinen Hinweis (wie bei einer Buchung).
     */
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    void on(BookingSeriesCancelled event) {
        if (event.userId() == null || event.userId().equals(event.cancelledBy())) {
            return;
        }
        try {
            notifier.notifySeriesCancelled(event.seriesId(), event.cancelledBy() == null, event.cancelled(),
                    event.firstStart());
        } catch (RuntimeException e) {
            log.error("Benachrichtigung {} zu Serie {} nicht angelegt", NotificationKind.SERIES_CANCELLED,
                    event.seriesId(), e);
        }
    }

    /** Zugangsart geändert (INT-96): nur, solange die Buchung aktiv ist. */
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    void on(BookingAccessChanged event) {
        if (!event.active() || event.userId() == null) {
            return;
        }
        try {
            notifier.notifyAccessChanged(event.bookingId(), event.previous().name());
        } catch (RuntimeException e) {
            log.error("Benachrichtigung {} zu Buchung {} nicht angelegt", NotificationKind.ACCESS_CHANGED,
                    event.bookingId(), e);
        }
    }

    private void notify(Long bookingId, NotificationKind kind, boolean keyboxOnly) {
        try {
            notifier.notify(bookingId, kind, keyboxOnly);
        } catch (RuntimeException e) {
            log.error("Benachrichtigung {} zu Buchung {} nicht angelegt", kind, bookingId, e);
        }
    }
}
