package at.mci.meetingroombooking.notification;

import java.util.concurrent.TimeUnit;
import net.javacrumbs.shedlock.spring.annotation.SchedulerLock;
import org.springframework.context.annotation.Profile;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/**
 * Startet den Erinnerungs-Job ({@link ReminderService#run}) im selben Takt wie den Freigabe-Job
 * ({@code booking.release-job-interval-seconds}). Mit ShedLock nur auf einer Instanz; in Tests aus (Profil
 * {@code test}), dort ruft der Test {@link ReminderService#run()} mit eigener Uhr auf.
 */
@Component
@Profile("!test")
class ReminderJob {

    private final ReminderService reminders;

    ReminderJob(ReminderService reminders) {
        this.reminders = reminders;
    }

    @Scheduled(fixedDelayString = "${booking.release-job-interval-seconds}",
            initialDelayString = "${booking.release-job-interval-seconds}", timeUnit = TimeUnit.SECONDS)
    @SchedulerLock(name = "bookingReminders", lockAtLeastFor = "PT5S", lockAtMostFor = "PT2M")
    void run() {
        reminders.run();
    }
}
