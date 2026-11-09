package at.mci.meetingroombooking.booking;

import at.mci.meetingroombooking.booking.BookingConflictException.Code;
import at.mci.meetingroombooking.booking.SeriesRules.Check;
import at.mci.meetingroombooking.booking.SeriesRules.RoomFacts;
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
import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.server.ResponseStatusException;

/**
 * Serienbuchungen (INT-93, ADR-020, docs/serienbuchungen.md): Vorschau, Anlegen, Lesen und Stornieren. Jeder gebuchte
 * Termin ist eine normale {@link Booking} mit Serie; Check-in, Erinnerungen, Tür-PIN, Freigabe und Status laufen wie
 * bei jeder Buchung. Das Auto-Storno nach zwei verpassten Check-ins macht der Freigabe-Job ({@link SeriesAutoCancel}).
 *
 * <p>Die Regeln stehen in {@link SeriesRules} (Anfrage, Status je Termin) und darunter in {@link BookingRules} und
 * {@link LeadTime}, dieselben wie bei {@code POST /bookings}. Die Belegung des Raums und die aktiven Buchungen der
 * Person lädt der Dienst für den ganzen Zeitraum der Serie mit je einer Abfrage.
 */
@Service
public class BookingSeriesService {

    private static final Logger log = LoggerFactory.getLogger(BookingSeriesService.class);

    private final BookingSeriesRepository seriesRepository;
    private final BookingRepository bookings;
    private final RoomRepository rooms;
    private final OpeningHoursRepository openingHours;
    private final UserRepository users;
    private final BookingReleaseService releases;
    private final RoomBookingLock roomLock;
    private final DoorPins doorPins;
    private final BookingAlternativesService alternatives;
    private final BookingProperties properties;
    private final SeriesRules rules;
    private final ApplicationEventPublisher events;
    private final TransactionTemplate readOnly;
    private final Clock clock;

    BookingSeriesService(BookingSeriesRepository seriesRepository, BookingRepository bookings, RoomRepository rooms,
            OpeningHoursRepository openingHours, UserRepository users, BookingReleaseService releases,
            RoomBookingLock roomLock, DoorPins doorPins, BookingAlternativesService alternatives,
            BookingProperties properties, ApplicationEventPublisher events,
            PlatformTransactionManager transactionManager, Clock clock) {
        this.seriesRepository = seriesRepository;
        this.bookings = bookings;
        this.rooms = rooms;
        this.openingHours = openingHours;
        this.users = users;
        this.releases = releases;
        this.roomLock = roomLock;
        this.doorPins = doorPins;
        this.alternatives = alternatives;
        this.properties = properties;
        this.rules = new SeriesRules(properties);
        this.events = events;
        this.readOnly = new TransactionTemplate(transactionManager);
        this.readOnly.setReadOnly(true);
        this.clock = clock;
    }

    /** Status je Termin und was die Antwort vom Raum braucht (gelesen, solange die Transaktion läuft). */
    private record Evaluation(long roomId, String roomName, List<Check> checks) {
    }

    /**
     * Vorschau ohne zu buchen (docs/serienbuchungen.md 2.3 bis 2.5): jeder Termin des Plans mit Status und Grund, bei
     * {@code ROOM_TAKEN} und {@code LIMIT_REACHED} mit höchstens einem Vorschlag je Gruppe. Die Termine prüft eine
     * lesende Transaktion; die Vorschläge holt danach jede in ihrer eigenen ({@link
     * BookingAlternativesService#forSeriesOccurrence}), damit eine scheiternde Suche nur die Vorschläge dieses Termins
     * kostet und nicht die Vorschau.
     */
    public BookingSeriesPreview preview(Long userId, BookingSeriesRequest request, SimulatedLocation location) {
        Evaluation evaluation = readOnly.execute(status -> evaluate(userId, request, location));
        List<SeriesOccurrencePreview> occurrences = evaluation.checks().stream()
                .map(check -> SeriesOccurrencePreview.of(check,
                        alternativesFor(userId, evaluation.roomId(), check, location)))
                .toList();
        return new BookingSeriesPreview(evaluation.roomId(), evaluation.roomName(), request.rhythm(),
                request.until(), occurrences);
    }

    private Evaluation evaluate(Long userId, BookingSeriesRequest request, SimulatedLocation location) {
        Instant now = clock.instant();
        rules.checkRequest(request.start(), request.end(), request.rhythm(), request.until(), now);
        User user = mayCreateSeries(users.findById(userId));
        Room room = bookableRoom(request.roomId(), user);

        SeriesPlan plan = SeriesPlan.of(request.start(), request.end(), request.rhythm(), request.until());
        TimeSlot span = span(plan.occurrences());
        List<TimeSlot> busy = holding(room, span, now);
        List<TimeSlot> own = activeSlotsOf(userId, span, now);
        return new Evaluation(room.getId(), room.getName(),
                rules.checkAll(plan, facts(room, plan), location, now, busy, own));
    }

    /**
     * Vorschläge zu einem belegten Termin oder einem am Limit; sonst keine. Beim Limit nur andere Zeiten im Raum (das
     * Limit gilt zur Zeit des Termins in jedem Raum), wie die 409 {@code LIMIT_REACHED} von {@code POST /bookings}.
     */
    private BookingAlternatives alternativesFor(Long userId, long roomId, Check check, SimulatedLocation location) {
        if (check.reason() != OccurrenceReason.ROOM_TAKEN && check.reason() != OccurrenceReason.LIMIT_REACHED) {
            return null;
        }
        try {
            BookingAlternatives found = alternatives.forSeriesOccurrence(userId, roomId, check.slot(), location);
            return check.reason() == OccurrenceReason.LIMIT_REACHED
                    ? new BookingAlternatives(found.sameRoom(), List.of(), List.of())
                    : found;
        } catch (RuntimeException ex) {
            log.warn("Vorschläge für Termin {} einer Serie in Raum {} nicht ermittelt", check.number(), roomId, ex);
            return null;
        }
    }

    /**
     * Legt die Serie an und bucht genau die Termine, die jetzt frei sind (docs/serienbuchungen.md 2.6); die übrigen
     * stehen mit Grund in {@code skipped}. Ist keiner frei: 409 {@code SERIES_NOTHING_FREE}, Rollback, keine Serie.
     *
     * <p>Eine Transaktion für die ganze Serie, Sperren wie bei {@code POST /bookings}: erst die Person, dann der Raum
     * (einmal, Bug INT-95). Danach bucht niemand sonst diesen Raum, und keine andere Buchung derselben Person entsteht;
     * die Prüfung „belegt“ vor dem Einfügen ist deshalb sicher, der Exclusion Constraint bleibt das Netz. Verletzt ein
     * Termin ihn trotzdem, scheitert das Anlegen ganz mit 409 {@code ROOM_TAKEN} (keine Savepoints: nach einer Ausnahme
     * beim {@code flush} ist die Hibernate-Sitzung nicht mehr verlässlich). Eine zweite gleiche Anfrage (Doppelklick)
     * wartet an der Sperre der Person und findet danach alles belegt.
     */
    @Transactional
    public BookingSeriesCreated create(Long userId, BookingSeriesRequest request, SimulatedLocation location) {
        Instant now = clock.instant();
        rules.checkRequest(request.start(), request.end(), request.rhythm(), request.until(), now);

        // Sperre bis zum Commit: gleichzeitige Buchungen und Serien derselben Person warten hier aufeinander
        User user = mayCreateSeries(users.findByIdForUpdate(userId));
        Room room = bookableRoom(request.roomId(), user);
        // Danach der Raum, einmal für alle Termine (immer Person → Raum)
        roomLock.lock(room.getId());
        // Nach der Sperre frisch gelesen (INT-96): In einem DIGITAL-Raum bekommt jeder Termin einen eigenen Tür-PIN
        boolean digital = rooms.findAccessTypeById(room.getId()) == AccessType.DIGITAL;

        SeriesPlan plan = SeriesPlan.of(request.start(), request.end(), request.rhythm(), request.until());
        List<TimeSlot> slots = plan.occurrences();
        RoomFacts facts = facts(room, plan);
        TimeSlot span = span(slots);
        List<TimeSlot> busy = holding(room, span, now);
        List<TimeSlot> own = new ArrayList<>(activeSlotsOf(userId, span, now));

        BookingSeries series = seriesRepository.save(new BookingSeries(room, user, request.rhythm(), request.start(),
                Math.toIntExact(plan.duration().toMinutes()), request.until()));
        List<Booking> booked = new ArrayList<>();
        List<Check> checks = new ArrayList<>();
        for (int i = 0; i < slots.size(); i++) {
            Check check = rules.check(i + 1, slots.get(i), facts, location, now, busy, own);
            checks.add(check);
            if (check.free()) {
                booked.add(book(series, room, user, check.slot(), digital, now));
                // Das parallele Limit zählt die schon angelegten Termine der Serie mit (wie eine Abfrage danach)
                own.add(check.slot());
            }
        }
        if (booked.isEmpty()) {
            // Rollback: Auch die Zeile in booking_series verschwindet
            throw new SeriesNothingFreeException(checks.stream().map(SeriesOccurrencePreview::of).toList());
        }
        List<SeriesOccurrencePreview> skipped = checks.stream().filter(check -> !check.free())
                .map(SeriesOccurrencePreview::of).toList();
        return new BookingSeriesCreated(response(series, booked, now), skipped);
    }

    /** Ein Termin als normale Buchung, wie in {@code BookingService.create} nach den Sperren. */
    private Booking book(BookingSeries series, Room room, User user, TimeSlot slot, boolean digital, Instant now) {
        // Abgelaufene Reservierungen gelten schon als frei, sperren den Zeitraum über den Constraint aber bis zur
        // Freigabe (INT-30); sie zählen als verpasster Check-in, auch für das Auto-Storno ihrer Serie
        releases.releaseExpiredOverlapping(room.getId(), slot.start(), slot.end(), now);

        Instant deadline = slot.start().plus(Duration.ofMinutes(properties.checkinWindowMinutes()));
        Booking booking = new Booking(room, user, slot.start(), slot.end(), deadline);
        booking.setSeries(series);
        if (digital) {
            // Ans Türsystem geht der PIN erst nach dem Commit (devices, DoorSystemGateway)
            doorPins.assign(booking);
        }
        try {
            booking = bookings.saveAndFlush(booking);
        } catch (DataIntegrityViolationException ex) {
            if (BookingService.isOverlap(ex)) {
                throw new BookingConflictException(Code.ROOM_TAKEN, BookingRules.ROOM_TAKEN_MESSAGE);
            }
            throw ex;
        }
        events.publishEvent(new BookingCreated(booking.getId(), room.getId(), user.getId(), slot.start(), slot.end(),
                deadline));
        return booking;
    }

    /** Die Serie mit jedem Termin; nur für die buchende Person und die Verwaltung. */
    @Transactional(readOnly = true)
    public BookingSeriesResponse get(Long seriesId, Long actorId) {
        User actor = activeAccount(users.findById(actorId));
        BookingSeries series = seriesRepository.findWithRoomById(seriesId)
                .orElseThrow(() -> seriesNotFound(seriesId));
        if (!isOwner(series, actorId) && actor.getRole() != Role.ADMIN) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "Nur die buchende Person und die Verwaltung sehen diese Serie.");
        }
        return response(series, seriesRepository.findOccurrences(seriesId), clock.instant());
    }

    /**
     * Storniert jeden Termin der Serie, der jetzt aktiv ist ({@link Booking#isActiveAt}) und nicht vor {@code from}
     * beginnt; ohne {@code from} alle aktiven, auch einen laufenden (docs/serienbuchungen.md 2.7). Die Person darf ihre
     * eigene Serie stornieren (in jeder Rolle), die Verwaltung jede. Ist danach kein Termin mehr aktiv und hat dieser
     * Aufruf mindestens einen storniert, ist die Serie {@code CANCELLED}. Nichts mehr zu tun: leere Liste (idempotent).
     * Einen einzelnen Termin storniert weiter {@code DELETE /bookings/{id}}; die Serie bleibt dann aktiv.
     */
    @Transactional
    public BookingSeriesCancelResponse cancel(Long seriesId, Long actorId, Instant from) {
        Instant now = clock.instant();
        User actor = activeAccount(users.findById(actorId));
        // Erst die Serie, dann die Termine nach Beginn (wie das Auto-Storno, so warten beide aufeinander)
        BookingSeries series = seriesRepository.findByIdForUpdate(seriesId)
                .orElseThrow(() -> seriesNotFound(seriesId));
        if (!isOwner(series, actorId) && actor.getRole() != Role.ADMIN) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Nur eigene Serien können storniert werden.");
        }
        Long ownerId = ownerId(series);

        List<Long> cancelled = new ArrayList<>();
        Instant firstStart = null;
        for (SeriesOccurrenceRow row : seriesRepository.findOccurrenceRows(seriesId)) {
            boolean mayBeActive = row.status() == BookingStatus.RESERVED || row.status() == BookingStatus.CHECKED_IN;
            if (!mayBeActive || from != null && row.start().isBefore(from)) {
                continue;
            }
            // Gesperrt und frisch gelesen: Check-in, Freigabe-Job und Storno ändern denselben Termin nur nacheinander
            Booking booking = bookings.findByIdForUpdate(row.bookingId()).orElse(null);
            if (booking == null || !booking.isActiveAt(now)) {
                continue;
            }
            booking.setStatus(BookingStatus.CANCELLED);
            // cancelledBy = null: Teil der Stornierung der Serie, den einen Hinweis schickt BookingSeriesCancelled
            events.publishEvent(new BookingCancelled(booking.getId(), booking.getRoom().getId(), ownerId,
                    booking.getStart(), booking.getEnd(), null));
            cancelled.add(booking.getId());
            if (firstStart == null) {
                firstStart = booking.getStart();
            }
        }

        List<Booking> occurrences = seriesRepository.findOccurrences(seriesId);
        if (!cancelled.isEmpty()) {
            if (series.getStatus() == SeriesStatus.ACTIVE
                    && occurrences.stream().noneMatch(booking -> booking.isActiveAt(now))) {
                series.end(SeriesStatus.CANCELLED, now.truncatedTo(ChronoUnit.SECONDS));
            }
            events.publishEvent(new BookingSeriesCancelled(seriesId, ownerId, actorId, cancelled.size(),
                    firstStart));
        }
        return new BookingSeriesCancelResponse(cancelled, response(series, occurrences, now));
    }

    // ---------- Hilfen ----------

    /** Konto aktiv (sonst 401) und keine Studentin bzw. kein Student (403, Rolle aus der Datenbank wie beim Buchen). */
    private static User mayCreateSeries(Optional<User> account) {
        User user = activeAccount(account);
        if (user.getRole() == Role.STUDENT) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "Serienbuchungen sind für Studierende nicht möglich.");
        }
        return user;
    }

    private static User activeAccount(Optional<User> account) {
        return account.filter(User::isActive)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Konto nicht gefunden."));
    }

    /** Aktiver Raum in einem aktiven Gebäude, den die Person buchen darf, sonst 404 (wie {@code POST /bookings}). */
    private Room bookableRoom(Long roomId, User user) {
        return rooms.findActiveById(roomId)
                .filter(room -> BookingRules.mayBook(user.getRole(), room.isStudentBookable()))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "Raum " + roomId + " existiert nicht."));
    }

    private static ResponseStatusException seriesNotFound(Long seriesId) {
        return new ResponseStatusException(HttpStatus.NOT_FOUND, "Serie " + seriesId + " existiert nicht.");
    }

    /** Gebäude, Gehzeit und Öffnungszeit am Wochentag der Serie (für alle Termine dieselbe). */
    private RoomFacts facts(Room room, SeriesPlan plan) {
        Building building = room.getFloor().getBuilding();
        OpeningHours hours = RoomOpeningHours.on(openingHours, room, plan.firstDay().getDayOfWeek());
        return new RoomFacts(building.getId(), building.getName(), room.getWalkMinutes(),
                hours == null ? null : hours.getOpenTime(), hours == null ? null : hours.getCloseTime());
    }

    /** Vom Beginn des ersten bis zum Ende des letzten Termins. */
    private static TimeSlot span(List<TimeSlot> slots) {
        return new TimeSlot(slots.get(0).start(), slots.get(slots.size() - 1).end());
    }

    private List<TimeSlot> holding(Room room, TimeSlot span, Instant now) {
        return seriesRepository.findHoldingSlots(room.getId(), span.start(), span.end(), now,
                BookingStatus.RESERVED, BookingStatus.CHECKED_IN);
    }

    private List<TimeSlot> activeSlotsOf(Long userId, TimeSlot span, Instant now) {
        return bookings.findActiveSlotsOfUser(userId, span.start(), span.end(), now, BookingStatus.RESERVED,
                BookingStatus.CHECKED_IN);
    }

    private static boolean isOwner(BookingSeries series, Long userId) {
        return userId.equals(ownerId(series));
    }

    /** Leer nach der Anonymisierung; liest nur den Fremdschlüssel, ohne die Person zu laden. */
    private static Long ownerId(BookingSeries series) {
        return series.getUser() == null ? null : series.getUser().getId();
    }

    /**
     * Die Serie mit jedem Termin des Plans: gebuchte mit Buchung und gespeichertem Status (Ende der Buchung, nach
     * vorzeitigem Auschecken also das neue), übersprungene laut Plan ohne Buchung.
     */
    private static BookingSeriesResponse response(BookingSeries series, List<Booking> booked, Instant now) {
        SeriesPlan plan = SeriesPlan.of(series);
        Map<Instant, Booking> byStart = new HashMap<>();
        booked.forEach(booking -> byStart.put(booking.getStart(), booking));
        List<TimeSlot> slots = plan.occurrences();
        List<SeriesOccurrence> occurrences = new ArrayList<>(slots.size());
        for (int i = 0; i < slots.size(); i++) {
            TimeSlot slot = slots.get(i);
            Booking booking = byStart.get(slot.start());
            occurrences.add(booking == null
                    ? new SeriesOccurrence(i + 1, slot.start(), slot.end(), null, null)
                    : new SeriesOccurrence(i + 1, booking.getStart(), booking.getEnd(), booking.getId(),
                            booking.getStatus()));
        }
        int remaining = (int) booked.stream().filter(booking -> booking.isActiveAt(now)).count();
        Room room = series.getRoom();
        User user = series.getUser();
        return new BookingSeriesResponse(series.getId(), room.getId(), room.getName(),
                room.getFloor().getBuilding().getName(), user == null ? null : user.getId(),
                user == null ? null : user.getName(), series.getRhythm(), plan.firstStart(),
                plan.firstStart().plus(plan.duration()), series.getUntilDate(), series.getStatus(),
                seconds(series.getCreatedAt()), seconds(series.getEndedAt()), remaining, occurrences);
    }

    /** Zeitpunkte ohne Bruchteile, wie die übrigen Zeiten der Antwort (Jackson schreibt sonst Mikrosekunden). */
    private static Instant seconds(Instant instant) {
        return instant == null ? null : instant.truncatedTo(ChronoUnit.SECONDS);
    }
}
