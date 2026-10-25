package at.mci.meetingroombooking.booking;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface BookingRepository extends JpaRepository<Booking, Long> {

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
}
