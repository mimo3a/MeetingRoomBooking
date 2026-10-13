package at.mci.meetingroombooking.facility;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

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
}
