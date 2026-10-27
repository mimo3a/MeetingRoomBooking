package at.mci.meetingroombooking.notification;

import at.mci.meetingroombooking.booking.BookingProperties;
import java.sql.Timestamp;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Erinnerungs-Job (ohne Zeitsteuerung, die macht {@link ReminderJob}):
 * <ul>
 *   <li>{@code booking.reminder-before-start-minutes} vor Beginn: Erinnerung an RESERVED-Buchungen, solange sie noch
 *       nicht begonnen haben</li>
 *   <li>{@code booking.reminder-before-deadline-minutes} vor Ablauf des Check-ins: Erinnerung, solange nicht
 *       eingecheckt ist und die Frist läuft; frühestens ab Beginn (vorher geht kein Check-in)</li>
 *   <li>In-App-Einträge älter als {@link #RETENTION} löschen (minimale Datenhaltung)</li>
 * </ul>
 * Der Job läuft alle {@code booking.release-job-interval-seconds}; eine Erinnerung kommt also bis zu einem Intervall
 * später. Ein verpasster Zeitpunkt (Job aus) wird nur nachgeholt, solange die Erinnerung noch Sinn ergibt. Hinweise
 * bei Freigabe, Ende und Storno kommen aus den Ereignissen ({@link BookingNotificationListener}).
 */
@Service
public class ReminderService {

    private static final Logger log = LoggerFactory.getLogger(ReminderService.class);

    /** So lange bleiben In-App-Einträge erhalten. */
    public static final Duration RETENTION = Duration.ofDays(30);

    /** Ergebnis eines Laufs. */
    public record Result(int startReminders, int deadlineReminders, int deletedNotifications) {
    }

    private final NamedParameterJdbcTemplate jdbc;
    private final BookingNotifier notifier;
    private final NotificationRepository notifications;
    private final BookingProperties properties;
    private final TransactionTemplate transaction;
    private final Clock clock;

    ReminderService(NamedParameterJdbcTemplate jdbc, BookingNotifier notifier, NotificationRepository notifications,
            BookingProperties properties, PlatformTransactionManager transactionManager, Clock clock) {
        this.jdbc = jdbc;
        this.notifier = notifier;
        this.notifications = notifications;
        this.properties = properties;
        this.transaction = new TransactionTemplate(transactionManager);
        this.clock = clock;
    }

    /** Ein Lauf zum Zeitpunkt der {@link Clock}. Idempotent: Marker verhindern doppelte Nachrichten. */
    public Result run() {
        Instant now = clock.instant();
        MapSqlParameterSource params = new MapSqlParameterSource("now", Timestamp.from(now))
                .addValue("startLimit", Timestamp.from(
                        now.plus(Duration.ofMinutes(properties.reminderBeforeStartMinutes()))))
                .addValue("deadlineLimit", Timestamp.from(
                        now.plus(Duration.ofMinutes(properties.reminderBeforeDeadlineMinutes()))));

        List<Long> startDue = jdbc.queryForList("""
                SELECT id FROM booking
                WHERE status = 'RESERVED' AND reminder_start_sent_at IS NULL AND user_id IS NOT NULL
                  AND start_ts > :now AND start_ts <= :startLimit
                ORDER BY start_ts, id
                """, params, Long.class);
        List<Long> deadlineDue = jdbc.queryForList("""
                SELECT id FROM booking
                WHERE status = 'RESERVED' AND reminder_deadline_sent_at IS NULL AND user_id IS NOT NULL
                  AND start_ts <= :now AND checkin_deadline > :now AND checkin_deadline <= :deadlineLimit
                ORDER BY checkin_deadline, id
                """, params, Long.class);

        int start = each(startDue, NotificationKind.REMINDER_START);
        int deadline = each(deadlineDue, NotificationKind.REMINDER_DEADLINE);
        Integer deleted = transaction.execute(status -> notifications.deleteCreatedBefore(now.minus(RETENTION)));
        int deletedCount = deleted == null ? 0 : deleted;
        if (start + deadline + deletedCount > 0) {
            log.info("Erinnerungs-Job: {} vor Beginn, {} vor Ablauf des Check-ins, {} alte Einträge gelöscht", start,
                    deadline, deletedCount);
        }
        return new Result(start, deadline, deletedCount);
    }

    /** Jede Buchung für sich; ein Fehler bei einer hält die anderen nicht auf. */
    private int each(List<Long> bookingIds, NotificationKind kind) {
        int created = 0;
        for (Long id : bookingIds) {
            try {
                if (notifier.notify(id, kind)) {
                    created++;
                }
            } catch (RuntimeException e) {
                log.error("Erinnerungs-Job: {} zu Buchung {} nicht angelegt", kind, id, e);
            }
        }
        return created;
    }
}
