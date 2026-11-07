package at.mci.meetingroombooking.booking;

import java.util.Optional;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface CalendarFeedRepository extends JpaRepository<CalendarFeed, Long> {

    @Query("select f from CalendarFeed f where f.user.id = :userId")
    Optional<CalendarFeed> findByUserId(@Param("userId") Long userId);

    /** Abruf durch eine Kalender-App: das Abo mit der Person (aktiv?) in einer Abfrage. */
    @EntityGraph(attributePaths = "user")
    Optional<CalendarFeed> findByTokenHash(String tokenHash);

    @Modifying
    @Query("delete from CalendarFeed f where f.user.id = :userId")
    int deleteByUserId(@Param("userId") Long userId);
}
