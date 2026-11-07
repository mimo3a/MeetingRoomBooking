package at.mci.meetingroombooking.booking;

import java.time.Instant;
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

    /**
     * Merkt sich den Abruf, aber nur, solange in der Zeile noch dieser Hash steht: Hat die Person inzwischen einen
     * neuen Link erstellt oder das Abo beendet, ändert sich nichts (0 Zeilen). Ein gezieltes {@code UPDATE} nur
     * dieser Spalte, keine Änderung an der gelesenen Entity: Hibernate schriebe beim Commit alle Spalten zurück, also
     * auch den alten Hash, und ein Abruf, der sich mit „Neuen Link erstellen“ überschneidet, machte den alten Link
     * wieder gültig.
     *
     * @return 1, wenn der Schlüssel beim Schreiben noch galt, sonst 0
     */
    @Modifying
    @Query("update CalendarFeed f set f.lastUsedAt = :at where f.id = :id and f.tokenHash = :tokenHash")
    int markUsed(@Param("id") Long id, @Param("tokenHash") String tokenHash, @Param("at") Instant at);

    @Modifying
    @Query("delete from CalendarFeed f where f.user.id = :userId")
    int deleteByUserId(@Param("userId") Long userId);
}
