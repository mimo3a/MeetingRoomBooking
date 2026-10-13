package at.mci.meetingroombooking.facility;

import java.util.Collection;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface OpeningHoursRepository extends JpaRepository<OpeningHours, Long> {

    /** Öffnungszeiten des Gebäudes und die Überschreibungen der angegebenen Räume in einer Abfrage. */
    @Query("select h from OpeningHours h where h.building.id = :buildingId or h.room.id in :roomIds")
    List<OpeningHours> findForBuildingAndRooms(@Param("buildingId") Long buildingId,
            @Param("roomIds") Collection<Long> roomIds);

    /** Öffnungszeiten mehrerer Räume in einer Abfrage, ohne die Raum-Proxys zu laden. */
    @Query("""
            select new at.mci.meetingroombooking.facility.OwnedOpeningHours(o.room.id, o.weekday, o.openTime, o.closeTime)
            from OpeningHours o where o.room.id in :roomIds
            """)
    List<OwnedOpeningHours> findForRooms(@Param("roomIds") Collection<Long> roomIds);

    @Query("""
            select new at.mci.meetingroombooking.facility.OwnedOpeningHours(o.building.id, o.weekday, o.openTime, o.closeTime)
            from OpeningHours o where o.building.id in :buildingIds
            """)
    List<OwnedOpeningHours> findForBuildings(@Param("buildingIds") Collection<Long> buildingIds);

    /** Sofort ausgeführt, damit neue Einträge für denselben Wochentag nicht am eindeutigen Index scheitern. */
    @Modifying
    @Query("delete from OpeningHours o where o.room.id = :roomId")
    void deleteByRoomId(@Param("roomId") Long roomId);

    @Modifying
    @Query("delete from OpeningHours o where o.building.id = :buildingId")
    void deleteByBuildingId(@Param("buildingId") Long buildingId);
}
