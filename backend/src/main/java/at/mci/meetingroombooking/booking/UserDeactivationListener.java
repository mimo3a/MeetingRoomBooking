package at.mci.meetingroombooking.booking;

import at.mci.meetingroombooking.identity.UserDeactivated;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;

/**
 * Konto deaktiviert (INT-14): storniert die aktiven Buchungen der Person in derselben Transaktion
 * ({@link BookingService#cancelAllActiveOf}). Scheitert das, scheitert auch das Deaktivieren; es gibt also nie ein
 * deaktiviertes Konto mit gültigem Tür-PIN.
 */
@Component
class UserDeactivationListener {

    private static final Logger log = LoggerFactory.getLogger(UserDeactivationListener.class);

    private final BookingService bookingService;

    UserDeactivationListener(BookingService bookingService) {
        this.bookingService = bookingService;
    }

    @EventListener
    void on(UserDeactivated event) {
        int cancelled = bookingService.cancelAllActiveOf(event.userId(), event.actorId());
        if (cancelled > 0) {
            // Ohne Konto, Name oder E-Mail (CLAUDE.md: Logs ohne Personenbezug)
            log.info("Konto deaktiviert: {} aktive Buchungen storniert", cancelled);
        }
    }
}
