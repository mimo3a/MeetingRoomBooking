package at.mci.meetingroombooking.facility;

import at.mci.meetingroombooking.config.InvalidFieldException;
import at.mci.meetingroombooking.config.SecretCipher;
import at.mci.meetingroombooking.facility.RoomSearchRepository.Occupancy;
import java.time.Instant;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

/**
 * Räume. Der Boxcode erscheint nur in Admin-Antworten; Students sehen nur Räume mit {@code student_bookable}.
 * Räume werden deaktiviert statt gelöscht, mit aktiven Buchungen gar nicht (409). Tags werden über das
 * Raum-Update zugeordnet ({@code tagIds} ersetzt die bisherige Zuordnung). Ändert sich die Zugangsart, folgt
 * {@link RoomAccessTypeChanged} (Tür-PINs bestehender Buchungen, INT-96).
 */
@Service
public class RoomService {

    private final RoomRepository rooms;
    private final RoomSearchRepository roomSearch;
    private final FloorRepository floors;
    private final OpeningHoursRepository openingHours;
    private final TagRepository tags;
    private final SecretCipher cipher;
    private final ApplicationEventPublisher events;

    public RoomService(RoomRepository rooms, RoomSearchRepository roomSearch, FloorRepository floors,
            OpeningHoursRepository openingHours, TagRepository tags, SecretCipher cipher,
            ApplicationEventPublisher events) {
        this.rooms = rooms;
        this.roomSearch = roomSearch;
        this.floors = floors;
        this.openingHours = openingHours;
        this.tags = tags;
        this.cipher = cipher;
        this.events = events;
    }

    /**
     * Raumsuche: aktive Räume in aktiven Gebäuden, für Students nur die für sie buchbaren, mit berechnetem
     * Status und nächster Buchung. Drei Abfragen unabhängig von der Trefferzahl: Suche, Räume, Öffnungszeiten.
     */
    @Transactional(readOnly = true)
    public RoomPageResponse search(RoomSearchCriteria criteria, boolean studentsOnly) {
        RoomSearchRepository.Page page = roomSearch.search(criteria, studentsOnly, Instant.now());
        Map<Long, Occupancy> occupancy = page.occupancyByRoomId();
        Map<Long, Room> roomById = new HashMap<>();
        if (!occupancy.isEmpty()) {
            rooms.findWithDetailsByIdIn(occupancy.keySet()).forEach(room -> roomById.put(room.getId(), room));
        }
        // Reihenfolge der Suche beibehalten
        List<Room> ordered = occupancy.keySet().stream().map(roomById::get).toList();
        int totalPages = (int) ((page.total() + criteria.size() - 1) / criteria.size());
        return new RoomPageResponse(toResponses(ordered, false, occupancy), criteria.page(), criteria.size(),
                page.total(), totalPages);
    }

    /** Wie {@link #search}; nicht sichtbare Räume ergeben 404, damit ihre Existenz nicht erkennbar ist. */
    @Transactional(readOnly = true)
    public RoomResponse getVisible(Long id, boolean studentsOnly) {
        return getVisible(id, studentsOnly, Instant.now());
    }

    /**
     * Wie {@link #getVisible(Long, boolean)}, Status und nächste Buchung zum Zeitpunkt {@code now}. Für Aufrufer,
     * die mehrere Teile zum selben Zeitpunkt rechnen (Türanzeige): sonst läge zwischen Status und Timeline ein
     * zweites {@code Instant.now()}, und an einer Buchungsgrenze passten beide nicht zusammen.
     */
    @Transactional(readOnly = true)
    public RoomResponse getVisible(Long id, boolean studentsOnly, Instant now) {
        Room room = rooms.findWithDetailsById(id)
                .filter(r -> r.isActive() && r.getFloor().getBuilding().isActive())
                .filter(r -> !studentsOnly || r.isStudentBookable())
                .orElseThrow(() -> notFound(id));
        return toResponses(List.of(room), false, roomSearch.occupancy(List.of(id), now)).get(0);
    }

    @Transactional(readOnly = true)
    public List<RoomResponse> listAll() {
        return toResponses(rooms.findAllWithDetails(), true, Map.of());
    }

    @Transactional(readOnly = true)
    public RoomResponse getForAdmin(Long id) {
        return toResponses(List.of(loadWithDetails(id)), true, Map.of()).get(0);
    }

    @Transactional
    public RoomResponse create(RoomRequest request) {
        List<OpeningHoursDto> hours = validate(request);
        Floor floor = loadFloor(request.floorId());
        String name = request.name().trim();
        if (rooms.existsByFloor_IdAndName(floor.getId(), name)) {
            throw nameTaken(name);
        }
        Room room = new Room(floor, name, request.seats(), request.accessType());
        apply(room, floor, request);
        rooms.save(room);
        replaceOpeningHours(room, hours);
        return toResponses(List.of(room), true, Map.of()).get(0);
    }

    @Transactional
    public RoomResponse update(Long id, RoomRequest request) {
        List<OpeningHoursDto> hours = validate(request);
        Room room = loadWithDetails(id);
        Floor floor = room.getFloor().getId().equals(request.floorId()) ? room.getFloor() : loadFloor(request.floorId());
        String name = request.name().trim();
        if (rooms.existsByFloor_IdAndNameAndIdNot(floor.getId(), name, id)) {
            throw nameTaken(name);
        }
        if (room.getAccessType() != request.accessType()) {
            // Vor jeder Änderung am Raum: Die Listener sperren den Raum für Buchungen (RoomBookingLock), bevor diese
            // Transaktion die Raumzeile sperrt; sonst könnten sie mit einer gleichzeitigen Buchung verklemmen
            events.publishEvent(new RoomAccessTypeChanged(id, room.getAccessType(), request.accessType()));
        }
        room.setName(name);
        apply(room, floor, request);
        replaceOpeningHours(room, hours);
        return toResponses(List.of(room), true, Map.of()).get(0);
    }

    /** Setzt {@code active=false}; mit laufenden oder künftigen Buchungen 409. */
    @Transactional
    public void deactivate(Long id) {
        Room room = rooms.findById(id).orElseThrow(() -> notFound(id));
        if (rooms.hasActiveBookings(id)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Der Raum hat aktive Buchungen und kann nicht gelöscht werden.");
        }
        room.setActive(false);
    }

    /** Regeln über mehrere Felder, die Bean Validation nicht abdeckt. */
    private static List<OpeningHoursDto> validate(RoomRequest request) {
        if (request.keyboxPin() != null && request.accessType() != AccessType.KEYBOX) {
            throw new InvalidFieldException("keyboxPin", "Ein Boxcode ist nur bei Zugangsart KEYBOX erlaubt.");
        }
        return OpeningHoursRules.validate(request.openingHours());
    }

    private void apply(Room room, Floor floor, RoomRequest request) {
        room.setFloor(floor);
        room.setSeats(request.seats());
        room.setDoors(request.doors() == null ? 1 : request.doors());
        room.setDisplayType(request.displayType() == null ? DisplayType.NONE : request.displayType());
        room.setHasVentilation(request.hasVentilation());
        room.setHasShading(request.hasShading());
        room.setOrientation(request.orientation());
        room.setAccessible(request.accessible());
        room.setWalkMinutes(request.walkMinutes() == null ? 0 : request.walkMinutes());
        room.setAccessType(request.accessType());
        room.setStudentBookable(request.studentBookable());
        room.setKeyPickupInfo(blankToNull(request.keyPickupInfo()));
        room.setKeyboxPinEncrypted(request.keyboxPin() == null ? null : cipher.encrypt(request.keyboxPin()));
        room.setActive(request.active() == null || request.active());
        room.getTags().clear();
        room.getTags().addAll(loadTags(request.tagIds()));
    }

    /** Alle angegebenen Tags müssen existieren, sonst 400 für {@code tagIds}. */
    private List<Tag> loadTags(List<Long> tagIds) {
        if (tagIds == null || tagIds.isEmpty()) {
            return List.of();
        }
        Set<Long> wanted = new LinkedHashSet<>(tagIds);
        List<Tag> found = tags.findAllById(wanted);
        if (found.size() != wanted.size()) {
            Set<Long> missing = new LinkedHashSet<>(wanted);
            found.forEach(tag -> missing.remove(tag.getId()));
            throw new InvalidFieldException("tagIds", "Tag existiert nicht: " + missing);
        }
        return found;
    }

    private void replaceOpeningHours(Room room, List<OpeningHoursDto> hours) {
        openingHours.deleteByRoomId(room.getId());
        openingHours.saveAll(hours.stream()
                .map(h -> OpeningHours.forRoom(room, h.weekday(), h.open(), h.close()))
                .toList());
    }

    /**
     * Erwartet Räume mit geladenem Stockwerk, Gebäude und Tags; Öffnungszeiten kommen mit einer Abfrage dazu.
     * Status und nächste Buchung nur für Räume, die in {@code occupancy} stehen (Admin-Antworten: leer).
     */
    private List<RoomResponse> toResponses(List<Room> list, boolean forAdmin, Map<Long, Occupancy> occupancy) {
        if (list.isEmpty()) {
            return List.of();
        }
        Map<Long, List<OpeningHoursDto>> hoursByRoom =
                OpeningHoursRules.byOwner(openingHours.findForRooms(list.stream().map(Room::getId).toList()));
        return list.stream()
                .map(r -> toResponse(r, hoursByRoom.getOrDefault(r.getId(), List.of()), forAdmin,
                        occupancy.get(r.getId())))
                .toList();
    }

    private RoomResponse toResponse(Room room, List<OpeningHoursDto> hours, boolean forAdmin, Occupancy occupancy) {
        Floor floor = room.getFloor();
        Building building = floor.getBuilding();
        List<TagResponse> tags = room.getTags().stream()
                .map(TagResponse::of)
                .sorted(Comparator.comparing(TagResponse::name, String.CASE_INSENSITIVE_ORDER))
                .toList();
        String keyboxPin = forAdmin && room.getKeyboxPinEncrypted() != null
                ? cipher.decrypt(room.getKeyboxPinEncrypted())
                : null;
        return new RoomResponse(room.getId(), room.getName(), building.getId(), building.getName(),
                floor.getId(), floor.getLevel(), floor.getName(), room.getSeats(), room.getDoors(),
                room.getDisplayType(), room.isHasVentilation(), room.isHasShading(), room.getOrientation(),
                room.isAccessible(), room.getWalkMinutes(), room.getAccessType(), room.isStudentBookable(),
                room.getKeyPickupInfo(), keyboxPin, room.isActive(), tags, hours,
                occupancy == null ? null : occupancy.state(), occupancy == null ? null : occupancy.currentBooking(),
                occupancy == null ? null : occupancy.nextBooking());
    }

    private Room loadWithDetails(Long id) {
        return rooms.findWithDetailsById(id).orElseThrow(() -> notFound(id));
    }

    private Floor loadFloor(Long floorId) {
        return floors.findById(floorId)
                .orElseThrow(() -> new InvalidFieldException("floorId", "Stockwerk existiert nicht."));
    }

    private static ResponseStatusException notFound(Long id) {
        return new ResponseStatusException(HttpStatus.NOT_FOUND, "Raum " + id + " existiert nicht.");
    }

    private static ResponseStatusException nameTaken(String name) {
        return new ResponseStatusException(HttpStatus.CONFLICT,
                "Auf diesem Stockwerk gibt es bereits einen Raum „" + name + "“.");
    }

    private static String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }
}
