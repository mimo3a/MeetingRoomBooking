package at.mci.meetingroombooking.facility;

import java.util.Collection;
import java.util.List;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface FloorRepository extends JpaRepository<Floor, Long> {

    @EntityGraph(attributePaths = "building")
    @Query("select f from Floor f order by f.building.name, f.level")
    List<Floor> findAllSorted();

    @EntityGraph(attributePaths = "building")
    List<Floor> findByBuilding_IdInOrderByLevelAsc(Collection<Long> buildingIds);

    boolean existsByBuilding_IdAndLevel(Long buildingId, int level);

    boolean existsByBuilding_IdAndLevelAndIdNot(Long buildingId, int level, Long id);
}
