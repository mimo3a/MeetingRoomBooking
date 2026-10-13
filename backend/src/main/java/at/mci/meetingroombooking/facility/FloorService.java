package at.mci.meetingroombooking.facility;

import at.mci.meetingroombooking.config.InvalidFieldException;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

/** Stockwerke. Ein Stockwerk hat kein {@code active}-Flag und wird nur gelöscht, wenn es keine Räume hat. */
@Service
public class FloorService {

    private final FloorRepository floors;
    private final BuildingRepository buildings;
    private final RoomRepository rooms;

    public FloorService(FloorRepository floors, BuildingRepository buildings, RoomRepository rooms) {
        this.floors = floors;
        this.buildings = buildings;
        this.rooms = rooms;
    }

    @Transactional(readOnly = true)
    public List<FloorResponse> list(Long buildingId) {
        List<Floor> result = buildingId == null
                ? floors.findAllSorted()
                : floors.findByBuilding_IdInOrderByLevelAsc(List.of(buildingId));
        return result.stream().map(FloorResponse::of).toList();
    }

    @Transactional(readOnly = true)
    public FloorResponse get(Long id) {
        return FloorResponse.of(load(id));
    }

    @Transactional
    public FloorResponse create(FloorRequest request) {
        Building building = buildings.findById(request.buildingId())
                .orElseThrow(() -> new InvalidFieldException("buildingId", "Gebäude existiert nicht."));
        if (floors.existsByBuilding_IdAndLevel(building.getId(), request.level())) {
            throw levelTaken(request.level());
        }
        return FloorResponse.of(floors.save(new Floor(building, request.level(), blankToNull(request.name()))));
    }

    @Transactional
    public FloorResponse update(Long id, FloorRequest request) {
        Floor floor = load(id);
        if (!floor.getBuilding().getId().equals(request.buildingId())) {
            throw new InvalidFieldException("buildingId", "Das Gebäude eines Stockwerks kann nicht geändert werden.");
        }
        if (floors.existsByBuilding_IdAndLevelAndIdNot(request.buildingId(), request.level(), id)) {
            throw levelTaken(request.level());
        }
        floor.setLevel(request.level());
        floor.setName(blankToNull(request.name()));
        return FloorResponse.of(floor);
    }

    @Transactional
    public void delete(Long id) {
        Floor floor = load(id);
        if (rooms.existsByFloor_Id(id)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Das Stockwerk hat Räume. Räume zuerst verschieben oder deaktivieren.");
        }
        floors.delete(floor);
    }

    private Floor load(Long id) {
        return floors.findById(id).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                "Stockwerk " + id + " existiert nicht."));
    }

    private static ResponseStatusException levelTaken(int level) {
        return new ResponseStatusException(HttpStatus.CONFLICT, "Das Gebäude hat bereits ein Stockwerk auf Ebene " + level + ".");
    }

    private static String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }
}
