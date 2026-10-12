package at.mci.meetingroombooking.facility;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

/**
 * Listen laden Stockwerk, Gebäude und Tags in einer Abfrage ({@code @EntityGraph}), damit kein N+1 entsteht.
 */
public interface RoomRepository extends JpaRepository<Room, Long> {

    /** Aktiver Raum in einem aktiven Gebäude, Stockwerk gleich mitgeladen. */
    @Query("""
            select r from Room r join fetch r.floor f
            where r.id = :id and r.active = true and f.building.active = true
            """)
    Optional<Room> findActiveById(@Param("id") Long id);

    /** Aktive Räume eines Gebäudes, sortiert nach Stockwerk und Name. */
    @Query("""
            select r from Room r join r.floor f
            where f.building.id = :buildingId and r.active = true
              and (:studentOnly = false or r.studentBookable = true)
            order by f.level, r.name
            """)
    List<Room> findActiveByBuilding(@Param("buildingId") Long buildingId, @Param("studentOnly") boolean studentOnly);

    /** Alle Räume inkl. deaktivierter, für den Admin-Bereich. */
    @EntityGraph(attributePaths = {"floor", "floor.building", "tags"})
    @Query("select r from Room r order by r.floor.building.name, r.floor.level, r.name")
    List<Room> findAllWithDetails();

    /**
     * Aktive Räume in aktiven Gebäuden; mit {@code studentsOnly} nur Räume, die Students buchen dürfen.
     * TODO(INT-19): Filter, berechneter Status und Pagination für die Raumsuche.
     */
    @EntityGraph(attributePaths = {"floor", "floor.building", "tags"})
    @Query("""
            select r from Room r
            where r.active = true and r.floor.building.active = true
              and (:studentsOnly = false or r.studentBookable = true)
            order by r.floor.building.name, r.floor.level, r.name
            """)
    List<Room> findVisible(@Param("studentsOnly") boolean studentsOnly);

    @EntityGraph(attributePaths = {"floor", "floor.building", "tags"})
    Optional<Room> findWithDetailsById(Long id);

    boolean existsByFloor_Id(Long floorId);

    boolean existsByFloor_IdAndName(Long floorId, String name);

    boolean existsByFloor_IdAndNameAndIdNot(Long floorId, String name, Long id);

    /** Laufende oder künftige aktive Buchungen (RESERVED, CHECKED_IN) des Raums. */
    @Query(value = """
            SELECT EXISTS (
                SELECT 1 FROM booking
                WHERE room_id = :roomId
                  AND status IN ('RESERVED', 'CHECKED_IN')
                  AND end_ts > now())
            """, nativeQuery = true)
    boolean hasActiveBookings(@Param("roomId") Long roomId);
}
