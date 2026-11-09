package at.mci.meetingroombooking.booking;

import jakarta.persistence.LockModeType;
import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface BookingRepository extends JpaRepository<Booking, Long>, JpaSpecificationExecutor<Booking> {

    /** Listen laden Raum, Stockwerk, Gebäude, Nutzer und Serie (INT-93) in derselben Abfrage (kein N+1). */
    @Override
    @EntityGraph(attributePaths = {"room.floor.building", "user", "series"})
    List<Booking> findAll(Specification<Booking> spec, Sort sort);

    @Override
    @EntityGraph(attributePaths = {"room.floor.building", "user", "series"})
    Page<Booking> findAll(Specification<Booking> spec, Pageable pageable);

    /** Einzelne Buchung mit Raum, Stockwerk, Gebäude, Nutzer und Serie ({@code GET /bookings/{id}}). */
    @EntityGraph(attributePaths = {"room.floor.building", "user", "series"})
    Optional<Booking> findWithRoomById(Long id);

    /**
     * Kalender-Abo (INT-41): alle Buchungen der Person in jedem Status, die nach {@code endsAfter} enden,
     * chronologisch, mit Raum, Stockwerk und Gebäude. Eine eigene Abfrage statt einer Specification, damit die Tests
     * ohne Datenbank sehen, für wen und ab wann das Abo liest.
     */
    @EntityGraph(attributePaths = {"room.floor.building", "user"})
    @Query("select b from Booking b where b.user.id = :userId and b.end > :endsAfter order by b.start, b.id")
    List<Booking> findForCalendarFeed(@Param("userId") Long userId, @Param("endsAfter") Instant endsAfter);

    /**
     * Sperrt die Buchung bis zum Ende der Transaktion ({@code SELECT … FOR UPDATE}), damit Stornieren,
     * Auschecken und der Freigabe-Job nicht gleichzeitig denselben Status ändern.
     */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select b from Booking b where b.id = :id")
    Optional<Booking> findByIdForUpdate(@Param("id") Long id);

    /**
     * Buchungen eines Raums mit einem der Status, nach Beginn sortiert und gesperrt ({@code FOR UPDATE}). Mit
     * RESERVED und CHECKED_IN auch solche, deren Frist oder Ende schon erreicht ist, die der Freigabe-Job aber noch
     * nicht erfasst hat (Zugangsart geändert, INT-96).
     */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select b from Booking b where b.room.id = :roomId and b.status in :statuses order by b.start")
    List<Booking> findByRoomAndStatusForUpdate(@Param("roomId") Long roomId,
            @Param("statuses") Collection<BookingStatus> statuses);

    /**
     * Freigabe-Job: Buchungen mit {@code status}, deren Zeitpunkt {@code checkin_deadline} (RESERVED) bzw.
     * {@code end_ts} (CHECKED_IN) erreicht ist. Nur IDs; der Job sperrt und prüft jede Buchung danach einzeln.
     */
    @Query("select b.id from Booking b where b.status = :reserved and b.checkinDeadline <= :now"
            + " order by b.checkinDeadline")
    List<Long> findExpiredReservationIds(@Param("reserved") BookingStatus reserved, @Param("now") Instant now);

    /** Siehe {@link #findExpiredReservationIds}: eingecheckte Buchungen, deren Ende erreicht ist. */
    @Query("select b.id from Booking b where b.status = :checkedIn and b.end <= :now order by b.end")
    List<Long> findEndedCheckInIds(@Param("checkedIn") BookingStatus checkedIn, @Param("now") Instant now);

    /**
     * Reservierungen eines Raums mit abgelaufener Frist, die sich mit dem Zeitraum überschneiden und ihn deshalb
     * über {@code ex_booking_no_overlap} noch sperren, bis sie freigegeben sind. Gesperrt ({@code FOR UPDATE}).
     */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("""
            select b from Booking b
            where b.room.id = :roomId and b.status = :reserved and b.checkinDeadline <= :now
              and b.start < :rangeEnd and b.end > :rangeStart
            """)
    List<Booking> findExpiredReservationsForUpdate(@Param("roomId") Long roomId,
            @Param("rangeStart") Instant rangeStart, @Param("rangeEnd") Instant rangeEnd,
            @Param("reserved") BookingStatus reserved, @Param("now") Instant now);

    /**
     * Buchungen, die in der Timeline als belegt erscheinen: alle mit {@code visible}-Status sowie
     * RESERVED, solange die Check-in-Frist nicht abgelaufen ist (danach gilt der Raum als frei,
     * auch wenn der Freigabe-Job noch nicht gelaufen ist). Eine Abfrage für beliebig viele Räume.
     */
    @Query("""
            select new at.mci.meetingroombooking.booking.TimelineBookingRow(
                b.id, b.room.id, b.user.id, b.start, b.end, b.status)
            from Booking b
            where b.room.id in :roomIds
              and b.start < :rangeEnd and b.end > :rangeStart
              and (b.status in :visible or (b.status = :reserved and b.checkinDeadline > :now))
            order by b.start
            """)
    List<TimelineBookingRow> findTimelineRows(@Param("roomIds") Collection<Long> roomIds,
            @Param("rangeStart") Instant rangeStart, @Param("rangeEnd") Instant rangeEnd,
            @Param("visible") Collection<BookingStatus> visible, @Param("reserved") BookingStatus reserved,
            @Param("now") Instant now);

    /**
     * Check-in-Frist der Reservierung, die gerade läuft und deren Frist noch nicht abgelaufen ist (Türanzeige).
     * Höchstens ein Eintrag, weil sich aktive Buchungen eines Raums nicht überschneiden ({@code ex_booking_no_overlap}).
     */
    @Query("""
            select b.checkinDeadline from Booking b
            where b.room.id = :roomId and b.status = :reserved
              and b.start <= :now and b.end > :now and b.checkinDeadline > :now
            order by b.start
            """)
    List<Instant> findRunningCheckinDeadlines(@Param("roomId") Long roomId,
            @Param("reserved") BookingStatus reserved, @Param("now") Instant now);

    /**
     * Aktive Buchungen einer Person, die sich mit dem Zeitraum überschneiden (für das parallele Limit):
     * CHECKED_IN sowie RESERVED, solange die Check-in-Frist läuft (abgelaufene Reservierungen gelten wie in der
     * Statusberechnung als frei). Angrenzende Buchungen überschneiden sich nicht.
     */
    @Query("""
            select new at.mci.meetingroombooking.booking.TimeSlot(b.start, b.end) from Booking b
            where b.user.id = :userId
              and b.start < :rangeEnd and b.end > :rangeStart
              and (b.status = :checkedIn or (b.status = :reserved and b.checkinDeadline > :now))
            """)
    List<TimeSlot> findActiveSlotsOfUser(@Param("userId") Long userId, @Param("rangeStart") Instant rangeStart,
            @Param("rangeEnd") Instant rangeEnd, @Param("now") Instant now,
            @Param("reserved") BookingStatus reserved, @Param("checkedIn") BookingStatus checkedIn);

    /**
     * Buchungen einer Person mit einem der Status, die noch nicht zu Ende sind, nach Beginn sortiert. Nur IDs; wer
     * sie ändert, sperrt und prüft jede danach einzeln (Konto deaktiviert, INT-14).
     */
    @Query("select b.id from Booking b where b.user.id = :userId and b.status in :statuses and b.end > :now"
            + " order by b.start")
    List<Long> findUnfinishedIdsOfUser(@Param("userId") Long userId,
            @Param("statuses") Collection<BookingStatus> statuses, @Param("now") Instant now);
}
