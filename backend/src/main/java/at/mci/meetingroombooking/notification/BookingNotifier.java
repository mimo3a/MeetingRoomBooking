package at.mci.meetingroombooking.notification;

import at.mci.meetingroombooking.notification.NotificationTexts.BookingFacts;
import at.mci.meetingroombooking.notification.NotificationTexts.SeriesFacts;
import at.mci.meetingroombooking.notification.NotificationTexts.Text;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.util.List;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Legt die Nachricht einer Art zu einer Buchung an, höchstens einmal: In einer eigenen Transaktion setzt
 * {@code UPDATE booking … WHERE <marker> IS NULL} den Marker und liefert die Angaben zur Buchung; nur wenn das eine
 * Zeile trifft, entsteht der In-App-Eintrag. Nach dem Commit geht derselbe Inhalt per Push raus
 * ({@link NotificationCreated}). Gleichzeitige Aufrufe (zwei Instanzen, Job und Listener) sperren dieselbe Zeile;
 * der zweite findet den Marker gesetzt und tut nichts.
 *
 * <p>Wird der Push nicht zugestellt, wird nicht wiederholt: Der Marker steht, der Eintrag in der App bleibt.
 */
@Component
class BookingNotifier {

    /** Zustellfrist für Hinweise, die nicht an einer Frist hängen. */
    static final Duration NOTICE_TTL = Duration.ofHours(1);
    private static final Duration MIN_TTL = Duration.ofMinutes(1);

    private final NamedParameterJdbcTemplate jdbc;
    private final NotificationRepository notifications;
    private final ApplicationEventPublisher events;
    private final TransactionTemplate transaction;
    private final Clock clock;

    BookingNotifier(NamedParameterJdbcTemplate jdbc, NotificationRepository notifications,
            ApplicationEventPublisher events, PlatformTransactionManager transactionManager, Clock clock) {
        this.jdbc = jdbc;
        this.notifications = notifications;
        this.events = events;
        this.transaction = new TransactionTemplate(transactionManager);
        // Auch aus Listenern nach dem Commit: dort hängt noch die alte Transaktion am Thread
        this.transaction.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
        this.clock = clock;
    }

    /** Siehe Klasse; {@code true}, wenn die Nachricht jetzt angelegt wurde. */
    boolean notify(long bookingId, NotificationKind kind) {
        return notify(bookingId, kind, false);
    }

    /**
     * @param keyboxOnly nur für Räume mit Zugangsart KEYBOX (Ende durch vorzeitiges Auschecken: dann nur der
     *     Hinweis „Schlüssel zurücklegen“)
     */
    boolean notify(long bookingId, NotificationKind kind, boolean keyboxOnly) {
        return Boolean.TRUE.equals(transaction.execute(status -> create(bookingId, kind, keyboxOnly, null)));
    }

    /**
     * Zugangsart des Raums geändert (INT-96), nur solange die Buchung aktiv ist. Ohne Marker; der Aufrufer sorgt
     * dafür, dass es pro Wechsel einmal passiert.
     *
     * @param previousAccessType Zugangsart vor dem Wechsel (für den Hinweis, dass der alte Tür-PIN nicht mehr gilt)
     */
    boolean notifyAccessChanged(long bookingId, String previousAccessType) {
        return Boolean.TRUE.equals(transaction.execute(
                status -> create(bookingId, NotificationKind.ACCESS_CHANGED, false, previousAccessType)));
    }

    /**
     * Hinweis „Serie storniert“ (INT-93): Auto-Storno nach zwei verpassten Check-ins oder Stornierung durch die
     * Verwaltung. Ohne Marker und ohne Buchung (wie {@link #notifyAccessChanged} ohne Marker): Jede Stornierung einer
     * Serie löst genau ein Ereignis aus. Nichts, wenn die Serie keine Person mehr hat (anonymisiert).
     *
     * @param automatic  {@code true} = Auto-Storno, sonst die Verwaltung
     * @param cancelled  Zahl der stornierten Termine
     * @param firstStart Beginn des ersten stornierten Termins
     */
    boolean notifySeriesCancelled(long seriesId, boolean automatic, int cancelled, Instant firstStart) {
        return Boolean.TRUE.equals(transaction.execute(
                status -> createSeriesNotice(seriesId, automatic, cancelled, firstStart)));
    }

    private boolean createSeriesNotice(long seriesId, boolean automatic, int cancelled, Instant firstStart) {
        Instant now = clock.instant();
        List<SeriesFacts> found = jdbc.query("""
                SELECT s.id, s.user_id, r.name, s.rhythm, s.first_start, s.duration_minutes
                FROM booking_series s JOIN room r ON r.id = s.room_id
                WHERE s.id = :id AND s.user_id IS NOT NULL
                """, new MapSqlParameterSource("id", seriesId), (rs, row) -> new SeriesFacts(rs.getLong("id"),
                rs.getLong("user_id"), rs.getString("name"), rs.getString("rhythm"), instant(rs, "first_start"),
                rs.getInt("duration_minutes")));
        if (found.isEmpty()) {
            return false;
        }
        SeriesFacts series = found.get(0);
        Text text = NotificationTexts.seriesCancelled(series, automatic, cancelled, firstStart);
        Notification notification = notifications.save(new Notification(series.userId(), null,
                NotificationKind.SERIES_CANCELLED, text.title(), text.body(), text.url(), now));
        events.publishEvent(new NotificationCreated(series.userId(), new NotificationService.PushMessage(
                text.title(), text.body(), text.url(), "series-" + series.seriesId(), NOTICE_TTL, false,
                notification.getId())));
        return true;
    }

    private boolean create(long bookingId, NotificationKind kind, boolean keyboxOnly, String previousAccessType) {
        Instant now = clock.instant();
        MapSqlParameterSource params = new MapSqlParameterSource("id", bookingId).addValue("now", Timestamp.from(now));
        String columns = " b.id, b.user_id, b.room_id, r.name, r.access_type, r.key_pickup_info,"
                + " b.start_ts, b.end_ts, b.checkin_deadline";
        String conditions = " b.user_id IS NOT NULL AND " + stillValid(kind)
                + (keyboxOnly ? " AND r.access_type = 'KEYBOX'" : "");
        List<BookingFacts> claimed = kind.markerColumn == null
                // Zeile sperren wie beim Marker, damit ein gleichzeitiger Storno entweder sichtbar ist oder wartet
                ? jdbc.query("SELECT" + columns + " FROM booking b JOIN room r ON r.id = b.room_id"
                        + " WHERE b.id = :id AND" + conditions + " FOR UPDATE OF b", params, BookingNotifier::facts)
                : jdbc.query("UPDATE booking b SET " + kind.markerColumn + " = :now"
                        + " FROM room r"
                        + " WHERE r.id = b.room_id AND b.id = :id AND b." + kind.markerColumn + " IS NULL AND"
                        + conditions + " RETURNING" + columns, params, BookingNotifier::facts);
        if (claimed.isEmpty()) {
            return false;
        }
        BookingFacts booking = claimed.get(0);
        Text text = NotificationTexts.of(kind, booking, previousAccessType);
        Notification notification = notifications.save(new Notification(booking.userId(), booking.bookingId(),
                kind, text.title(), text.body(), text.url(), now));
        events.publishEvent(new NotificationCreated(booking.userId(), new NotificationService.PushMessage(
                text.title(), text.body(), text.url(), "booking-" + booking.bookingId(), ttl(kind, booking, now),
                urgent(kind), notification.getId())));
        return true;
    }

    /**
     * Gilt die Nachricht beim Setzen des Markers noch? Die Zeile ist dann gesperrt, ein gleichzeitiger Check-in oder
     * ein Storno ist also entweder schon sichtbar oder wartet.
     */
    private static String stillValid(NotificationKind kind) {
        return switch (kind) {
            case REMINDER_START -> "b.status = 'RESERVED' AND b.start_ts > :now";
            case REMINDER_DEADLINE -> "b.status = 'RESERVED' AND b.checkin_deadline > :now";
            case RELEASED -> "b.status = 'RELEASED'";
            case ENDED -> "b.status = 'COMPLETED'";
            case CANCELLED -> "b.status = 'CANCELLED'";
            // Wie Booking.isActiveAt: abgelaufene Reservierungen gelten schon als frei
            case ACCESS_CHANGED -> "b.end_ts > :now AND (b.status = 'CHECKED_IN'"
                    + " OR b.status = 'RESERVED' AND b.checkin_deadline > :now)";
            case SERIES_CANCELLED -> throw new IllegalArgumentException(
                    "SERIES_CANCELLED gehört zu einer Serie, siehe notifySeriesCancelled");
        };
    }

    /** Erinnerungen sind nach Ablauf der Check-in-Frist wertlos; der Push-Dienst verwirft sie dann. */
    private static Duration ttl(NotificationKind kind, BookingFacts booking, Instant now) {
        if (kind == NotificationKind.REMINDER_START || kind == NotificationKind.REMINDER_DEADLINE) {
            Duration untilDeadline = Duration.between(now, booking.checkinDeadline());
            return untilDeadline.compareTo(MIN_TTL) < 0 ? MIN_TTL : untilDeadline;
        }
        return NOTICE_TTL;
    }

    private static boolean urgent(NotificationKind kind) {
        return kind == NotificationKind.REMINDER_START || kind == NotificationKind.REMINDER_DEADLINE;
    }

    private static BookingFacts facts(ResultSet rs, int row) throws SQLException {
        return new BookingFacts(rs.getLong("id"), rs.getLong("user_id"), rs.getLong("room_id"), rs.getString("name"),
                rs.getString("access_type"), rs.getString("key_pickup_info"), instant(rs, "start_ts"),
                instant(rs, "end_ts"), instant(rs, "checkin_deadline"));
    }

    private static Instant instant(ResultSet rs, String column) throws SQLException {
        return rs.getObject(column, OffsetDateTime.class).toInstant();
    }
}
