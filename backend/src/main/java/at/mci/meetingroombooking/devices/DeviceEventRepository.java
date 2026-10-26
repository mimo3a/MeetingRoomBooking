package at.mci.meetingroombooking.devices;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

public interface DeviceEventRepository extends JpaRepository<DeviceEvent, Long> {

    /** Ereignislog aller Räume; der Raum wird in derselben Abfrage geladen (kein N+1). */
    @EntityGraph(attributePaths = "room")
    Page<DeviceEvent> findAllBy(Pageable pageable);

    @EntityGraph(attributePaths = "room")
    Page<DeviceEvent> findByRoom_Id(Long roomId, Pageable pageable);
}
