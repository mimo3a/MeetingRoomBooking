package at.mci.meetingroombooking.config;

import at.mci.meetingroombooking.booking.Booking;
import at.mci.meetingroombooking.booking.BookingProperties;
import at.mci.meetingroombooking.booking.BookingRepository;
import at.mci.meetingroombooking.booking.BookingStatus;
import at.mci.meetingroombooking.booking.CheckinSource;
import at.mci.meetingroombooking.booking.DoorPins;
import at.mci.meetingroombooking.facility.AccessType;
import at.mci.meetingroombooking.facility.Building;
import at.mci.meetingroombooking.facility.BuildingRepository;
import at.mci.meetingroombooking.facility.DisplayType;
import at.mci.meetingroombooking.facility.Floor;
import at.mci.meetingroombooking.facility.FloorRepository;
import at.mci.meetingroombooking.facility.OpeningHours;
import at.mci.meetingroombooking.facility.OpeningHoursRepository;
import at.mci.meetingroombooking.facility.Orientation;
import at.mci.meetingroombooking.facility.Room;
import at.mci.meetingroombooking.facility.RoomRepository;
import at.mci.meetingroombooking.facility.Tag;
import at.mci.meetingroombooking.facility.TagRepository;
import at.mci.meetingroombooking.identity.Role;
import at.mci.meetingroombooking.identity.User;
import at.mci.meetingroombooking.identity.UserRepository;
import java.time.Clock;
import java.time.DayOfWeek;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.core.annotation.Order;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * Demo-Daten für Entwicklung und Präsentation (nur Profile {@code dev} und {@code demo}).
 * Idempotent: Existiert bereits ein Gebäude, wird nichts angelegt.
 * Zugangsdaten der Testnutzer stehen in der README.
 */
@Component
@Profile({"dev", "demo"})
@Order(1) // vor TestDataSeeder (INT-103), der auf diesen Daten aufbaut
public class DemoDataSeeder implements ApplicationRunner {

    /** Passwort aller Testnutzer, nur für Entwicklung. */
    public static final String DEMO_PASSWORD = "demo1234";

    /** Beispiel-Boxcodes der Räume mit Schlüsselbox (4 Ziffern), nur für Entwicklung und Demo. */
    public static final Map<String, String> KEYBOX_CODES = Map.of(
            "II-1.07 Seminar", "2580",
            "III-1.11 Workshop", "1357",
            "IV-0.01 Altbau Salon", "4711",
            "IV-1.02 Besprechung", "8642");

    private static final Logger log = LoggerFactory.getLogger(DemoDataSeeder.class);
    private static final ZoneId MCI_ZONE = ZoneId.of("Europe/Vienna");

    private final BuildingRepository buildings;
    private final FloorRepository floors;
    private final RoomRepository rooms;
    private final TagRepository tags;
    private final OpeningHoursRepository openingHours;
    private final UserRepository users;
    private final BookingRepository bookings;
    private final PasswordEncoder passwordEncoder;
    private final BookingProperties bookingProperties;
    private final SecretCipher cipher;
    private final DoorPins doorPins;
    private final Clock clock;

    public DemoDataSeeder(BuildingRepository buildings, FloorRepository floors, RoomRepository rooms,
            TagRepository tags, OpeningHoursRepository openingHours, UserRepository users,
            BookingRepository bookings, PasswordEncoder passwordEncoder, BookingProperties bookingProperties,
            SecretCipher cipher, DoorPins doorPins) {
        this.buildings = buildings;
        this.floors = floors;
        this.rooms = rooms;
        this.tags = tags;
        this.openingHours = openingHours;
        this.users = users;
        this.bookings = bookings;
        this.passwordEncoder = passwordEncoder;
        this.bookingProperties = bookingProperties;
        this.cipher = cipher;
        this.doorPins = doorPins;
        this.clock = Clock.systemUTC();
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        if (buildings.count() > 0) {
            log.info("Demo-Daten bereits vorhanden, Seed übersprungen");
            return;
        }

        Map<String, Tag> tagByName = seedTags();
        Map<String, Floor> floorByKey = seedBuildingsAndFloors();
        Map<String, Room> roomByName = seedRooms(floorByKey, tagByName);
        Map<String, User> userByEmail = seedUsers();
        int bookingCount = seedBookings(roomByName, userByEmail);

        log.info("Demo-Daten angelegt: {} Gebäude, {} Räume, {} Nutzer, {} Buchungen",
                buildings.count(), roomByName.size(), userByEmail.size(), bookingCount);
    }

    private Map<String, Tag> seedTags() {
        Map<String, Tag> result = new HashMap<>();
        for (String name : List.of("Beamer", "Whiteboard", "Videokonferenz")) {
            result.put(name, tags.save(new Tag(name, true)));
        }
        return result;
    }

    private Map<String, Floor> seedBuildingsAndFloors() {
        record BuildingSeed(String name, String address, int[] levels) {
        }
        List<BuildingSeed> seeds = List.of(
                new BuildingSeed("MCI I", "Universitätsstraße 15, 6020 Innsbruck", new int[] {0, 1, 2}),
                new BuildingSeed("MCI II", "Weiherburggasse 8, 6020 Innsbruck", new int[] {0, 1}),
                new BuildingSeed("MCI III", "Maximilianstraße 2, 6020 Innsbruck", new int[] {0, 1}),
                new BuildingSeed("MCI IV", "Universitätsstraße 7, 6020 Innsbruck", new int[] {0, 1}));

        Map<String, Floor> result = new HashMap<>();
        for (BuildingSeed seed : seeds) {
            Building building = buildings.save(new Building(seed.name(), seed.address()));
            for (DayOfWeek day : List.of(DayOfWeek.MONDAY, DayOfWeek.TUESDAY, DayOfWeek.WEDNESDAY,
                    DayOfWeek.THURSDAY, DayOfWeek.FRIDAY)) {
                openingHours.save(OpeningHours.forBuilding(building, day, LocalTime.of(7, 0), LocalTime.of(22, 0)));
            }
            openingHours.save(OpeningHours.forBuilding(building, DayOfWeek.SATURDAY,
                    LocalTime.of(8, 0), LocalTime.of(18, 0)));
            for (int level : seed.levels()) {
                String floorName = level == 0 ? "Erdgeschoss" : level + ". Obergeschoss";
                result.put(seed.name() + "/" + level, floors.save(new Floor(building, level, floorName)));
            }
        }
        return result;
    }

    private record RoomSeed(String floorKey, String name, int seats, AccessType access, DisplayType display,
            boolean ventilation, boolean shading, Orientation orientation, boolean accessible, int walkMinutes,
            boolean studentBookable, List<String> tags) {
    }

    private Map<String, Room> seedRooms(Map<String, Floor> floorByKey, Map<String, Tag> tagByName) {
        List<RoomSeed> seeds = List.of(
                // MCI I: Neubau, digitale Türen
                new RoomSeed("MCI I/0", "I-0.12 Besprechung", 6, AccessType.DIGITAL, DisplayType.SCREEN,
                        true, true, Orientation.S, true, 2, true, List.of("Whiteboard")),
                new RoomSeed("MCI I/0", "I-0.15 Projektraum", 10, AccessType.DIGITAL, DisplayType.INTERACTIVE_DISPLAY,
                        true, true, Orientation.S, true, 3, true, List.of("Whiteboard", "Videokonferenz")),
                new RoomSeed("MCI I/1", "I-1.04 Meeting", 8, AccessType.DIGITAL, DisplayType.PROJECTOR,
                        true, true, Orientation.E, true, 4, false, List.of("Beamer", "Videokonferenz")),
                new RoomSeed("MCI I/1", "I-1.10 Fokus", 2, AccessType.DIGITAL, DisplayType.NONE,
                        true, false, Orientation.N, true, 4, true, List.of()),
                new RoomSeed("MCI I/2", "I-2.01 Konferenz", 20, AccessType.DIGITAL, DisplayType.PROJECTOR,
                        true, true, Orientation.W, true, 6, false, List.of("Beamer", "Whiteboard", "Videokonferenz")),
                // MCI II
                new RoomSeed("MCI II/0", "II-0.03 Lernraum", 12, AccessType.OPEN, DisplayType.SCREEN,
                        false, true, Orientation.S, true, 1, true, List.of("Whiteboard")),
                new RoomSeed("MCI II/1", "II-1.07 Seminar", 16, AccessType.KEYBOX, DisplayType.PROJECTOR,
                        false, true, Orientation.SE, false, 3, false, List.of("Beamer")),
                new RoomSeed("MCI II/1", "II-1.09 Teamraum", 6, AccessType.OPEN, DisplayType.SCREEN,
                        false, false, Orientation.NE, false, 3, true, List.of("Videokonferenz")),
                // MCI III
                new RoomSeed("MCI III/0", "III-0.02 Besprechung", 8, AccessType.DIGITAL, DisplayType.SCREEN,
                        true, true, Orientation.W, true, 2, false, List.of("Videokonferenz")),
                new RoomSeed("MCI III/0", "III-0.05 Gruppenraum", 4, AccessType.OPEN, DisplayType.NONE,
                        false, false, Orientation.N, true, 2, true, List.of("Whiteboard")),
                new RoomSeed("MCI III/1", "III-1.11 Workshop", 24, AccessType.KEYBOX, DisplayType.INTERACTIVE_DISPLAY,
                        true, true, Orientation.S, true, 5, false, List.of("Beamer", "Whiteboard")),
                // MCI IV: Altbau mit normalen Türen
                new RoomSeed("MCI IV/0", "IV-0.01 Altbau Salon", 10, AccessType.KEYBOX, DisplayType.PROJECTOR,
                        false, false, Orientation.E, false, 4, false, List.of("Beamer")),
                new RoomSeed("MCI IV/0", "IV-0.04 Lernnische", 3, AccessType.OPEN, DisplayType.NONE,
                        false, false, Orientation.S, false, 3, true, List.of()),
                new RoomSeed("MCI IV/1", "IV-1.02 Besprechung", 6, AccessType.KEYBOX, DisplayType.SCREEN,
                        false, false, Orientation.W, false, 5, false, List.of("Whiteboard")),
                new RoomSeed("MCI IV/1", "IV-1.06 Projektraum", 8, AccessType.OPEN, DisplayType.SCREEN,
                        false, false, Orientation.N, false, 5, true, List.of("Whiteboard", "Videokonferenz")));

        Map<String, Room> result = new HashMap<>();
        for (RoomSeed seed : seeds) {
            Floor floor = floorByKey.get(seed.floorKey());
            Room room = new Room(floor, seed.name(), seed.seats(), seed.access());
            room.setDisplayType(seed.display());
            room.setHasVentilation(seed.ventilation());
            room.setHasShading(seed.shading());
            room.setOrientation(seed.orientation());
            room.setAccessible(seed.accessible());
            room.setWalkMinutes(seed.walkMinutes());
            room.setStudentBookable(seed.studentBookable());
            if (seed.access() == AccessType.KEYBOX) {
                // Beispielcode wie vom Admin in der Verwaltung hinterlegt (INT-35)
                room.setKeyboxPinEncrypted(cipher.encrypt(KEYBOX_CODES.get(seed.name())));
                room.setKeyPickupInfo("Schlüsselbox neben der Tür, Code steht in der Buchung");
            }
            seed.tags().forEach(name -> room.getTags().add(tagByName.get(name)));
            result.put(seed.name(), rooms.save(room));
        }
        return result;
    }

    private Map<String, User> seedUsers() {
        String hash = passwordEncoder.encode(DEMO_PASSWORD);
        List<User> seeds = List.of(
                new User("Admin Demo", "admin@demo.mci.local", hash, Role.ADMIN),
                new User("Lena Lehrende", "lena@demo.mci.local", hash, Role.USER),
                new User("Max Mitarbeiter", "max@demo.mci.local", hash, Role.USER),
                new User("Sara Studentin", "sara@demo.mci.local", hash, Role.STUDENT),
                new User("Tom Student", "tom@demo.mci.local", hash, Role.STUDENT));

        Map<String, User> result = new HashMap<>();
        for (User user : seeds) {
            result.put(user.getEmail(), users.save(user));
        }
        return result;
    }

    private int seedBookings(Map<String, Room> room, Map<String, User> user) {
        LocalDate today = LocalDate.now(clock.withZone(MCI_ZONE));
        User lena = user.get("lena@demo.mci.local");
        User max = user.get("max@demo.mci.local");
        User sara = user.get("sara@demo.mci.local");
        User tom = user.get("tom@demo.mci.local");

        List<Booking> seeds = List.of(
                // Vergangenheit: genutzt, nicht genutzt (Ghost), storniert – Grundlage für die Statistik
                completed(room.get("I-0.15 Projektraum"), lena, today.minusDays(3), 9, 60, CheckinSource.DOOR_SYSTEM),
                completed(room.get("I-1.04 Meeting"), max, today.minusDays(3), 13, 90, CheckinSource.APP),
                completed(room.get("II-0.03 Lernraum"), sara, today.minusDays(2), 10, 120, CheckinSource.APP),
                withStatus(booking(room.get("III-0.02 Besprechung"), lena, today.minusDays(2), 14, 60),
                        BookingStatus.RELEASED),
                withStatus(booking(room.get("I-2.01 Konferenz"), max, today.minusDays(1), 9, 120),
                        BookingStatus.CANCELLED),
                completed(room.get("IV-0.01 Altbau Salon"), lena, today.minusDays(1), 11, 60, CheckinSource.APP),
                withStatus(booking(room.get("III-0.05 Gruppenraum"), tom, today.minusDays(1), 15, 60),
                        BookingStatus.RELEASED),
                // Zukunft: offene Reservierungen für Timeline und „Meine Buchungen“
                booking(room.get("I-0.12 Besprechung"), lena, today.plusDays(1), 9, 60),
                booking(room.get("I-0.15 Projektraum"), max, today.plusDays(1), 10, 120),
                booking(room.get("II-1.07 Seminar"), lena, today.plusDays(1), 14, 90),
                booking(room.get("II-0.03 Lernraum"), sara, today.plusDays(2), 9, 120),
                booking(room.get("III-1.11 Workshop"), max, today.plusDays(2), 13, 180),
                booking(room.get("IV-1.06 Projektraum"), tom, today.plusDays(3), 10, 60));

        bookings.saveAll(seeds);
        return seeds.size();
    }

    private Booking booking(Room room, User user, LocalDate day, int hour, int minutes) {
        Instant start = day.atTime(hour, 0).atZone(MCI_ZONE).toInstant();
        Instant end = start.plus(Duration.ofMinutes(minutes));
        Instant deadline = start.plus(Duration.ofMinutes(bookingProperties.checkinWindowMinutes()));
        Booking booking = new Booking(room, user, start, end, deadline);
        if (room.getAccessType() == AccessType.DIGITAL) {
            // Wie beim Buchen; ein späterer beendeter Status macht ihn ungültig. Ans simulierte Türsystem geht er
            // nicht (kein Ereignis), der Simulator prüft ohnehin gegen die Buchung.
            doorPins.assign(booking);
        }
        return booking;
    }

    private Booking completed(Room room, User user, LocalDate day, int hour, int minutes, CheckinSource source) {
        Booking booking = booking(room, user, day, hour, minutes);
        booking.checkIn(booking.getStart().plus(Duration.ofMinutes(2)), source);
        booking.setStatus(BookingStatus.COMPLETED);
        return booking;
    }

    private static Booking withStatus(Booking booking, BookingStatus status) {
        booking.setStatus(status);
        return booking;
    }
}
