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
}
