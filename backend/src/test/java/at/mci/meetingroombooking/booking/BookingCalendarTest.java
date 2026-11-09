package at.mci.meetingroombooking.booking;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import at.mci.meetingroombooking.facility.AccessType;
import at.mci.meetingroombooking.facility.Building;
import at.mci.meetingroombooking.facility.Floor;
import at.mci.meetingroombooking.facility.Room;
import at.mci.meetingroombooking.identity.Role;
import at.mci.meetingroombooking.identity.User;
import at.mci.meetingroombooking.identity.UserRepository;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.Arrays;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;
import org.springframework.http.HttpStatus;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.web.server.ResponseStatusException;

/**
 * Buchungen als Termine (INT-41): Titel, Ort, Beschreibung je Zugangsart, Status im Kalender und wer exportieren darf.
 * Ohne Datenbank (Entitäten von Hand, Repositorys ersetzt); den Weg über HTTP prüft {@code CalendarControllerTest}.
 */
class BookingCalendarTest {

    /** Montag, 9. November 2026, 09:50 in Wien. */
    private static final Instant NOW = vienna(2026, 11, 9, 9, 50);
    private static final CalendarProperties CALENDAR =
            new CalendarProperties(URI.create("https://raumbuchung.example.org/"), 30);
    /** Tür-PIN und Boxcode im Klartext und so, wie sie verschlüsselt in der Datenbank stehen. */
    private static final String DOOR_PIN = "918273";
    private static final String DOOR_PIN_ENCRYPTED = "v1:Q2lwaGVydGV4dERvb3I=";
    private static final String BOX_CODE = "5864";
    private static final String BOX_CODE_ENCRYPTED = "v1:Q2lwaGVydGV4dEJveA==";

    private final User lena = user(2L, "Lena Lehrende", Role.USER);
    private final User max = user(3L, "Max Mitarbeiter", Role.USER);
    private final User admin = user(1L, "Admin Demo", Role.ADMIN);

    private static Instant vienna(int year, int month, int day, int hour, int minute) {
        return LocalDateTime.of(year, month, day, hour, minute).atZone(IcsWriter.VIENNA).toInstant();
    }

    private static User user(long id, String name, Role role) {
        User user = new User(name, name.toLowerCase().replace(' ', '.') + "@demo.mci.local", "hash", role);
        ReflectionTestUtils.setField(user, "id", id);
        return user;
    }

    private static Room room(String name, AccessType accessType) {
        Building building = new Building("MCI I", "Universitätsstraße 15, 6020 Innsbruck");
        Floor floor = new Floor(building, 0, "Erdgeschoss");
        Room room = new Room(floor, name, 10, accessType);
        room.setWalkMinutes(3);
        if (accessType == AccessType.KEYBOX) {
            room.setKeyboxPinEncrypted(BOX_CODE_ENCRYPTED);
            room.setKeyPickupInfo("Schlüsselbox neben der Tür");
        }
        return room;
    }

    /** Buchung von 10:00 bis 11:00 am 9. November mit 5 Minuten Check-in-Fenster; bei DIGITAL mit Tür-PIN. */
    private static Booking booking(long id, Room room, User owner) {
        Instant start = vienna(2026, 11, 9, 10, 0);
        Booking booking = new Booking(room, owner, start, vienna(2026, 11, 9, 11, 0), start.plusSeconds(300));
        ReflectionTestUtils.setField(booking, "id", id);
        ReflectionTestUtils.setField(booking, "createdAt", Instant.parse("2026-11-02T08:15:00Z"));
        if (room.getAccessType() == AccessType.DIGITAL) {
            booking.assignDoorPin(DOOR_PIN_ENCRYPTED);
        }
        return booking;
    }

    private static String ics(Booking booking, Instant now) {
        return IcsWriter.write(new IcsWriter.Header(null, null, now), List.of(BookingCalendar.event(booking, now,
                CALENDAR)));
    }

    private static List<String> unfolded(String calendar) {
        return Arrays.asList(calendar.replace("\r\n ", "").split("\r\n"));
    }

    /** Der Text einer Eigenschaft nach dem Entfalten und ohne Schutzzeichen. */
    private static String property(String calendar, String name) {
        return unfolded(calendar).stream()
                .filter(line -> line.startsWith(name + ":"))
                .findFirst()
                .map(line -> line.substring(name.length() + 1).replace("\\n", "\n").replace("\\,", ",")
                        .replace("\\;", ";"))
                .orElseThrow();
    }

    private BookingCalendar service(BookingRepository bookings, UserRepository users) {
        return new BookingCalendar(bookings, users, CALENDAR, Clock.fixed(NOW, ZoneOffset.UTC));
    }

    @Test
    void reservationHasTitleRoomPlaceTimeAndLinkBack() {
        String ics = ics(booking(42, room("I-0.15 Projektraum", AccessType.DIGITAL), lena), NOW);

        assertThat(unfolded(ics)).contains("UID:buchung-42@raumbuchung.mci.edu",
                "SUMMARY:Raumbuchung I-0.15 Projektraum",
                "LOCATION:I-0.15 Projektraum\\, Erdgeschoss\\, MCI I\\, Universitätsstraße 15\\, 6020 Innsbruck",
                "DTSTART;TZID=Europe/Vienna:20261109T100000", "DTEND;TZID=Europe/Vienna:20261109T110000",
                "DTSTAMP:" + IcsWriter.utc(NOW), "CREATED:20261102T081500Z", "SEQUENCE:0", "STATUS:CONFIRMED",
                "URL:https://raumbuchung.example.org/buchungen");
        assertThat(property(ics, "DESCRIPTION")).isEqualTo("""
                Raum: I-0.15 Projektraum, Erdgeschoss, MCI I (3 Min Gehzeit vom Haupteingang)
                Zutritt: Tür mit PIN. Den PIN siehst du in der App unter „Meine Buchungen“, er steht aus \
                Sicherheitsgründen nicht im Kalender.
                Check-in: von 10:00 bis 10:05 mit dem PIN an der Tür oder in der App unter „Meine Buchungen“. Ohne \
                Check-in wird der Raum um 10:05 wieder frei.
                Zutritt, Check-in und Stornieren in der App: https://raumbuchung.example.org/buchungen""");
    }

    /** Die UID hängt nicht an der Adresse der App: nach einem Umzug (Tunnel, neuer Server) bleibt jeder Termin derselbe. */
    @Test
    void uidStaysTheSameWhenTheAppAddressChanges() {
        Booking booking = booking(42, room("I-0.15 Projektraum", AccessType.OPEN), lena);
        CalendarProperties tunnel = new CalendarProperties(URI.create("https://abc123.ngrok-free.app"), 30);
        CalendarProperties local = new CalendarProperties(URI.create("http://localhost:5173"), 30);

        IcsEvent viaTunnel = BookingCalendar.event(booking, NOW, tunnel);
        IcsEvent viaLocalhost = BookingCalendar.event(booking, NOW, local);

        assertThat(viaTunnel.uid()).isEqualTo(viaLocalhost.uid()).isEqualTo("buchung-42@raumbuchung.mci.edu");
        assertThat(viaTunnel.url()).isEqualTo("https://abc123.ngrok-free.app/buchungen");
        assertThat(viaLocalhost.url()).isEqualTo("http://localhost:5173/buchungen");
    }

    @Test
    void keyboxNamesTheBoxAndPickupInfoButNotTheCode() {
        String ics = ics(booking(43, room("IV-0.01 Altbau Salon", AccessType.KEYBOX), lena), NOW);

        assertThat(property(ics, "DESCRIPTION")).contains(
                "Zutritt: Schlüssel aus der Schlüsselbox. Schlüsselbox neben der Tür. Den Code der Box siehst du in "
                        + "der App unter „Meine Buchungen“, er steht aus Sicherheitsgründen nicht im Kalender. Leg den "
                        + "Schlüssel am Ende zurück in die Box.",
                "Check-in: von 10:00 bis 10:05 in der App unter „Meine Buchungen“. Ohne Check-in wird der Raum um "
                        + "10:05 wieder frei.");
    }

    @Test
    void openRoomSaysItIsOpen() {
        String ics = ics(booking(44, room("II-1.09 Teamraum", AccessType.OPEN), lena), NOW);

        assertThat(property(ics, "DESCRIPTION")).contains("Zutritt: Der Raum ist offen zugänglich.",
                "Check-in: von 10:00 bis 10:05 in der App unter „Meine Buchungen“.");
    }

    /** Kein Code im Kalender, auch wenn die Buchung einen Tür-PIN hat und der Raum einen Boxcode: weder klar noch verschlüsselt. */
    @ParameterizedTest
    @EnumSource(AccessType.class)
    void noPinOrBoxCodeAnywhereInTheFile(AccessType accessType) {
        Room room = room("I-0.15 Projektraum", accessType);
        room.setKeyboxPinEncrypted(BOX_CODE_ENCRYPTED);
        Booking booking = booking(45, room, lena);
        booking.assignDoorPin(DOOR_PIN_ENCRYPTED);

        for (Instant now : List.of(NOW, vienna(2026, 11, 9, 10, 2))) {
            String ics = ics(booking, now);
            assertThat(ics).doesNotContain(DOOR_PIN, BOX_CODE, DOOR_PIN_ENCRYPTED, BOX_CODE_ENCRYPTED);
        }
    }

    @Test
    void checkedInBookingSaysWhenAndStaysConfirmed() {
        Booking booking = booking(46, room("II-1.09 Teamraum", AccessType.OPEN), lena);
        booking.checkIn(vienna(2026, 11, 9, 10, 2), CheckinSource.APP);

        String ics = ics(booking, vienna(2026, 11, 9, 10, 30));

        assertThat(unfolded(ics)).contains("STATUS:CONFIRMED", "SEQUENCE:0");
        assertThat(property(ics, "DESCRIPTION")).contains("Check-in: erledigt um 10:02.");
    }

    @Test
    void cancelledBookingIsCancelledWithoutAccessHint() {
        Booking booking = booking(47, room("I-0.15 Projektraum", AccessType.DIGITAL), lena);
        booking.setStatus(BookingStatus.CANCELLED);

        String ics = ics(booking, NOW);

        assertThat(unfolded(ics)).contains("STATUS:CANCELLED", "TRANSP:TRANSPARENT", "SEQUENCE:1",
                "SUMMARY:Storniert: Raumbuchung I-0.15 Projektraum", "UID:buchung-47@raumbuchung.mci.edu");
        assertThat(property(ics, "DESCRIPTION")).startsWith("Diese Buchung ist storniert.")
                .doesNotContain("Zutritt:", "Check-in:");
    }

    /** Wie in der App: eine Reservierung nach Ablauf der Frist ist freigegeben, auch bevor der Job lief. */
    @Test
    void expiredReservationIsReleasedEvenBeforeTheJobRan() {
        Booking booking = booking(48, room("II-1.09 Teamraum", AccessType.OPEN), lena);

        String ics = ics(booking, vienna(2026, 11, 9, 10, 5));

        assertThat(unfolded(ics)).contains("STATUS:CANCELLED", "SEQUENCE:1",
                "SUMMARY:Freigegeben: Raumbuchung II-1.09 Teamraum");
        assertThat(property(ics, "DESCRIPTION"))
                .startsWith("Diese Buchung wurde freigegeben, weil bis 10:05 niemand eingecheckt hat.");
        // Eine Minute vorher läuft die Frist noch
        assertThat(unfolded(ics(booking, vienna(2026, 11, 9, 10, 4)))).contains("STATUS:CONFIRMED", "SEQUENCE:0");
    }

    @Test
    void checkedOutEarlyKeepsTheShortenedEndAsNewRevision() {
        Booking booking = booking(49, room("II-1.09 Teamraum", AccessType.OPEN), lena);
        booking.checkIn(vienna(2026, 11, 9, 10, 1), CheckinSource.APP);
        booking.setEnd(vienna(2026, 11, 9, 10, 40));
        booking.setStatus(BookingStatus.COMPLETED);

        String ics = ics(booking, vienna(2026, 11, 9, 10, 41));

        assertThat(unfolded(ics)).contains("STATUS:CONFIRMED", "SEQUENCE:1",
                "DTEND;TZID=Europe/Vienna:20261109T104000", "SUMMARY:Raumbuchung II-1.09 Teamraum");
        assertThat(property(ics, "DESCRIPTION")).startsWith("Diese Buchung ist beendet.");
    }

    @Test
    void placeWithoutFloorNameOrAddressLeavesNoEmptyParts() {
        Building building = new Building("MCI IV", null);
        Room room = new Room(new Floor(building, 0, null), "IV-0.04 Lernnische", 3, AccessType.OPEN);

        String ics = ics(booking(50, room, lena), NOW);

        assertThat(unfolded(ics)).contains("LOCATION:IV-0.04 Lernnische\\, MCI IV");
        assertThat(property(ics, "DESCRIPTION")).startsWith("Raum: IV-0.04 Lernnische, MCI IV\n");
    }

    @Test
    void filenameHasViennaDayAndRoomInAscii() {
        assertThat(BookingCalendar.filename(booking(1, room("I-0.15 Projektraum", AccessType.OPEN), lena)))
                .isEqualTo("raumbuchung-2026-11-09-I-0.15-Projektraum.ics");
        assertThat(BookingCalendar.filename(booking(2, room("Bürö „Süd“ / 3", AccessType.OPEN), lena)))
                .isEqualTo("raumbuchung-2026-11-09-Bueroe-Sued-3.ics");
        // ß und Umlaute wie im Deutschen, auch groß und zerlegt (u + Trema); andere Akzente fallen weg
        assertThat(BookingCalendar.filename(booking(4, room("Großer Hörsaal ÄÖÜ ẞ Café", AccessType.OPEN), lena)))
                .isEqualTo("raumbuchung-2026-11-09-Grosser-Hoersaal-AeOeUe-SS-Cafe.ics");
        assertThat(BookingCalendar.filename(booking(5, room("Büro", AccessType.OPEN), lena)))
                .isEqualTo("raumbuchung-2026-11-09-Buero.ics");
        assertThat(BookingCalendar.filename(booking(3, room("会议室", AccessType.OPEN), lena)))
                .isEqualTo("raumbuchung-2026-11-09.ics");
        // Kurz nach Mitternacht in Wien ist in UTC noch der Vortag
        Booking night = new Booking(room("X", AccessType.OPEN), lena, Instant.parse("2026-11-08T23:30:00Z"),
                Instant.parse("2026-11-09T00:30:00Z"), Instant.parse("2026-11-08T23:35:00Z"));
        assertThat(BookingCalendar.filename(night)).isEqualTo("raumbuchung-2026-11-09-X.ics");
    }

    // ---------- Wer darf eine Buchung exportieren ----------

    private BookingCalendar withBooking(Booking booking) {
        BookingRepository bookings = mock(BookingRepository.class);
        UserRepository users = mock(UserRepository.class);
        when(bookings.findWithRoomById(booking.getId())).thenReturn(Optional.of(booking));
        for (User user : List.of(lena, max, admin)) {
            when(users.findById(user.getId())).thenReturn(Optional.of(user));
        }
        return service(bookings, users);
    }

    @Test
    void ownerGetsTheFile() {
        Booking booking = booking(42, room("I-0.15 Projektraum", AccessType.DIGITAL), lena);

        BookingCalendar.CalendarFile file = withBooking(booking).single(42L, lena.getId());

        assertThat(file.filename()).isEqualTo("raumbuchung-2026-11-09-I-0.15-Projektraum.ics");
        assertThat(new String(file.content(), StandardCharsets.UTF_8)).contains("UID:buchung-42@raumbuchung.mci.edu")
                .doesNotContain(DOOR_PIN);
    }

    @Test
    void adminGetsTheFileOfSomeoneElse() {
        Booking booking = booking(42, room("I-0.15 Projektraum", AccessType.DIGITAL), lena);

        assertThat(withBooking(booking).single(42L, admin.getId()).content()).isNotEmpty();
    }

    @Test
    void someoneElseIsForbiddenAndUnknownBookingIsNotFound() {
        Booking booking = booking(42, room("I-0.15 Projektraum", AccessType.DIGITAL), lena);
        BookingCalendar service = withBooking(booking);

        assertThatThrownBy(() -> service.single(42L, max.getId()))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        e -> assertThat(e.getStatusCode()).isEqualTo(HttpStatus.FORBIDDEN));
        assertThatThrownBy(() -> service.single(99L, lena.getId()))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        e -> assertThat(e.getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND));
    }

    @Test
    void deactivatedAccountGetsNothing() {
        Booking booking = booking(42, room("I-0.15 Projektraum", AccessType.DIGITAL), lena);
        BookingCalendar service = withBooking(booking);
        lena.setActive(false);

        assertThatThrownBy(() -> service.single(42L, lena.getId()))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        e -> assertThat(e.getStatusCode()).isEqualTo(HttpStatus.UNAUTHORIZED));
    }

    /**
     * Das Abo liest genau die Buchungen der Person ab {@code feed-past-days} vor jetzt: Die Mocks antworten nur auf
     * diese Werte, für eine andere Person oder einen anderen Zeitraum bleibt der Kalender leer.
     */
    @Test
    void feedListsAllBookingsOfThePersonWithCalendarName() {
        Booking reserved = booking(42, room("I-0.15 Projektraum", AccessType.DIGITAL), lena);
        Booking cancelled = booking(43, room("II-1.09 Teamraum", AccessType.OPEN), lena);
        cancelled.setStatus(BookingStatus.CANCELLED);
        BookingRepository bookings = mock(BookingRepository.class);
        Instant thirtyDaysAgo = NOW.minus(Duration.ofDays(30));
        when(bookings.findForCalendarFeed(lena.getId(), thirtyDaysAgo)).thenReturn(List.of(reserved, cancelled));

        BookingCalendar.CalendarFile file = service(bookings, mock(UserRepository.class)).feed(lena.getId());

        verify(bookings).findForCalendarFeed(lena.getId(), thirtyDaysAgo);

        String ics = new String(file.content(), StandardCharsets.UTF_8);
        assertThat(file.filename()).isEqualTo("raumbuchung.ics");
        assertThat(unfolded(ics)).contains("X-WR-CALNAME:MCI Raumbuchung", "UID:buchung-42@raumbuchung.mci.edu",
                "UID:buchung-43@raumbuchung.mci.edu", "STATUS:CANCELLED");
        assertThat(ics).doesNotContain(DOOR_PIN, DOOR_PIN_ENCRYPTED);
    }
}
