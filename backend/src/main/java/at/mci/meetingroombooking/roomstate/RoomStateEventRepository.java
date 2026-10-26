package at.mci.meetingroombooking.roomstate;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface RoomStateEventRepository extends JpaRepository<RoomStateEvent, Long> {

    /** Letztes Event eines Raums: spätester Zeitpunkt, bei Gleichstand das zuletzt geschriebene. */
    Optional<RoomStateEvent> findFirstByRoomIdOrderByAtDescIdDesc(Long roomId);

    /** Alle Events eines Raums in zeitlicher Reihenfolge (Tests, später Statistik). */
    List<RoomStateEvent> findByRoomIdOrderByAtAscIdAsc(Long roomId);
}
