package at.mci.meetingroombooking.roomstate;

import at.mci.meetingroombooking.facility.Room;
import jakarta.persistence.EntityManager;
import java.sql.Timestamp;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Raumstatus (frei, reserviert, belegt) und Status-Events.
 *
 * <p>Der Status wird immer aus den Buchungen berechnet ({@link RoomStateSql}), nie gespeichert. Die Tabelle
 * {@code room_state_event} hält nur die Wechsel fest, als Quelle für die Statistik. Ein Event entsteht, wenn der
 * berechnete Status sich gegenüber dem letzten Event des Raums geändert hat ({@link #record}); ohne Event gilt ein
 * Raum als frei. Ausgelöst wird das durch Buchungsereignisse ({@link RoomStateListener}) und den Freigabe-Job
 * ({@link #syncAll}), der zeitgetriebene Wechsel ergänzt (Buchungsbeginn).
 */
@Service
public class RoomStateService {

    private static final Logger log = LoggerFactory.getLogger(RoomStateService.class);

    /** Erster Schlüssel der Advisory Locks dieses Services (der zweite ist die Raum-ID). */
    private static final int LOCK_NAMESPACE = 30;

    private final NamedParameterJdbcTemplate jdbc;
    private final RoomStateEventRepository events;
    private final EntityManager entityManager;
    private final TransactionTemplate newTransaction;

    public RoomStateService(NamedParameterJdbcTemplate jdbc, RoomStateEventRepository events,
            EntityManager entityManager, PlatformTransactionManager transactionManager) {
        this.jdbc = jdbc;
        this.events = events;
        this.entityManager = entityManager;
        this.newTransaction = new TransactionTemplate(transactionManager);
        this.newTransaction.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
    }

    /**
     * Status des Raums zum Zeitpunkt {@code now} nach CLAUDE.md „Raumstatus“. Eine Reservierung mit abgelaufener
     * Check-in-Frist gilt als frei, auch wenn der Freigabe-Job sie noch nicht auf RELEASED gesetzt hat.
     *
     * @throws IllegalArgumentException wenn es den Raum nicht gibt
     */
    public RoomState currentState(long roomId, Instant now) {
        List<String> states = jdbc.queryForList(
                "SELECT " + RoomStateSql.STATE + " FROM room r\n" + RoomStateSql.runningBookingJoin("r.id")
                        + "WHERE r.id = :room",
                new MapSqlParameterSource("room", roomId).addValue("now", Timestamp.from(now)), String.class);
        if (states.isEmpty()) {
            throw new IllegalArgumentException("Raum " + roomId + " existiert nicht.");
        }
        return RoomState.valueOf(states.get(0));
    }

    /**
     * Schreibt ein Status-Event, wenn sich der Status des Raums zum Zeitpunkt {@code at} gegenüber dem letzten
     * Event geändert hat; sonst nichts (mehrfacher Aufruf ändert nichts). Liegt {@code at} vor dem letzten Event,
     * gilt dessen Zeitpunkt, damit die Events eines Raums zeitlich geordnet bleiben.
     *
     * <p>Eigene Transaktion: wird nach dem Commit der Buchungsänderung aufgerufen, damit ein Fehler hier keine
     * Buchung zurückrollt. Ein Advisory Lock pro Raum verhindert, dass zwei gleichzeitige Aufrufe denselben
     * Wechsel doppelt schreiben.
     *
     * @return das neue Event, leer wenn sich nichts geändert hat
     */
    public Optional<RoomStateEvent> record(long roomId, Instant at, RoomStateCause cause) {
        return newTransaction.execute(status -> {
            jdbc.query("SELECT pg_advisory_xact_lock(:namespace, CAST(:room AS INTEGER))",
                    new MapSqlParameterSource("namespace", LOCK_NAMESPACE).addValue("room", roomId), rs -> {
                    });
            Optional<RoomStateEvent> last = events.findFirstByRoomIdOrderByAtDescIdDesc(roomId);
            Instant when = last.map(RoomStateEvent::getAt).filter(lastAt -> lastAt.isAfter(at)).orElse(at);
            RoomState before = last.map(RoomStateEvent::getState).orElse(RoomState.FREE);
            RoomState after = currentState(roomId, when);
            if (after == before) {
                return Optional.empty();
            }
            Room room = entityManager.getReference(Room.class, roomId);
            return Optional.of(events.save(new RoomStateEvent(room, after, cause.name(), when)));
        });
    }

    /**
     * Abgleich aller Räume zum Zeitpunkt {@code now}: Weicht der berechnete Status vom letzten Event ab, wird der
     * Wechsel nachgetragen. Das betrifft vor allem den Beginn einer Reservierung, zu dem es kein Buchungsereignis
     * gibt ({@link RoomStateCause#BOOKING_STARTED}, Zeitpunkt = Buchungsbeginn). Alle übrigen Wechsel schreibt
     * normalerweise schon {@link RoomStateListener}; fehlt einer (z. B. nach einem Fehler), holt der Abgleich ihn
     * nach ({@code CHECKED_IN} zum Check-in-Zeitpunkt, sonst {@code SYNC} zum Zeitpunkt des Abgleichs).
     *
     * @return Anzahl geschriebener Events
     */
    public int syncAll(Instant now) {
        record Candidate(long roomId, RoomState state, RoomState last, Instant start, Instant checkedInAt) {
        }
        List<Candidate> candidates = new ArrayList<>();
        jdbc.query("""
                SELECT r.id, %s AS state, cb.start_ts, cb.checked_in_at, last.state AS last_state
                FROM room r
                %s
                LEFT JOIN LATERAL (SELECT e.state FROM room_state_event e WHERE e.room_id = r.id
                                   ORDER BY e.at DESC, e.id DESC LIMIT 1) last ON TRUE
                ORDER BY r.id
                """.formatted(RoomStateSql.STATE, RoomStateSql.runningBookingJoin("r.id")),
                new MapSqlParameterSource("now", Timestamp.from(now)), rs -> {
                    String last = rs.getString("last_state");
                    candidates.add(new Candidate(rs.getLong("id"), RoomState.valueOf(rs.getString("state")),
                            last == null ? RoomState.FREE : RoomState.valueOf(last),
                            toInstant(rs.getObject("start_ts", OffsetDateTime.class)),
                            toInstant(rs.getObject("checked_in_at", OffsetDateTime.class))));
                });

        int written = 0;
        for (Candidate candidate : candidates) {
            if (candidate.state() == candidate.last()) {
                continue;
            }
            try {
                Optional<RoomStateEvent> event = switch (candidate.state()) {
                    case RESERVED -> record(candidate.roomId(), candidate.start(), RoomStateCause.BOOKING_STARTED);
                    case OCCUPIED -> record(candidate.roomId(), candidate.checkedInAt(), RoomStateCause.CHECKED_IN);
                    case FREE -> record(candidate.roomId(), now, RoomStateCause.SYNC);
                };
                written += event.isPresent() ? 1 : 0;
            } catch (RuntimeException e) {
                log.error("Status-Event für Raum {} konnte nicht geschrieben werden", candidate.roomId(), e);
            }
        }
        return written;
    }

    private static Instant toInstant(OffsetDateTime value) {
        return value == null ? null : value.toInstant();
    }
}
