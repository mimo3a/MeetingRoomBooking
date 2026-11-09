package at.mci.meetingroombooking.booking;

import jakarta.persistence.LockModeType;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

/**
 * Serien und ihre Termine (INT-93). Die Abfragen auf {@link Booking}, die nur Serien brauchen, stehen hier statt in
 * {@link BookingRepository}: die Belegung des Raums über den ganzen Zeitraum einer Serie (eine Abfrage statt einer je
 * Termin), die Termine einer Serie und die Kandidaten für das Auto-Storno.
 */
public interface BookingSeriesRepository extends JpaRepository<BookingSeries, Long> {

    /** Serie mit Raum, Stockwerk, Gebäude und Person ({@code GET /booking-series/{id}}). */
    @EntityGraph(attributePaths = {"room.floor.building", "user"})
    Optional<BookingSeries> findWithRoomById(Long id);

    /**
     * Sperrt die Serie bis zum Ende der Transaktion ({@code SELECT … FOR UPDATE}): Stornieren und Auto-Storno
     * derselben Serie laufen nacheinander. Reihenfolge immer Serie → Termine.
     */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select s from BookingSeries s where s.id = :id")
    Optional<BookingSeries> findByIdForUpdate(@Param("id") Long id);

    /** Gebuchte Termine der Serie in jedem Status, nach Beginn (Index {@code uq_booking_series_start}). */
    @Query("select b from Booking b where b.series.id = :seriesId order by b.start")
    List<Booking> findOccurrences(@Param("seriesId") Long seriesId);

    /**
     * Wie {@link #findOccurrences}, nur ID, Beginn, Status und Check-in (lädt keine Buchung in den Persistenzkontext).
     */
    @Query("""
            select new at.mci.meetingroombooking.booking.SeriesOccurrenceRow(b.id, b.start, b.status, b.checkedInAt)
            from Booking b where b.series.id = :seriesId order by b.start
            """)
    List<SeriesOccurrenceRow> findOccurrenceRows(@Param("seriesId") Long seriesId);

    /**
     * Buchungen, die den Raum im Zeitraum halten: CHECKED_IN sowie RESERVED mit laufender Check-in-Frist (wie
     * Raumsuche, Limit und Alternativvorschläge; abgelaufene Reservierungen gibt das Anlegen vorher frei). Eine Abfrage
     * für den ganzen Zeitraum der Serie; welcher Termin sich mit welcher überschneidet, rechnet {@link SeriesRules}.
     */
    @Query("""
            select new at.mci.meetingroombooking.booking.TimeSlot(b.start, b.end) from Booking b
            where b.room.id = :roomId
              and b.start < :rangeEnd and b.end > :rangeStart
              and (b.status = :checkedIn or (b.status = :reserved and b.checkinDeadline > :now))
            """)
    List<TimeSlot> findHoldingSlots(@Param("roomId") Long roomId, @Param("rangeStart") Instant rangeStart,
            @Param("rangeEnd") Instant rangeEnd, @Param("now") Instant now,
            @Param("reserved") BookingStatus reserved, @Param("checkedIn") BookingStatus checkedIn);

    /**
     * Kandidaten für das Auto-Storno (docs/serienbuchungen.md 2.8): aktive Serien mit noch nicht begonnenen
     * Reservierungen, deren letzte zwei entschiedene Termine (nach Beginn) freigegeben sind. Entschieden: RELEASED,
     * CHECKED_IN, COMPLETED und jeder Termin mit Check-in, auch wenn er danach storniert wurde. Nur IDs; der Job sperrt
     * und prüft jede Serie danach einzeln ({@link SeriesRules#twoNoShowsInARow}). Nutzt den Index
     * {@code uq_booking_series_start}.
     */
    @Query(value = """
            SELECT s.id FROM booking_series s
            WHERE s.status = 'ACTIVE'
              AND EXISTS (SELECT 1 FROM booking f
                          WHERE f.series_id = s.id AND f.status = 'RESERVED' AND f.start_ts > :now)
              AND (SELECT count(*) FILTER (WHERE d.status = 'RELEASED')
                   FROM (SELECT b.status FROM booking b
                         WHERE b.series_id = s.id
                           AND (b.status IN ('RELEASED', 'CHECKED_IN', 'COMPLETED') OR b.checked_in_at IS NOT NULL)
                         ORDER BY b.start_ts DESC LIMIT 2) d) = 2
            ORDER BY s.id
            """, nativeQuery = true)
    List<Long> findAutoCancelCandidateIds(@Param("now") Instant now);
}
