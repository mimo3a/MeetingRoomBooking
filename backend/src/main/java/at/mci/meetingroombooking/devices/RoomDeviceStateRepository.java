package at.mci.meetingroombooking.devices;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface RoomDeviceStateRepository extends JpaRepository<RoomDeviceState, RoomDeviceState.Key> {

    List<RoomDeviceState> findByRoomIdOrderByDevice(Long roomId);

    /**
     * Räume, deren Geräte noch etwas zu tun haben: an, Nachlauf läuft, Befehl nicht bestätigt, eine manuelle
     * Übersteuerung ist noch zurückzusetzen, oder die Rückmeldung weicht vom gesendeten Wert ab (dann wird sie
     * bei jedem Abgleich neu gelesen, bis sie übereinstimmt; eine veraltete Rückmeldung bleibt so nicht stehen).
     */
    @Query("""
            select distinct s.roomId from RoomDeviceState s
            where s.desired = true or s.offAt is not null or s.confirmed is null or s.confirmed <> s.desired
               or s.desiredBy = at.mci.meetingroombooking.devices.Actor.USER
               or (s.reported is not null and s.reported <> s.confirmed)
            """)
    List<Long> findRoomIdsNeedingAttention();

    /** Zeilen, deren Befehl noch nicht bestätigt gesendet wurde. */
    @Query("""
            select s from RoomDeviceState s
            where s.roomId = :roomId and (s.confirmed is null or s.confirmed <> s.desired)
            order by s.device
            """)
    List<RoomDeviceState> findPending(@Param("roomId") Long roomId);
}
