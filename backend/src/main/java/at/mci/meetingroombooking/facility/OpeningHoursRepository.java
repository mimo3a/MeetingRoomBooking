package at.mci.meetingroombooking.facility;

import java.util.Collection;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface OpeningHoursRepository extends JpaRepository<OpeningHours, Long> {

    /** Öffnungszeiten des Gebäudes und die Überschreibungen der angegebenen Räume in einer Abfrage. */
    @Query("select h from OpeningHours h where h.building.id = :buildingId or h.room.id in :roomIds")
    List<OpeningHours> findForBuildingAndRooms(@Param("buildingId") Long buildingId,
            @Param("roomIds") Collection<Long> roomIds);
}
