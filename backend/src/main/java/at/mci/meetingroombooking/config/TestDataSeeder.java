package at.mci.meetingroombooking.config;

import at.mci.meetingroombooking.booking.Booking;
import at.mci.meetingroombooking.booking.BookingProperties;
import at.mci.meetingroombooking.booking.BookingRepository;
import at.mci.meetingroombooking.booking.BookingSeries;
import at.mci.meetingroombooking.booking.BookingSeriesRepository;
import at.mci.meetingroombooking.booking.BookingStatus;
import at.mci.meetingroombooking.booking.CheckinSource;
import at.mci.meetingroombooking.booking.DoorPins;
import at.mci.meetingroombooking.booking.SeriesRhythm;
import at.mci.meetingroombooking.facility.AccessType;
import at.mci.meetingroombooking.facility.Room;
import at.mci.meetingroombooking.facility.RoomRepository;
import at.mci.meetingroombooking.identity.Role;
import at.mci.meetingroombooking.identity.User;
import at.mci.meetingroombooking.identity.UserRepository;
import at.mci.meetingroombooking.roomstate.RoomState;
import at.mci.meetingroombooking.roomstate.RoomStateCause;
import at.mci.meetingroombooking.roomstate.RoomStateEvent;
import at.mci.meetingroombooking.roomstate.RoomStateEventRepository;
import java.sql.Timestamp;
import java.time.Clock;
import java.time.DayOfWeek;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.time.temporal.TemporalAdjusters;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Random;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Profile;
import org.springframework.core.annotation.Order;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * Zusätzliche Testdaten für die Testinstanz (INT-103), nur mit {@code demo.test-data=true}
 * ({@code DEMO_TEST_DATA}) in den Profilen {@code dev} und {@code demo}. Läuft nach {@link DemoDataSeeder} und
 * ergänzt dessen Daten, statt sie zu ersetzen:
 *
 * <ul>
 *   <li>weitere Testpersonen mit dem Demo-Passwort, damit Statistik und Verwaltung nach echtem Betrieb aussehen;</li>
 *   <li>die letzten {@value #HISTORY_DAYS} Tage mit genutzten, nicht genutzten (No-Show), stornierten und vorzeitig
 *       beendeten Buchungen samt Status-Events, aus denen die Statistik Auslastung und Stoßzeiten rechnet;</li>
 *   <li>die nächsten {@value #FUTURE_DAYS} Tage mit Reservierungen, darunter mehrere für jedes Demo-Konto, und gerade
 *       belegte Räume;</li>
 *   <li>drei Serien: wöchentlich, 14-tägig und eine nach zwei verpassten Check-ins automatisch stornierte.</li>
 * </ul>
 *
 * <p>Bestehende Buchungen (auch die vom Team auf der Testinstanz angelegten) bleiben unberührt: Neue Buchungen
 * überschneiden sich in keinem Raum mit einer vorhandenen und halten das Limit paralleler Buchungen pro Person ein,
 * Students buchen nur freigegebene Räume. Ob die Testdaten schon da sind, zeigt die erste zusätzliche Testperson;
 * dann passiert nichts. Die Zufallsfolge ist fest, die Daten hängen nur vom Starttag ab.
 */
@Component
@Profile({"dev", "demo"})
@ConditionalOnProperty(name = "demo.test-data", havingValue = "true")
@Order(2)
public class TestDataSeeder implements ApplicationRunner {

    static final int HISTORY_DAYS = 28;
    static final int FUTURE_DAYS = 14;

    /** Erste zusätzliche Testperson; existiert sie, sind die Testdaten schon angelegt. */
    static final String MARKER_EMAIL = "anna.berger@demo.mci.local";

    /** Demo-Konten der Schnell-Anmeldung; jedes bekommt künftige Buchungen. */
    static final List<String> DEMO_EMAILS = List.of("lena@demo.mci.local", "max@demo.mci.local",
            "sara@demo.mci.local", "tom@demo.mci.local", "admin@demo.mci.local");

    private static final Logger log = LoggerFactory.getLogger(TestDataSeeder.class);
    private static final ZoneId MCI_ZONE = ZoneId.of("Europe/Vienna");

    private record PersonSeed(String name, Role role) {
    }

    private static final List<PersonSeed> PEOPLE = List.of(
            new PersonSeed("Anna Berger", Role.USER),
            new PersonSeed("Daniel Huber", Role.USER),
            new PersonSeed("Eva Mair", Role.USER),
            new PersonSeed("Florian Gruber", Role.USER),
            new PersonSeed("Julia Hofer", Role.USER),
            new PersonSeed("Markus Wagner", Role.USER),
            new PersonSeed("Sophie Pichler", Role.USER),
            new PersonSeed("Lukas Moser", Role.STUDENT),
            new PersonSeed("Hannah Steiner", Role.STUDENT),
            new PersonSeed("Jonas Leitner", Role.STUDENT),
            new PersonSeed("Lea Brunner", Role.STUDENT),
            new PersonSeed("Paul Fuchs", Role.STUDENT));

    /** Beliebtheit der Räume (1 = normal), damit Top/Flop der Statistik etwas zeigen. */
    private static final Map<String, Double> ROOM_WEIGHT = Map.ofEntries(
            Map.entry("I-0.15 Projektraum", 1.6),
            Map.entry("II-0.03 Lernraum", 1.5),
            Map.entry("I-1.04 Meeting", 1.4),
            Map.entry("III-0.05 Gruppenraum", 1.3),
            Map.entry("I-0.12 Besprechung", 1.2),
            Map.entry("II-1.09 Teamraum", 1.1),
            Map.entry("I-2.01 Konferenz", 0.7),
            Map.entry("III-1.11 Workshop", 0.6),
            Map.entry("IV-1.02 Besprechung", 0.4),
            Map.entry("IV-0.04 Lernnische", 0.35));

    /** Beginn-Stunden mit Gewicht: Stoßzeiten vormittags und am frühen Nachmittag. */
    private static final int[] START_HOURS = {8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18};
    private static final double[] START_WEIGHTS = {0.6, 1.6, 1.8, 1.3, 0.5, 1.4, 1.5, 1.0, 0.8, 0.5, 0.3};
    private static final int[] DURATIONS = {30, 60, 60, 60, 90, 90, 120, 120, 180};

    private record Interval(Instant start, Instant end) {
        boolean overlaps(Instant otherStart, Instant otherEnd) {
            return start.isBefore(otherEnd) && otherStart.isBefore(end);
        }
    }

    private record PendingEvent(Room room, RoomState state, RoomStateCause cause, Instant at) {
    }

    private final RoomRepository rooms;
    private final UserRepository users;
    private final BookingRepository bookings;
    private final BookingSeriesRepository series;
    private final RoomStateEventRepository events;
    private final PasswordEncoder passwordEncoder;
    private final BookingProperties bookingProperties;
    private final DoorPins doorPins;
    private final JdbcTemplate jdbc;
    private final Clock clock;

    private final Random random = new Random(20261204L);
    /** Belegte Zeiten je Raum (alle Buchungen außer stornierten). */
    private final Map<Long, List<Interval>> roomBusy = new HashMap<>();
    /** Zeiten je Person (alle Buchungen außer stornierten), für das Limit paralleler Buchungen. */
    private final Map<Long, List<Interval>> userBusy = new HashMap<>();
    private final List<Booking> newBookings = new ArrayList<>();
    private final List<PendingEvent> newEvents = new ArrayList<>();
    private final Map<Booking, BookingSeries> seriesOf = new HashMap<>();
    private Instant now;

    public TestDataSeeder(RoomRepository rooms, UserRepository users, BookingRepository bookings,
            BookingSeriesRepository series, RoomStateEventRepository events, PasswordEncoder passwordEncoder,
            BookingProperties bookingProperties, DoorPins doorPins, JdbcTemplate jdbc, Clock clock) {
        this.rooms = rooms;
        this.users = users;
        this.bookings = bookings;
        this.series = series;
        this.events = events;
        this.passwordEncoder = passwordEncoder;
        this.bookingProperties = bookingProperties;
        this.doorPins = doorPins;
        this.jdbc = jdbc;
        this.clock = clock;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        if (users.existsByEmailIgnoreCase(MARKER_EMAIL)) {
            log.info("Testdaten bereits vorhanden, übersprungen");
            return;
        }
        List<Room> allRooms = rooms.findAll().stream().filter(Room::isActive)
                .sorted(Comparator.comparing(Room::getName)).toList();
        List<User> demo = DEMO_EMAILS.stream().map(users::findByEmailIgnoreCase)
                .flatMap(Optional::stream).toList();
        if (allRooms.isEmpty() || demo.size() != DEMO_EMAILS.size()) {
            log.warn("Testdaten übersprungen: Demo-Räume oder Demo-Konten fehlen");
            return;
        }
        now = clock.instant();
        loadExistingBookings();

        List<User> people = seedPeople();
        List<User> everyone = new ArrayList<>(demo);
        everyone.addAll(people);
        Map<String, Room> roomByName = new HashMap<>();
        allRooms.forEach(room -> roomByName.put(room.getName(), room));
        Map<String, User> userByEmail = new HashMap<>();
        demo.forEach(user -> userByEmail.put(user.getEmail(), user));

        int seriesCount = seedSeries(roomByName, userByEmail);
        seedHistory(allRooms, everyone);
        seedCurrent(roomByName, people);
        seedFutureForDemoAccounts(allRooms, demo);
        seedFuture(allRooms, everyone);

        bookings.saveAll(newBookings);
        bookings.flush();
        seriesOf.forEach((booking, plan) -> jdbc.update("UPDATE booking SET series_id = ? WHERE id = ?",
                plan.getId(), booking.getId()));
        saveEvents();

        log.info("Testdaten angelegt: {} Personen, {} Buchungen, {} Serien, {} Status-Events",
                people.size(), newBookings.size(), seriesCount, newEvents.size());
    }

    private void loadExistingBookings() {
        for (Booking booking : bookings.findAll()) {
            if (booking.getStatus() == BookingStatus.CANCELLED) {
                continue;
            }
            Interval interval = new Interval(booking.getStart(), booking.getEnd());
            roomBusy.computeIfAbsent(booking.getRoom().getId(), id -> new ArrayList<>()).add(interval);
            if (booking.getUser() != null) {
                userBusy.computeIfAbsent(booking.getUser().getId(), id -> new ArrayList<>()).add(interval);
            }
        }
    }

    private List<User> seedPeople() {
        String hash = passwordEncoder.encode(DemoDataSeeder.DEMO_PASSWORD);
        List<User> result = new ArrayList<>();
        for (PersonSeed seed : PEOPLE) {
            String email = seed.name().toLowerCase().replace(' ', '.') + "@demo.mci.local";
            result.add(users.save(new User(seed.name(), email, hash, seed.role())));
        }
        return result;
    }

    // --- Serien ---------------------------------------------------------------------------------------------

    private int seedSeries(Map<String, Room> room, Map<String, User> user) {
        LocalDate today = today();
        int count = 0;
        // Wöchentlich, läuft: 3 Wochen zurück, 12 Termine
        count += series(room.get("I-2.01 Konferenz"), user.get("lena@demo.mci.local"), SeriesRhythm.WEEKLY,
                today.minusWeeks(3).with(TemporalAdjusters.previousOrSame(DayOfWeek.TUESDAY)),
                LocalTime.of(10, 0), 90, 12, -1) ? 1 : 0;
        // 14-tägig, läuft: 2 Wochen zurück, 8 Termine
        count += series(room.get("II-1.07 Seminar"), user.get("max@demo.mci.local"), SeriesRhythm.BIWEEKLY,
                today.minusWeeks(2).with(TemporalAdjusters.previousOrSame(DayOfWeek.THURSDAY)),
                LocalTime.of(14, 0), 120, 8, -1) ? 1 : 0;
        // Wöchentlich, nach dem 2. und 3. Termin ohne Check-in vom Freigabe-Job storniert (Ghost-Schutz)
        count += series(room.get("III-0.02 Besprechung"), user.get("max@demo.mci.local"), SeriesRhythm.WEEKLY,
                today.minusWeeks(4).with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY)),
                LocalTime.of(8, 30), 60, 10, 2) ? 1 : 0;
        return count;
    }

    /**
     * Legt eine Serie und ihre Termine an. Vergangene Termine sind genutzt, künftige reserviert; ein belegter Termin
     * wird übersprungen (keine Zeile, wie beim Anlegen einer Serie). Mit {@code autoCancelAfter} ≥ 0 sind die
     * Termine 1 bis {@code autoCancelAfter} (ab 0 gezählt) No-Shows, danach ist die Serie automatisch storniert und
     * alle späteren Termine sind storniert.
     */
    private boolean series(Room room, User user, SeriesRhythm rhythm, LocalDate firstDay, LocalTime time,
            int minutes, int occurrences, int autoCancelAfter) {
        if (room == null || user == null) {
            return false;
        }
        int stepWeeks = rhythm == SeriesRhythm.WEEKLY ? 1 : 2;
        LocalDate untilDate = firstDay.plusWeeks((long) stepWeeks * (occurrences - 1));
        Instant firstStart = firstDay.atTime(time).atZone(MCI_ZONE).toInstant();
        BookingSeries plan = series.save(new BookingSeries(room, user, rhythm, firstStart, minutes, untilDate));

        Instant cancelledAt = null;
        for (int i = 0; i < occurrences; i++) {
            Instant start = firstDay.plusWeeks((long) stepWeeks * i).atTime(time).atZone(MCI_ZONE).toInstant();
            Instant end = start.plus(Duration.ofMinutes(minutes));
            boolean past = !end.isAfter(now);
            if (!past && start.isBefore(now)) {
                continue; // läuft gerade: auslassen statt einen halben Termin zu erfinden
            }
            if (cancelledAt != null) {
                if (roomFree(room, start, end)) {
                    Booking booking = booking(room, user, start, end);
                    booking.setStatus(BookingStatus.CANCELLED);
                    link(booking, plan);
                }
                continue;
            }
            if (!roomFree(room, start, end) || !userFree(user, start, end)) {
                continue;
            }
            Booking booking = booking(room, user, start, end);
            if (autoCancelAfter >= 0 && i >= 1 && i <= autoCancelAfter) {
                noShow(booking);
                if (i == autoCancelAfter) {
                    cancelledAt = booking.getCheckinDeadline();
                }
            } else if (past) {
                completed(booking, false);
            }
            take(booking);
            link(booking, plan);
        }
        if (cancelledAt != null) {
            series.flush();
            jdbc.update("UPDATE booking_series SET status = 'AUTO_CANCELLED', ended_at = ? WHERE id = ?",
                    Timestamp.from(cancelledAt), plan.getId());
        }
        return true;
    }

    private void link(Booking booking, BookingSeries plan) {
        newBookings.add(booking);
        seriesOf.put(booking, plan);
    }

    // --- Verlauf, Gegenwart, Zukunft -------------------------------------------------------------------------

    private void seedHistory(List<Room> allRooms, List<User> everyone) {
        LocalDate today = today();
        for (LocalDate day = today.minusDays(HISTORY_DAYS); day.isBefore(today); day = day.plusDays(1)) {
            fillDay(day, allRooms, everyone, 1.0);
        }
        // Heute bis jetzt
        fillDay(today, allRooms, everyone, 1.0);
    }

    /** Ein paar Räume ohne Türsystem sind gerade belegt (eingecheckt), wenn jetzt Betrieb ist. */
    private void seedCurrent(Map<String, Room> room, List<User> people) {
        Instant start = now.truncatedTo(ChronoUnit.HOURS);
        if (start.plus(Duration.ofMinutes(5)).isAfter(now)) {
            start = start.minus(Duration.ofMinutes(30));
        }
        Instant end = start.plus(Duration.ofMinutes(120));
        if (!withinOpeningHours(today(), start, end)) {
            return;
        }
        List<String> names = List.of("II-0.03 Lernraum", "III-1.11 Workshop", "IV-1.06 Projektraum");
        for (int i = 0; i < names.size(); i++) {
            Room r = room.get(names.get(i));
            User user = people.get(i * 3 % people.size());
            if (r == null || !mayBook(user, r) || !roomFree(r, start, end) || !userFree(user, start, end)) {
                continue;
            }
            Booking booking = booking(r, user, start, end);
            Instant checkin = start.plus(Duration.ofMinutes(2));
            booking.checkIn(checkin, CheckinSource.APP);
            newEvents.add(new PendingEvent(r, RoomState.RESERVED, RoomStateCause.BOOKING_STARTED, start));
            newEvents.add(new PendingEvent(r, RoomState.OCCUPIED, RoomStateCause.CHECKED_IN, checkin));
            take(booking);
            newBookings.add(booking);
        }
    }

    /** Jedes Demo-Konto bekommt fünf künftige Buchungen an verschiedenen Tagen. */
    private void seedFutureForDemoAccounts(List<Room> allRooms, List<User> demo) {
        LocalDate today = today();
        for (User user : demo) {
            List<Room> allowed = allRooms.stream().filter(room -> mayBook(user, room)).toList();
            int placed = 0;
            for (int attempt = 0; attempt < 60 && placed < 5; attempt++) {
                LocalDate day = today.plusDays(1 + random.nextInt(FUTURE_DAYS));
                if (day.getDayOfWeek() == DayOfWeek.SUNDAY) {
                    continue;
                }
                Room room = allowed.get(random.nextInt(allowed.size()));
                if (tryReserve(room, user, day)) {
                    placed++;
                }
            }
        }
    }

    private void seedFuture(List<Room> allRooms, List<User> everyone) {
        LocalDate today = today();
        for (LocalDate day = today; !day.isAfter(today.plusDays(FUTURE_DAYS)); day = day.plusDays(1)) {
            // Je weiter weg, desto weniger ist schon gebucht
            double density = 0.55 - 0.025 * (day.toEpochDay() - today.toEpochDay());
            fillDay(day, allRooms, everyone, density);
        }
    }

    /**
     * Füllt einen Tag: Pro Raum einige Versuche nach Beliebtheit, Wochentag und Stoßzeit. Was vorbei ist, bekommt
     * ein Ergebnis (genutzt, No-Show, storniert), was kommt, ist reserviert. Laufende Zeitfenster bleiben frei.
     */
    private void fillDay(LocalDate day, List<Room> allRooms, List<User> everyone, double density) {
        double dayFactor = switch (day.getDayOfWeek()) {
            case SUNDAY -> 0;
            case SATURDAY -> 0.25;
            case FRIDAY -> 0.7;
            default -> 1.0;
        };
        for (Room room : allRooms) {
            double expected = 4.0 * ROOM_WEIGHT.getOrDefault(room.getName(), 1.0) * dayFactor * density;
            int attempts = (int) Math.floor(expected) + (random.nextDouble() < expected % 1 ? 1 : 0);
            for (int i = 0; i < attempts; i++) {
                int hour = START_HOURS[weightedIndex(START_WEIGHTS)];
                int minute = random.nextDouble() < 0.3 ? 30 : 0;
                int minutes = DURATIONS[random.nextInt(DURATIONS.length)];
                Instant start = day.atTime(hour, minute).atZone(MCI_ZONE).toInstant();
                Instant end = start.plus(Duration.ofMinutes(minutes));
                if (!withinOpeningHours(day, start, end) || !roomFree(room, start, end)) {
                    continue;
                }
                boolean past = !end.isAfter(now);
                boolean future = start.isAfter(now.plus(Duration.ofMinutes(30)));
                if (!past && !future) {
                    continue;
                }
                User user = pickUser(everyone, room, start, end);
                if (user == null) {
                    continue;
                }
                Booking booking = booking(room, user, start, end);
                if (past) {
                    double outcome = random.nextDouble();
                    if (outcome < 0.10) {
                        booking.setStatus(BookingStatus.CANCELLED);
                        newBookings.add(booking);
                        continue; // storniert blockiert nichts und hinterlässt keine Status-Events
                    } else if (outcome < 0.25) {
                        noShow(booking);
                    } else {
                        completed(booking, random.nextDouble() < 0.2);
                    }
                }
                take(booking);
                newBookings.add(booking);
            }
        }
    }

    private boolean tryReserve(Room room, User user, LocalDate day) {
        for (int attempt = 0; attempt < 6; attempt++) {
            int hour = START_HOURS[weightedIndex(START_WEIGHTS)];
            int minutes = DURATIONS[random.nextInt(4)]; // 30 bis 60 Minuten
            Instant start = day.atTime(hour, 0).atZone(MCI_ZONE).toInstant();
            Instant end = start.plus(Duration.ofMinutes(minutes));
            if (withinOpeningHours(day, start, end) && roomFree(room, start, end) && userFree(user, start, end)) {
                Booking booking = booking(room, user, start, end);
                take(booking);
                newBookings.add(booking);
                return true;
            }
        }
        return false;
    }

    private User pickUser(List<User> everyone, Room room, Instant start, Instant end) {
        for (int attempt = 0; attempt < 4; attempt++) {
            User user = everyone.get(random.nextInt(everyone.size()));
            if (user.getRole() == Role.ADMIN && random.nextDouble() < 0.7) {
                continue; // die Verwaltung bucht selten
            }
            if (mayBook(user, room) && userFree(user, start, end)) {
                return user;
            }
        }
        return null;
    }

    // --- Bausteine -----------------------------------------------------------------------------------------

    private Booking booking(Room room, User user, Instant start, Instant end) {
        Instant deadline = start.plus(Duration.ofMinutes(bookingProperties.checkinWindowMinutes()));
        Booking booking = new Booking(room, user, start, end, deadline);
        if (room.getAccessType() == AccessType.DIGITAL) {
            doorPins.assign(booking); // ein beendeter Status macht ihn ungültig
        }
        return booking;
    }

    private void completed(Booking booking, boolean checkedOutEarly) {
        Room room = booking.getRoom();
        Instant start = booking.getStart();
        int window = Math.max(1, bookingProperties.checkinWindowMinutes());
        Instant checkin = start.plus(Duration.ofSeconds(30 + random.nextInt(window * 60 - 30)));
        CheckinSource source = room.getAccessType() == AccessType.DIGITAL && random.nextDouble() < 0.65
                ? CheckinSource.DOOR_SYSTEM : CheckinSource.APP;
        booking.checkIn(checkin, source);
        RoomStateCause endCause = RoomStateCause.BOOKING_ENDED;
        long minutes = Duration.between(start, booking.getEnd()).toMinutes();
        if (checkedOutEarly && minutes >= 45) {
            booking.setEnd(start.plus(Duration.ofMinutes(20 + random.nextInt((int) minutes - 30))));
            endCause = RoomStateCause.CHECKED_OUT;
        }
        booking.setStatus(BookingStatus.COMPLETED);
        newEvents.add(new PendingEvent(room, RoomState.RESERVED, RoomStateCause.BOOKING_STARTED, start));
        newEvents.add(new PendingEvent(room, RoomState.OCCUPIED, RoomStateCause.CHECKED_IN, checkin));
        newEvents.add(new PendingEvent(room, RoomState.FREE, endCause, booking.getEnd()));
    }

    private void noShow(Booking booking) {
        booking.setStatus(BookingStatus.RELEASED);
        newEvents.add(new PendingEvent(booking.getRoom(), RoomState.RESERVED, RoomStateCause.BOOKING_STARTED,
                booking.getStart()));
        newEvents.add(new PendingEvent(booking.getRoom(), RoomState.FREE, RoomStateCause.RELEASED,
                booking.getCheckinDeadline()));
    }

    /** Merkt die Buchung als belegt für Raum und Person (Stand: ursprüngliche Zeiten). */
    private void take(Booking booking) {
        Interval interval = new Interval(booking.getStart(), booking.getEnd());
        roomBusy.computeIfAbsent(booking.getRoom().getId(), id -> new ArrayList<>()).add(interval);
        userBusy.computeIfAbsent(booking.getUser().getId(), id -> new ArrayList<>()).add(interval);
    }

    private boolean roomFree(Room room, Instant start, Instant end) {
        return roomBusy.getOrDefault(room.getId(), List.of()).stream().noneMatch(i -> i.overlaps(start, end));
    }

    /** Hält das Limit paralleler Buchungen ein (wie {@code booking.max-parallel-per-user}). */
    private boolean userFree(User user, Instant start, Instant end) {
        long overlapping = userBusy.getOrDefault(user.getId(), List.of()).stream()
                .filter(i -> i.overlaps(start, end)).count();
        return overlapping < bookingProperties.maxParallelPerUser();
    }

    private static boolean mayBook(User user, Room room) {
        return user.getRole() != Role.STUDENT || room.isStudentBookable();
    }

    /** Öffnungszeiten der Demo-Gebäude ({@link DemoDataSeeder}): Mo–Fr 7–22, Sa 8–18, So zu. */
    private static boolean withinOpeningHours(LocalDate day, Instant start, Instant end) {
        LocalTime open;
        LocalTime close;
        switch (day.getDayOfWeek()) {
            case SUNDAY -> {
                return false;
            }
            case SATURDAY -> {
                open = LocalTime.of(8, 0);
                close = LocalTime.of(18, 0);
            }
            default -> {
                open = LocalTime.of(7, 0);
                close = LocalTime.of(22, 0);
            }
        }
        return !start.isBefore(day.atTime(open).atZone(MCI_ZONE).toInstant())
                && !end.isAfter(day.atTime(close).atZone(MCI_ZONE).toInstant());
    }

    private int weightedIndex(double[] weights) {
        double total = 0;
        for (double weight : weights) {
            total += weight;
        }
        double pick = random.nextDouble() * total;
        for (int i = 0; i < weights.length; i++) {
            pick -= weights[i];
            if (pick < 0) {
                return i;
            }
        }
        return weights.length - 1;
    }

    /**
     * Speichert die Status-Events je Raum zeitlich geordnet; bei gleichem Zeitpunkt zuerst „frei“ (Ende der einen
     * Buchung), dann „reserviert“ (Beginn der nächsten), denn die Statistik ordnet nach Zeitpunkt und ID.
     */
    private void saveEvents() {
        newEvents.sort(Comparator.comparing((PendingEvent e) -> e.room().getId())
                .thenComparing(PendingEvent::at)
                .thenComparing(e -> e.state() == RoomState.FREE ? 0 : 1));
        events.saveAll(newEvents.stream()
                .map(e -> new RoomStateEvent(e.room(), e.state(), e.cause().name(), e.at()))
                .toList());
    }

    private LocalDate today() {
        return LocalDate.ofInstant(now, MCI_ZONE);
    }
}
