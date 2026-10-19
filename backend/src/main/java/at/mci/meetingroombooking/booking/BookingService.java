package at.mci.meetingroombooking.booking;

import at.mci.meetingroombooking.booking.BookingConflictException.Code;
import at.mci.meetingroombooking.config.InvalidFieldException;
import at.mci.meetingroombooking.facility.OpeningHours;
import at.mci.meetingroombooking.facility.OpeningHoursRepository;
import at.mci.meetingroombooking.facility.Room;
import at.mci.meetingroombooking.facility.RoomRepository;
import at.mci.meetingroombooking.identity.Role;
import at.mci.meetingroombooking.identity.User;
import at.mci.meetingroombooking.identity.UserRepository;
import java.time.Clock;
import java.time.DayOfWeek;
import java.time.Duration;
import java.time.Instant;
import java.time.ZonedDateTime;
import java.util.List;
import java.util.Objects;
import org.hibernate.exception.ConstraintViolationException;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

/**
 * Buchung anlegen. Fachliche Regeln prüft der Service; Überschneidungen verhindert der Exclusion Constraint
 * {@code ex_booking_no_overlap}, das parallele Limit eine Sperre auf der Nutzerzeile.
 */
@Service
public class BookingService {

    static final String OVERLAP_CONSTRAINT = "ex_booking_no_overlap";
    /** Buchungen beginnen zur vollen Viertelstunde. */
    static final Duration GRID = Duration.ofMinutes(15);

    private static final String START = "start";
    private static final String END = "end";

    private final BookingRepository bookings;
    private final RoomRepository rooms;
    private final OpeningHoursRepository openingHours;
    private final UserRepository users;
    private final BookingProperties properties;
    private final ApplicationEventPublisher events;
    private final Clock clock;

    public BookingService(BookingRepository bookings, RoomRepository rooms, OpeningHoursRepository openingHours,
            UserRepository users, BookingProperties properties, ApplicationEventPublisher events, Clock clock) {
        this.bookings = bookings;
        this.rooms = rooms;
        this.openingHours = openingHours;
        this.users = users;
        this.properties = properties;
        this.events = events;
        this.clock = clock;
    }

    @Transactional
    public BookingResponse create(Long userId, CreateBookingRequest request) {
        Instant now = clock.instant();
        Instant start = request.start();
        Instant end = request.end();
        checkTimes(start, end, now);

        // Sperre bis zum Commit: gleichzeitige Buchungen derselben Person warten hier aufeinander
        User user = users.findByIdForUpdate(userId)
                .filter(User::isActive)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Konto nicht gefunden."));
        Room room = rooms.findActiveById(request.roomId())
                .filter(r -> user.getRole() != Role.STUDENT || r.isStudentBookable())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "Raum " + request.roomId() + " existiert nicht."));
        checkLeadTime(room, request.networkBuildingId(), start, now);
        checkOpeningHours(room, start, end);

        // Limit gilt pro Zeitpunkt: außerhalb des Zeitraums bestehender Buchungen darf weiter gebucht werden
        List<TimeSlot> overlapping = bookings.findActiveSlotsOfUser(userId, start, end, now,
                BookingStatus.RESERVED, BookingStatus.CHECKED_IN);
        if (TimeSlot.maxConcurrent(overlapping, new TimeSlot(start, end)) >= properties.maxParallelPerUser()) {
            throw new BookingConflictException(Code.LIMIT_REACHED, "In diesem Zeitraum sind höchstens "
                    + properties.maxParallelPerUser() + " Buchungen gleichzeitig möglich.");
        }

        Instant deadline = start.plus(Duration.ofMinutes(properties.checkinWindowMinutes()));
        Booking booking;
        try {
            booking = bookings.saveAndFlush(new Booking(room, user, start, end, deadline));
        } catch (DataIntegrityViolationException ex) {
            if (isOverlap(ex)) {
                throw new BookingConflictException(Code.ROOM_TAKEN, "Der Raum ist in diesem Zeitraum bereits gebucht.");
            }
            throw ex;
        }

        events.publishEvent(new BookingCreated(booking.getId(), room.getId(), userId, start, end, deadline));
        return BookingResponse.of(booking);
    }

    /** Regeln, die nur die Zeiten betreffen: Reihenfolge, Raster, Dauer, Vorlauf. */
    private void checkTimes(Instant start, Instant end, Instant now) {
        if (!end.isAfter(start)) {
            throw new InvalidFieldException(END, "Ende muss nach dem Beginn liegen.");
        }
        if (start.getEpochSecond() % GRID.toSeconds() != 0 || start.getNano() != 0) {
            throw new InvalidFieldException(START, "Beginn muss auf einer vollen Viertelstunde liegen.");
        }
        if (Duration.between(start, end).compareTo(Duration.ofMinutes(properties.maxDurationMinutes())) > 0) {
            throw new InvalidFieldException(END,
                    "Eine Buchung dauert höchstens " + properties.maxDurationMinutes() + " Minuten.");
        }
        if (start.isAfter(now.plus(Duration.ofDays(properties.maxAdvanceDays())))) {
            throw new InvalidFieldException(START,
                    "Höchstens " + properties.maxAdvanceDays() + " Tage im Voraus buchbar.");
        }
    }

    /**
     * Netzwerk-Regel (simuliert): Ist das Gerät im Netz des Gebäudes, in dem der Raum liegt, reicht die Gehzeit
     * als Vorlauf; sonst gilt {@code booking.min-lead-minutes-remote}.
     */
    private void checkLeadTime(Room room, Long networkBuildingId, Instant start, Instant now) {
        boolean inBuilding = Objects.equals(networkBuildingId, room.getFloor().getBuilding().getId());
        int leadMinutes = inBuilding ? room.getWalkMinutes() : properties.minLeadMinutesRemote();
        if (start.isBefore(now.plus(Duration.ofMinutes(leadMinutes)))) {
            throw new InvalidFieldException(START, inBuilding
                    ? "Beginn frühestens in " + leadMinutes + " Minuten (Gehzeit zum Raum)."
                    : "Außerhalb des Gebäudenetzes frühestens " + leadMinutes + " Minuten im Voraus buchbar.");
        }
    }

    /** Ein Raum-Eintrag überschreibt das Gebäude für diesen Wochentag; kein Eintrag = geschlossen. */
    private void checkOpeningHours(Room room, Instant start, Instant end) {
        ZonedDateTime localStart = start.atZone(TimelineService.MCI_ZONE);
        ZonedDateTime localEnd = end.atZone(TimelineService.MCI_ZONE);
        DayOfWeek day = localStart.getDayOfWeek();

        OpeningHours buildingHours = null;
        OpeningHours roomHours = null;
        for (OpeningHours hours : openingHours.findForBuildingAndRooms(room.getFloor().getBuilding().getId(),
                List.of(room.getId()))) {
            if (hours.getWeekday() == day) {
                if (hours.getRoom() == null) {
                    buildingHours = hours;
                } else {
                    roomHours = hours;
                }
            }
        }
        OpeningHours hours = roomHours != null ? roomHours : buildingHours;
        if (hours == null) {
            throw new InvalidFieldException(START, "Der Raum ist an diesem Tag geschlossen.");
        }
        boolean inside = localEnd.toLocalDate().equals(localStart.toLocalDate())
                && !localStart.toLocalTime().isBefore(hours.getOpenTime())
                && !localEnd.toLocalTime().isAfter(hours.getCloseTime());
        if (!inside) {
            throw new InvalidFieldException(START, "Der Raum ist an diesem Tag von " + hours.getOpenTime()
                    + " bis " + hours.getCloseTime() + " Uhr geöffnet.");
        }
    }

    private static boolean isOverlap(DataIntegrityViolationException ex) {
        for (Throwable cause = ex; cause != null; cause = cause.getCause()) {
            if (cause instanceof ConstraintViolationException violation
                    && OVERLAP_CONSTRAINT.equals(violation.getConstraintName())) {
                return true;
            }
        }
        return ex.getMessage() != null && ex.getMessage().contains(OVERLAP_CONSTRAINT);
    }
}
