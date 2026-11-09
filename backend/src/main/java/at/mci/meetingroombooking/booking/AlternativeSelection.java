package at.mci.meetingroombooking.booking;

import at.mci.meetingroombooking.booking.BookingAlternatives.RoomOption;
import at.mci.meetingroombooking.booking.BookingAlternatives.TimeOption;
import at.mci.meetingroombooking.identity.Role;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.function.Predicate;

/**
 * Auswahl der Alternativvorschläge (INT-25) ohne Datenbank und ohne Spring; die Kandidaten lädt
 * {@link AlternativesRepository} mit nativem SQL, {@link BookingAlternativesService} reicht sie hierher.
 *
 * <p>Jeder Vorschlag besteht dieselben Regeln wie {@code POST /bookings} ({@link BookingRules}, {@link LeadTime}):
 * Raum und Gebäude aktiv, Student-Flag, Raster, Dauer, höchstens 30 Tage voraus, Mindestvorlauf vom Standort aus
 * (Gehzeit des jeweiligen Raums nur im Netz seines Gebäudes), ganz in der Öffnungszeit, frei (keine Buchung, die den
 * Raum hält) und unter dem parallelen Limit der Person. Die Gruppen:
 * <ul>
 *   <li>(a) {@code sameRoom}: Wunschraum, gleiche Dauer, selber Tag (Wiener Zeit), Beginn auf der Viertelstunde. Die
 *   Fenster, die der Wunschzeit am nächsten liegen, davor oder danach (bei gleichem Abstand das frühere), ohne sich
 *   gegenseitig zu überschneiden (sonst stünden 11:00, 11:15 und 11:30 nebeneinander); nach Beginn sortiert. So
 *   rechnete der Buchungsdialog bisher selbst ({@code frontend/src/booking/alternatives.ts}).</li>
 *   <li>(b) {@code otherRooms}: andere Räume im selben Gebäude mit mindestens den Tags des Wunschraums und
 *   höchstens {@value #SIMILAR_SEATS} Plätzen mehr oder weniger ({@code similar}), frei zur Wunschzeit; nach
 *   Gehzeit, dann Name.</li>
 *   <li>(c) {@code largerRooms}: andere Räume im selben Gebäude mit mehr Plätzen als der Wunschraum, die nicht schon
 *   nach (b) ähnlich sind (also nie zugleich in (b)), Tags egal, frei zur Wunschzeit; der kleinste zuerst (nach
 *   Plätzen), dann Gehzeit und Name. Fehlen einem Raum Tags des Wunschraums, nennt der Vorschlag sie
 *   ({@code missingTags}).</li>
 * </ul>
 * Je Gruppe höchstens {@value #MAX_PER_GROUP}. Dieselben Fälle prüfen {@code AlternativeSelectionTest} und die
 * Ersatz-Backends des Frontends ({@code alternatives-cases.json}).
 *
 * <p>Für die Termine einer Serie (INT-93) dieselbe Auswahl mit höchstens {@value #SERIES_MAX_PER_GROUP} je Gruppe und
 * ohne die 30 Tage ({@link #forSeries}): Der Tag des Termins liegt im Fenster der Serie, das bis zu
 * {@code booking.series-max-weeks} Wochen weit reicht.
 */
final class AlternativeSelection {

    /** Höchstens so viele Vorschläge je Gruppe (Linear INT-25). */
    static final int MAX_PER_GROUP = 3;
    /** Je Termin einer Serie höchstens so viele je Gruppe (INT-93): bis zu 16 Termine × 3 statt × 9 Vorschläge. */
    static final int SERIES_MAX_PER_GROUP = 1;
    /** „Sitzplätze ±2“: so viele Plätze darf ein ähnlicher Raum mehr oder weniger haben. */
    static final int SIMILAR_SEATS = 2;

    /**
     * Was die Auswahl braucht.
     *
     * @param roomId   Wunschraum (muss unter {@code rooms} stehen)
     * @param wish     Wunschzeit
     * @param now      jetzt (Vorlauf, 30 Tage, laufende Check-in-Fristen sind schon in {@code busy} berücksichtigt)
     * @param role     Rolle der Person aus der Datenbank (Student-Flag)
     * @param location simulierter Standort (Header {@value SimulatedLocation#HEADER})
     * @param rooms    Räume im Gebäude des Wunschraums, mit Belegung am Tag der Wunschzeit
     * @param ownSlots aktive Buchungen der Person an diesem Tag (paralleles Limit)
     */
    record Request(long roomId, TimeSlot wish, Instant now, Role role, SimulatedLocation location,
            List<CandidateRoom> rooms, List<TimeSlot> ownSlots) {
    }

    private static final Comparator<CandidateRoom> BY_WALK = Comparator.comparingInt(CandidateRoom::walkMinutes)
            .thenComparing(CandidateRoom::name).thenComparingLong(CandidateRoom::id);
    private static final Comparator<CandidateRoom> BY_SEATS = Comparator.comparingInt(CandidateRoom::seats)
            .thenComparing(BY_WALK);

    private final BookingRules rules;
    private final int maxPerGroup;
    /** Gilt {@code max-advance-days} für die Vorschläge? Bei Serien nicht. */
    private final boolean advanceLimit;

    AlternativeSelection(BookingRules rules) {
        this(rules, MAX_PER_GROUP, true);
    }

    private AlternativeSelection(BookingRules rules, int maxPerGroup, boolean advanceLimit) {
        this.rules = rules;
        this.maxPerGroup = maxPerGroup;
        this.advanceLimit = advanceLimit;
    }

    /** Auswahl für einen Termin einer Serie: höchstens {@value #SERIES_MAX_PER_GROUP} je Gruppe, ohne die 30 Tage. */
    static AlternativeSelection forSeries(BookingRules rules) {
        return new AlternativeSelection(rules, SERIES_MAX_PER_GROUP, false);
    }

    /** Die drei Gruppen; ohne Wunschraum unter {@code rooms} keine Vorschläge. */
    BookingAlternatives select(Request request) {
        CandidateRoom wished = request.rooms().stream().filter(room -> room.id() == request.roomId()).findFirst()
                .orElse(null);
        if (wished == null) {
            return BookingAlternatives.NONE;
        }
        return new BookingAlternatives(sameRoom(request, wished),
                rooms(request, wished, room -> similar(room, wished), BY_WALK),
                rooms(request, wished, room -> larger(room, wished), BY_SEATS));
    }

    /** (a) Freie Fenster gleicher Dauer am Tag der Wunschzeit im Wunschraum. */
    private List<TimeOption> sameRoom(Request request, CandidateRoom room) {
        TimeSlot wish = request.wish();
        Duration duration = Duration.between(wish.start(), wish.end());
        LocalDate day = wish.start().atZone(TimelineService.MCI_ZONE).toLocalDate();
        Instant dayEnd = day.plusDays(1).atStartOfDay(TimelineService.MCI_ZONE).toInstant();

        // Mitternacht in Wien liegt auf dem Raster (volle Stunden Abstand zu UTC), auch am Tag der Zeitumstellung
        List<TimeSlot> candidates = new ArrayList<>();
        for (Instant start = day.atStartOfDay(TimelineService.MCI_ZONE).toInstant(); start.isBefore(dayEnd);
                start = start.plus(BookingService.GRID)) {
            TimeSlot slot = new TimeSlot(start, start.plus(duration));
            if (!start.equals(wish.start()) && bookable(request, room, slot)) {
                candidates.add(slot);
            }
        }

        // Am nächsten an der Wunschzeit zuerst; die Sortierung ist stabil, bei gleichem Abstand bleibt das frühere vorn
        candidates.sort(Comparator.comparing(slot -> Duration.between(wish.start(), slot.start()).abs()));
        List<TimeSlot> picked = new ArrayList<>();
        for (TimeSlot slot : candidates) {
            if (picked.size() >= maxPerGroup) {
                break;
            }
            if (picked.stream().noneMatch(other -> overlaps(other, slot))) {
                picked.add(slot);
            }
        }
        return picked.stream().sorted(Comparator.comparing(TimeSlot::start))
                .map(slot -> new TimeOption(slot.start(), slot.end())).toList();
    }

    /** (b) bzw. (c): andere Räume im selben Gebäude, die {@code kind} erfüllen und zur Wunschzeit buchbar sind. */
    private List<RoomOption> rooms(Request request, CandidateRoom wished, Predicate<CandidateRoom> kind,
            Comparator<CandidateRoom> order) {
        TimeSlot wish = request.wish();
        return request.rooms().stream()
                .filter(room -> room.id() != wished.id() && room.buildingId() == wished.buildingId())
                .filter(kind)
                .filter(room -> bookable(request, room, wish))
                .sorted(order)
                .limit(maxPerGroup)
                .map(room -> new RoomOption(room.id(), room.name(), room.buildingName(), room.seats(),
                        room.walkMinutes(), missingTags(room, wished), wish.start(), wish.end()))
                .toList();
    }

    /** Namen der Tags des Wunschraums, die {@code room} fehlen, wie die Tags eines Raums sortiert (ohne Groß/klein). */
    private static List<String> missingTags(CandidateRoom room, CandidateRoom wished) {
        return wished.tags().entrySet().stream().filter(tag -> !room.tagIds().contains(tag.getKey()))
                .map(Map.Entry::getValue).sorted(String.CASE_INSENSITIVE_ORDER).toList();
    }

    /** (b): mindestens die Tags des Wunschraums und höchstens {@value #SIMILAR_SEATS} Plätze Unterschied. */
    private static boolean similar(CandidateRoom room, CandidateRoom wished) {
        return room.tagIds().containsAll(wished.tagIds())
                && Math.abs(room.seats() - wished.seats()) <= SIMILAR_SEATS;
    }

    /**
     * (c): mehr Plätze als der Wunschraum und nicht schon ähnlich nach (b). Ein Raum mit 1 oder 2 Plätzen mehr, aber
     * ohne die Tags, ist so ein größerer Raum; mit den Tags steht er unter (b).
     */
    private static boolean larger(CandidateRoom room, CandidateRoom wished) {
        return room.seats() > wished.seats() && !similar(room, wished);
    }

    /**
     * Ginge {@code POST /bookings} für diesen Raum und Zeitraum jetzt durch? Dieselben Regeln, ohne Datenbank; bei
     * Serien ohne die 30 Tage.
     */
    private boolean bookable(Request request, CandidateRoom room, TimeSlot slot) {
        Instant now = request.now();
        return room.active()
                && BookingRules.mayBook(request.role(), room.studentBookable())
                && (advanceLimit ? rules.timesViolation(slot.start(), slot.end(), now)
                        : rules.shapeViolation(slot.start(), slot.end())) == null
                && rules.leadTime(room.buildingId(), room.buildingName(), room.walkMinutes(), request.location())
                        .allows(slot.start(), now)
                && room.open() != null
                && BookingRules.withinOpeningHours(room.open(), room.close(), slot.start(), slot.end())
                && room.busy().stream().noneMatch(busy -> overlaps(busy, slot))
                && rules.underLimit(request.ownSlots(), slot);
    }

    /** Überschneidung wie {@code ex_booking_no_overlap}: angrenzende Zeiträume überschneiden sich nicht. */
    private static boolean overlaps(TimeSlot a, TimeSlot b) {
        return a.overlaps(b);
    }
}
