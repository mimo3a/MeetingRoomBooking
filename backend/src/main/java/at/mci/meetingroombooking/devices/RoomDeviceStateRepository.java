package at.mci.meetingroombooking.devices;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface RoomDeviceStateRepository extends JpaRepository<RoomDeviceState, RoomDeviceState.Key> {

    List<RoomDeviceState> findByRoomIdOrderByDevice(Long roomId);

    /**
     * Räume, deren Geräte noch etwas zu tun haben: an, Nachlauf läuft, Befehl nicht bestätigt oder eine manuelle
     * Übersteuerung ist noch zurückzusetzen.
     */
    @Query("""
            select distinct s.roomId from RoomDeviceState s
            where s.desired = true or s.offAt is not null or s.confirmed is null or s.confirmed <> s.desired
               or s.desiredBy = at.mci.meetingroombooking.devices.Actor.USER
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
