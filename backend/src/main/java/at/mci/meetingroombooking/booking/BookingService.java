package at.mci.meetingroombooking.booking;

import at.mci.meetingroombooking.booking.BookingConflictException.Code;
import at.mci.meetingroombooking.config.InvalidFieldException;
import at.mci.meetingroombooking.facility.AccessType;
import at.mci.meetingroombooking.facility.Building;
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
import java.time.temporal.ChronoUnit;
import java.util.List;
import org.hibernate.exception.ConstraintViolationException;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

/**
 * Buchung anlegen, stornieren und vorzeitig auschecken. Fachliche Regeln prüft der Service; Überschneidungen
 * verhindert der Exclusion Constraint {@code ex_booking_no_overlap}, das parallele Limit eine Sperre auf der
 * Nutzerzeile. Gleichzeitige Buchungen desselben Raums warten aufeinander ({@link RoomBookingLock}), damit sie am
 * Constraint sauber mit 409 scheitern statt mit einem Deadlock. Statusänderungen sperren die Buchungszeile.
 * Buchungen in DIGITAL-Räumen bekommen einen Tür-PIN ({@link DoorPins}); Storno und Auschecken machen ihn ungültig.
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
    private final BookingReleaseService releases;
    private final RoomBookingLock roomLock;
    private final DoorPins doorPins;
    private final BookingProperties properties;
    private final ApplicationEventPublisher events;
    private final Clock clock;

    BookingService(BookingRepository bookings, RoomRepository rooms, OpeningHoursRepository openingHours,
            UserRepository users, BookingReleaseService releases, RoomBookingLock roomLock, DoorPins doorPins,
            BookingProperties properties, ApplicationEventPublisher events, Clock clock) {
        this.bookings = bookings;
        this.rooms = rooms;
        this.openingHours = openingHours;
        this.users = users;
        this.releases = releases;
        this.roomLock = roomLock;
        this.doorPins = doorPins;
        this.properties = properties;
        this.events = events;
        this.clock = clock;
    }

    /**
     * Wie {@link #create(Long, CreateBookingRequest, SimulatedLocation)} ohne Header: Der Standort kommt aus dem
     * veralteten Feld {@code networkBuildingId}, fehlt es, gilt „nicht im MCI-Netz“ (Rückfall, INT-29).
     */
    @Transactional
    public BookingResponse create(Long userId, CreateBookingRequest request) {
        return create(userId, request, SimulatedLocation.resolve(null, request.networkBuildingId()));
    }

    /**
     * Legt eine Buchung an. {@code location} ist der (simulierte) Standort des Geräts für die Netzwerk-Regel, im
     * Controller aus dem Header {@value SimulatedLocation#HEADER} gelesen (INT-29).
     */
    @Transactional
    public BookingResponse create(Long userId, CreateBookingRequest request, SimulatedLocation location) {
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
        checkLeadTime(room, location, start, now);
        checkOpeningHours(room, start, end);

        // Limit gilt pro Zeitpunkt: außerhalb des Zeitraums bestehender Buchungen darf weiter gebucht werden
        List<TimeSlot> overlapping = bookings.findActiveSlotsOfUser(userId, start, end, now,
                BookingStatus.RESERVED, BookingStatus.CHECKED_IN);
        if (TimeSlot.maxConcurrent(overlapping, new TimeSlot(start, end)) >= properties.maxParallelPerUser()) {
            throw new BookingConflictException(Code.LIMIT_REACHED, "In diesem Zeitraum sind höchstens "
                    + properties.maxParallelPerUser() + " Buchungen gleichzeitig möglich.");
        }

        // Ab hier bis zum Commit bucht niemand sonst diesen Raum (nach der Personensperre, immer in dieser Reihenfolge)
        roomLock.lock(room.getId());

        // Abgelaufene Reservierungen gelten schon als frei, sperren den Zeitraum über den Constraint aber bis zur
        // Freigabe; nicht auf den Freigabe-Job warten (sonst bis zu einem Intervall lang 409 trotz „frei“)
        releases.releaseExpiredOverlapping(room.getId(), start, end, now);

        Instant deadline = start.plus(Duration.ofMinutes(properties.checkinWindowMinutes()));
        Booking booking = new Booking(room, user, start, end, deadline);
        // Nach der Sperre frisch gelesen: Hat die Verwaltung die Zugangsart gerade geändert, gilt die neue (INT-96)
        if (rooms.findAccessTypeById(room.getId()) == AccessType.DIGITAL) {
            // Ans Türsystem geht der PIN erst nach dem Commit (devices, DoorSystemGateway)
            doorPins.assign(booking);
        }
        try {
            booking = bookings.saveAndFlush(booking);
        } catch (DataIntegrityViolationException ex) {
            if (isOverlap(ex)) {
                throw new BookingConflictException(Code.ROOM_TAKEN, "Der Raum ist in diesem Zeitraum bereits gebucht.");
            }
            throw ex;
        }

        events.publishEvent(new BookingCreated(booking.getId(), room.getId(), userId, start, end, deadline));
        return BookingResponse.of(booking);
    }

    /**
     * Storniert eine aktive Buchung (RESERVED mit laufender Frist oder CHECKED_IN) vor ihrem Ende. Die buchende
     * Person darf ihre eigenen stornieren, ein Admin jede.
     */
    @Transactional
    public void cancel(Long bookingId, Long actorId) {
        Instant now = clock.instant();
        User actor = users.findById(actorId)
                .filter(User::isActive)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Konto nicht gefunden."));
        Booking booking = lockedBooking(bookingId);
        if (!isOwner(booking, actorId) && actor.getRole() != Role.ADMIN) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Nur eigene Buchungen können storniert werden.");
        }
        checkActive(booking, now);

        booking.setStatus(BookingStatus.CANCELLED);
        events.publishEvent(new BookingCancelled(booking.getId(), booking.getRoom().getId(), ownerId(booking),
                booking.getStart(), booking.getEnd(), actorId));
    }

    /**
     * Ein Admin hat das Konto deaktiviert (INT-14): Alle aktiven Buchungen der Person (laufend, eingecheckt oder
     * künftig, {@link Booking#isActiveAt}) werden storniert, als hätte der Admin sie storniert. Ihre Tür-PINs gelten
     * damit nicht mehr, und die Räume sind frei; die Person bekommt wie bei jeder Admin-Stornierung einen Hinweis.
     * Abgelaufene Reservierungen bleiben dem Freigabe-Job (Ghost-Rate). Läuft in der Transaktion des Deaktivierens,
     * nach der Sperre auf der Nutzerzeile (Reihenfolge Person → Buchung wie überall).
     *
     * @return wie viele Buchungen storniert wurden
     */
    @Transactional
    public int cancelAllActiveOf(Long userId, Long actorId) {
        Instant now = clock.instant();
        int cancelled = 0;
        for (Long id : bookings.findUnfinishedIdsOfUser(userId,
                List.of(BookingStatus.RESERVED, BookingStatus.CHECKED_IN), now)) {
            Booking booking = lockedBooking(id);
            if (!booking.isActiveAt(now)) {
                continue;
            }
            booking.setStatus(BookingStatus.CANCELLED);
            events.publishEvent(new BookingCancelled(booking.getId(), booking.getRoom().getId(), userId,
                    booking.getStart(), booking.getEnd(), actorId));
            cancelled++;
        }
        return cancelled;
    }

    /** Beendet eine laufende Buchung der angemeldeten Person vorzeitig; der Raum ist ab sofort frei. */
    @Transactional
    public BookingResponse checkout(Long bookingId, Long userId) {
        Instant now = clock.instant().truncatedTo(ChronoUnit.SECONDS);
        Booking booking = lockedBooking(bookingId);
        if (!isOwner(booking, userId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Nur eigene Buchungen können ausgecheckt werden.");
        }
        if (booking.getStatus() != BookingStatus.CHECKED_IN) {
            throw new BookingConflictException(Code.INVALID_STATUS,
                    "Auschecken ist nur nach dem Check-in möglich (Status " + booking.getStatus() + ").");
        }
        if (!booking.getEnd().isAfter(now)) {
            throw new BookingConflictException(Code.INVALID_STATUS, "Die Buchung ist bereits beendet.");
        }
        if (!now.isAfter(booking.getStart())) {
            throw new BookingConflictException(Code.INVALID_STATUS, "Die Buchung hat noch nicht begonnen.");
        }

        booking.setEnd(now);
        booking.setStatus(BookingStatus.COMPLETED);
        events.publishEvent(new BookingCompleted(booking.getId(), booking.getRoom().getId(), userId,
                booking.getStart(), now, true));
        return BookingResponse.of(booking);
    }

    private Booking lockedBooking(Long bookingId) {
        return bookings.findByIdForUpdate(bookingId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "Buchung " + bookingId + " existiert nicht."));
    }

    private static boolean isOwner(Booking booking, Long userId) {
        return userId.equals(ownerId(booking));
    }

    /** Leer nach der Anonymisierung; liest nur den Fremdschlüssel, ohne den Nutzer zu laden. */
    private static Long ownerId(Booking booking) {
        return booking.getUser() == null ? null : booking.getUser().getId();
    }

    /**
     * Nur aktive Buchungen ({@link Booking#isActiveAt}) sind stornierbar. Abgelaufene Reservierungen werden nicht
     * nachträglich storniert, damit sie als freigegeben in der Ghost-Rate bleiben.
     */
    private static void checkActive(Booking booking, Instant now) {
        if (!booking.getEnd().isAfter(now)) {
            throw new BookingConflictException(Code.INVALID_STATUS, "Die Buchung ist bereits beendet.");
        }
        if (!booking.isActiveAt(now)) {
            throw new BookingConflictException(Code.INVALID_STATUS, booking.getStatus() == BookingStatus.RESERVED
                    ? "Die Check-in-Frist ist abgelaufen, der Raum wurde bereits freigegeben."
                    : "Die Buchung ist nicht mehr aktiv (Status " + booking.getStatus() + ").");
        }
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
     * Netzwerk-Regel (simuliert, {@link LeadTime}): Ist das Gerät im Netz des Gebäudes, in dem der Raum liegt,
     * reicht die Gehzeit als Vorlauf; sonst gilt {@code booking.min-lead-minutes-remote}. Die Meldung nennt den
     * frühesten Beginn als Uhrzeit und den Grund.
     */
    private void checkLeadTime(Room room, SimulatedLocation location, Instant start, Instant now) {
        Building building = room.getFloor().getBuilding();
        LeadTime lead = LeadTime.of(building.getId(), building.getName(), room.getWalkMinutes(), location,
                properties.minLeadMinutesRemote());
        if (!lead.allows(start, now)) {
            throw new InvalidFieldException(START, lead.message(now, start));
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
