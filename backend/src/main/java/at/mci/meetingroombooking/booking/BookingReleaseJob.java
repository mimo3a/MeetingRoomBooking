package at.mci.meetingroombooking.booking;

import java.util.concurrent.TimeUnit;
import net.javacrumbs.shedlock.spring.annotation.SchedulerLock;
import org.springframework.context.annotation.Profile;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/**
 * Startet den Freigabe-Job ({@link BookingReleaseService#run}) alle {@code booking.release-job-interval-seconds}.
 * Mit ShedLock nur auf einer Instanz. In Tests ausgeschaltet (Profil {@code test}); dort ruft der Test
 * {@link BookingReleaseService#run()} mit fester Uhr selbst auf.
 */
@Component
@Profile("!test")
class BookingReleaseJob {

    private final BookingReleaseService releases;

    BookingReleaseJob(BookingReleaseService releases) {
        this.releases = releases;
    }

    @Scheduled(fixedDelayString = "${booking.release-job-interval-seconds}",
            initialDelayString = "${booking.release-job-interval-seconds}", timeUnit = TimeUnit.SECONDS)
    @SchedulerLock(name = "bookingRelease", lockAtLeastFor = "PT5S", lockAtMostFor = "PT2M")
    void run() {
        releases.run();
    }
}
