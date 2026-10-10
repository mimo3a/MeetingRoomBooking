package at.mci.meetingroombooking.facility;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface BuildingRepository extends JpaRepository<Building, Long> {

    List<Building> findAllByOrderByNameAsc();

    List<Building> findByActiveTrueOrderByNameAsc();

    boolean existsByName(String name);

    boolean existsByNameAndIdNot(String name, Long id);

    /** Laufende oder künftige aktive Buchungen (RESERVED, CHECKED_IN) in einem Raum des Gebäudes. */
    @Query(value = """
            SELECT EXISTS (
                SELECT 1 FROM booking b
                JOIN room r ON r.id = b.room_id
                JOIN floor f ON f.id = r.floor_id
                WHERE f.building_id = :buildingId
                  AND b.status IN ('RESERVED', 'CHECKED_IN')
                  AND b.end_ts > now())
            """, nativeQuery = true)
    boolean hasActiveBookings(@Param("buildingId") Long buildingId);
}
