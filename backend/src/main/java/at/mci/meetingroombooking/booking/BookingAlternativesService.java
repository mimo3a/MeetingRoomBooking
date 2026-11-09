package at.mci.meetingroombooking.booking;

import at.mci.meetingroombooking.identity.User;
import at.mci.meetingroombooking.identity.UserRepository;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

/**
 * Alternativvorschläge bei Konflikt (INT-25): für die 409 {@code ROOM_TAKEN} und {@code LIMIT_REACHED} von
 * {@code POST /bookings} ({@link #forConflict}) und für die Vorschau im Buchungsdialog
 * ({@code GET /bookings/alternatives}, {@link #find}).
 * Beide liefern dasselbe: Kandidaten aus {@link AlternativesRepository} (native SQL), ausgewählt von
 * {@link AlternativeSelection} mit den Regeln von {@code POST /bookings} ({@link BookingRules}).
 *
 * <p>Liest nur und sperrt nichts: Ein Vorschlag sagt, was jetzt geht; ob die Buchung danach gilt, entscheidet wie
 * immer {@code POST /bookings} mit Sperren und Constraint.
 */
@Service
public class BookingAlternativesService {

    private final AlternativesRepository candidates;
    private final BookingRepository bookings;
    private final UserRepository users;
    private final BookingRules rules;
    private final AlternativeSelection selection;
    private final AlternativeSelection seriesSelection;
    private final Clock clock;

    BookingAlternativesService(AlternativesRepository candidates, BookingRepository bookings, UserRepository users,
            BookingProperties properties, Clock clock) {
        this.candidates = candidates;
        this.bookings = bookings;
        this.users = users;
        this.rules = new BookingRules(properties);
        this.selection = new AlternativeSelection(rules);
        this.seriesSelection = AlternativeSelection.forSeries(rules);
        this.clock = clock;
    }

    /**
     * Vorschläge zur Wunschzeit {@code start} bis {@code end} im Raum {@code roomId}, ohne zu buchen. Die Wunschzeit
     * muss eine Buchung sein können (Ende nach Beginn, Viertelstunde, höchstens {@code max-duration-minutes}, sonst
     * 400 wie beim Buchen); ob sie selbst frei, zu früh oder außerhalb der Öffnungszeit ist, spielt keine Rolle. Der
     * Raum muss für die Person buchbar sein (sonst 404 wie {@code POST /bookings}).
     */
    @Transactional(readOnly = true)
    public BookingAlternatives find(Long userId, long roomId, Instant start, Instant end, SimulatedLocation location) {
        rules.checkShape(start, end);
        return select(userId, roomId, new TimeSlot(start, end), location);
    }

    /**
     * Vorschläge für eine Buchung, die {@code POST /bookings} mit 409 ({@code ROOM_TAKEN}, {@code LIMIT_REACHED})
     * abgelehnt hat. Läuft nach dem Rollback der abgelehnten Buchung in einer eigenen Transaktion (der Controller ruft
     * es auf).
     */
    @Transactional(readOnly = true)
    public BookingAlternatives forConflict(Long userId, CreateBookingRequest request, SimulatedLocation location) {
        return select(userId, request.roomId(), new TimeSlot(request.start(), request.end()), location, selection);
    }

    /**
     * Vorschläge für einen Termin einer Serie, der belegt oder am Limit ist (Vorschau, INT-93): höchstens einer je
     * Gruppe, ohne die 30 Tage ({@link AlternativeSelection#forSeries}), sonst wie {@link #forConflict}. Eine eigene,
     * lesende Transaktion je Termin; scheitert sie, fehlen nur die Vorschläge dieses Termins.
     */
    @Transactional(readOnly = true)
    public BookingAlternatives forSeriesOccurrence(Long userId, long roomId, TimeSlot occurrence,
            SimulatedLocation location) {
        return select(userId, roomId, occurrence, location, seriesSelection);
    }

    private BookingAlternatives select(Long userId, long roomId, TimeSlot wish, SimulatedLocation location) {
        return select(userId, roomId, wish, location, selection);
    }

    private BookingAlternatives select(Long userId, long roomId, TimeSlot wish, SimulatedLocation location,
            AlternativeSelection rule) {
        Instant now = clock.instant();
        // Rolle aus der Datenbank, nicht aus dem Token (wie beim Buchen)
        User user = users.findById(userId)
                .filter(User::isActive)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Konto nicht gefunden."));
        LocalDate day = wish.start().atZone(TimelineService.MCI_ZONE).toLocalDate();
        List<CandidateRoom> rooms = candidates.roomsOfBuilding(roomId, day, now);
        boolean visible = rooms.stream().anyMatch(room -> room.id() == roomId && room.active()
                && BookingRules.mayBook(user.getRole(), room.studentBookable()));
        if (!visible) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Raum " + roomId + " existiert nicht.");
        }
        // Das Limit gilt pro Zeitpunkt; alle Vorschläge liegen an diesem Tag
        List<TimeSlot> own = bookings.findActiveSlotsOfUser(userId,
                day.atStartOfDay(TimelineService.MCI_ZONE).toInstant(),
                day.plusDays(1).atStartOfDay(TimelineService.MCI_ZONE).toInstant(), now,
                BookingStatus.RESERVED, BookingStatus.CHECKED_IN);
        return rule.select(new AlternativeSelection.Request(roomId, wish, now, user.getRole(), location, rooms,
                own));
    }
}
