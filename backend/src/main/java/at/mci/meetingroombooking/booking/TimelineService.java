package at.mci.meetingroombooking.booking;

import at.mci.meetingroombooking.booking.RoomTimelineResponse.OpeningWindow;
import at.mci.meetingroombooking.booking.RoomTimelineResponse.TimelineBooking;
import at.mci.meetingroombooking.facility.Building;
import at.mci.meetingroombooking.facility.BuildingRepository;
import at.mci.meetingroombooking.facility.OpeningHours;
import at.mci.meetingroombooking.facility.OpeningHoursRepository;
import at.mci.meetingroombooking.facility.Room;
import at.mci.meetingroombooking.facility.RoomRepository;
import java.time.DayOfWeek;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.EnumMap;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Timeline pro Raum und pro Gebäude. Unabhängig von der Zahl der Räume laufen immer gleich viele
 * Abfragen: Räume, Öffnungszeiten, Buchungen.
 */
@Service
public class TimelineService {

    /** Öffnungszeiten sind Ortszeiten des MCI; ein „Tag“ der Timeline ist ein Kalendertag in dieser Zone. */
    static final ZoneId MCI_ZONE = ZoneId.of("Europe/Vienna");

    /** RESERVED kommt dazu, solange die Check-in-Frist läuft (siehe Repository). */
    private static final List<BookingStatus> VISIBLE = List.of(BookingStatus.CHECKED_IN, BookingStatus.COMPLETED);

    private final RoomRepository rooms;
    private final BuildingRepository buildings;
    private final OpeningHoursRepository openingHours;
    private final BookingRepository bookings;

    public TimelineService(RoomRepository rooms, BuildingRepository buildings, OpeningHoursRepository openingHours,
            BookingRepository bookings) {
        this.rooms = rooms;
        this.buildings = buildings;
        this.openingHours = openingHours;
        this.bookings = bookings;
    }

    /** Leer, wenn es den Raum nicht gibt, er deaktiviert ist oder ein Student ihn nicht buchen darf. */
    @Transactional(readOnly = true)
    public Optional<RoomTimelineResponse> roomTimeline(Long roomId, LocalDate date, int days, Long userId,
            boolean student) {
        return roomTimeline(roomId, date, days, userId, student, Instant.now());
    }

    /**
     * Wie {@link #roomTimeline(Long, LocalDate, int, Long, boolean)}; ob eine Reservierung noch zählt (Check-in-Frist
     * läuft), entscheidet {@code now}. Für Aufrufer, die Status und Timeline zum selben Zeitpunkt brauchen.
     */
    @Transactional(readOnly = true)
    public Optional<RoomTimelineResponse> roomTimeline(Long roomId, LocalDate date, int days, Long userId,
            boolean student, Instant now) {
        return rooms.findActiveById(roomId)
                .filter(room -> !student || room.isStudentBookable())
                .map(room -> {
                    Long buildingId = room.getFloor().getBuilding().getId();
                    return timelines(buildingId, List.of(room), date, days, userId, now).get(0);
                });
    }

    /** Leer, wenn es das Gebäude nicht gibt oder es deaktiviert ist. Students sehen nur ihre Räume. */
    @Transactional(readOnly = true)
    public Optional<BuildingTimelineResponse> buildingTimeline(Long buildingId, LocalDate date, Long userId,
            boolean student) {
        return buildings.findById(buildingId)
                .filter(Building::isActive)
                .map(building -> {
                    List<Room> buildingRooms = rooms.findActiveByBuilding(buildingId, student);
                    return new BuildingTimelineResponse(building.getId(), building.getName(),
                            startOf(date), startOf(date.plusDays(1)),
                            timelines(buildingId, buildingRooms, date, 1, userId, Instant.now()));
                });
    }

    private List<RoomTimelineResponse> timelines(Long buildingId, List<Room> roomList, LocalDate date, int days,
            Long userId, Instant now) {
        if (roomList.isEmpty()) {
            return List.of();
        }
        Instant from = startOf(date);
        Instant to = startOf(date.plusDays(days));
        List<Long> roomIds = roomList.stream().map(Room::getId).toList();

        Map<DayOfWeek, OpeningHours> buildingHours = new EnumMap<>(DayOfWeek.class);
        Map<Long, Map<DayOfWeek, OpeningHours>> roomHours = new HashMap<>();
        for (OpeningHours hours : openingHours.findForBuildingAndRooms(buildingId, roomIds)) {
            if (hours.getRoom() == null) {
                buildingHours.put(hours.getWeekday(), hours);
            } else {
                roomHours.computeIfAbsent(hours.getRoom().getId(), id -> new EnumMap<>(DayOfWeek.class))
                        .put(hours.getWeekday(), hours);
            }
        }

        Map<Long, List<TimelineBooking>> bookingsByRoom = bookings
                .findTimelineRows(roomIds, from, to, VISIBLE, BookingStatus.RESERVED, now)
                .stream()
                .collect(Collectors.groupingBy(TimelineBookingRow::roomId,
                        Collectors.mapping(row -> toBooking(row, userId), Collectors.toList())));

        return roomList.stream()
                .map(room -> new RoomTimelineResponse(room.getId(), room.getName(), from, to,
                        openingWindows(date, days, buildingHours, roomHours.getOrDefault(room.getId(), Map.of())),
                        bookingsByRoom.getOrDefault(room.getId(), List.of())))
                .toList();
    }

    private static TimelineBooking toBooking(TimelineBookingRow row, Long userId) {
        boolean mine = row.userId() != null && row.userId().equals(userId);
        return new TimelineBooking(mine ? row.id() : null, row.start(), row.end(), row.status(), mine);
    }

    /** Ein Raum-Eintrag überschreibt das Gebäude für diesen Wochentag; kein Eintrag = geschlossen. */
    private static List<OpeningWindow> openingWindows(LocalDate date, int days,
            Map<DayOfWeek, OpeningHours> buildingHours, Map<DayOfWeek, OpeningHours> roomHours) {
        List<OpeningWindow> result = new ArrayList<>();
        for (int i = 0; i < days; i++) {
            LocalDate day = date.plusDays(i);
            OpeningHours hours = roomHours.getOrDefault(day.getDayOfWeek(), buildingHours.get(day.getDayOfWeek()));
            if (hours != null) {
                result.add(new OpeningWindow(day,
                        day.atTime(hours.getOpenTime()).atZone(MCI_ZONE).toInstant(),
                        day.atTime(hours.getCloseTime()).atZone(MCI_ZONE).toInstant()));
            }
        }
        return result;
    }

    private static Instant startOf(LocalDate date) {
        return date.atStartOfDay(MCI_ZONE).toInstant();
    }
}
