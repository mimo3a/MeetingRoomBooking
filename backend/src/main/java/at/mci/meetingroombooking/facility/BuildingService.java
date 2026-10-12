package at.mci.meetingroombooking.facility;

import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

/** Gebäude mit Stockwerken und Öffnungszeiten. Gebäude werden deaktiviert statt gelöscht (CLAUDE.md, INT-10). */
@Service
public class BuildingService {

    private final BuildingRepository buildings;
    private final FloorRepository floors;
    private final OpeningHoursRepository openingHours;

    public BuildingService(BuildingRepository buildings, FloorRepository floors, OpeningHoursRepository openingHours) {
        this.buildings = buildings;
        this.floors = floors;
        this.openingHours = openingHours;
    }

    @Transactional(readOnly = true)
    public List<BuildingResponse> listActive() {
        return toResponses(buildings.findByActiveTrueOrderByNameAsc());
    }

    @Transactional(readOnly = true)
    public List<BuildingResponse> listAll() {
        return toResponses(buildings.findAllByOrderByNameAsc());
    }

    @Transactional(readOnly = true)
    public BuildingResponse get(Long id) {
        return toResponses(List.of(load(id))).get(0);
    }

    @Transactional
    public BuildingResponse create(BuildingRequest request) {
        List<OpeningHoursDto> hours = OpeningHoursRules.validate(request.openingHours());
        String name = request.name().trim();
        if (buildings.existsByName(name)) {
            throw nameTaken(name);
        }
        Building building = buildings.save(new Building(name, blankToNull(request.address())));
        building.setActive(request.active() == null || request.active());
        replaceOpeningHours(building, hours);
        return toResponses(List.of(building)).get(0);
    }

    @Transactional
    public BuildingResponse update(Long id, BuildingRequest request) {
        List<OpeningHoursDto> hours = OpeningHoursRules.validate(request.openingHours());
        Building building = load(id);
        String name = request.name().trim();
        if (buildings.existsByNameAndIdNot(name, id)) {
            throw nameTaken(name);
        }
        building.setName(name);
        building.setAddress(blankToNull(request.address()));
        building.setActive(request.active() == null || request.active());
        replaceOpeningHours(building, hours);
        return toResponses(List.of(building)).get(0);
    }

    /** Deaktiviert das Gebäude; mit laufenden oder künftigen Buchungen in seinen Räumen 409. */
    @Transactional
    public void deactivate(Long id) {
        Building building = load(id);
        if (buildings.hasActiveBookings(id)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Das Gebäude hat Räume mit aktiven Buchungen und kann nicht deaktiviert werden.");
        }
        building.setActive(false);
    }

    private void replaceOpeningHours(Building building, List<OpeningHoursDto> hours) {
        openingHours.deleteByBuildingId(building.getId());
        openingHours.saveAll(hours.stream()
                .map(h -> OpeningHours.forBuilding(building, h.weekday(), h.open(), h.close()))
                .toList());
    }

    /** Lädt Stockwerke und Öffnungszeiten aller Gebäude mit je einer Abfrage. */
    private List<BuildingResponse> toResponses(List<Building> list) {
        if (list.isEmpty()) {
            return List.of();
        }
        List<Long> ids = list.stream().map(Building::getId).toList();
        Map<Long, List<FloorResponse>> floorsByBuilding = floors.findByBuilding_IdInOrderByLevelAsc(ids).stream()
                .map(FloorResponse::of)
                .collect(Collectors.groupingBy(FloorResponse::buildingId));
        Map<Long, List<OpeningHoursDto>> hoursByBuilding = OpeningHoursRules.byOwner(openingHours.findForBuildings(ids));
        return list.stream()
                .map(b -> new BuildingResponse(b.getId(), b.getName(), b.getAddress(), b.isActive(),
                        floorsByBuilding.getOrDefault(b.getId(), List.of()),
                        hoursByBuilding.getOrDefault(b.getId(), List.of())))
                .toList();
    }

    private Building load(Long id) {
        return buildings.findById(id).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                "Gebäude " + id + " existiert nicht."));
    }

    private static ResponseStatusException nameTaken(String name) {
        return new ResponseStatusException(HttpStatus.CONFLICT, "Ein Gebäude mit dem Namen „" + name + "“ existiert bereits.");
    }

    private static String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }
}
