package at.mci.meetingroombooking;

import static org.assertj.core.api.Assertions.assertThat;

import at.mci.meetingroombooking.booking.BookingReleaseService;
import at.mci.meetingroombooking.booking.BookingSeriesRepository;
import at.mci.meetingroombooking.booking.BookingSeriesRequest;
import at.mci.meetingroombooking.booking.BookingSeriesResponse;
import at.mci.meetingroombooking.booking.BookingSeriesService;
import at.mci.meetingroombooking.booking.BookingService;
import at.mci.meetingroombooking.booking.CheckInService;
import at.mci.meetingroombooking.booking.CreateBookingRequest;
import at.mci.meetingroombooking.booking.SeriesOccurrence;
import at.mci.meetingroombooking.booking.SeriesRhythm;
import at.mci.meetingroombooking.booking.SeriesStatus;
import at.mci.meetingroombooking.booking.SimulatedLocation;
import at.mci.meetingroombooking.facility.AccessType;
import at.mci.meetingroombooking.facility.Building;
import at.mci.meetingroombooking.facility.BuildingRepository;
import at.mci.meetingroombooking.facility.Floor;
import at.mci.meetingroombooking.facility.FloorRepository;
import at.mci.meetingroombooking.facility.OpeningHours;
import at.mci.meetingroombooking.facility.OpeningHoursRepository;
import at.mci.meetingroombooking.facility.Room;
import at.mci.meetingroombooking.facility.RoomRepository;
import at.mci.meetingroombooking.identity.Role;
import at.mci.meetingroombooking.identity.User;
import at.mci.meetingroombooking.identity.UserRepository;
import java.sql.Timestamp;
import java.time.Clock;
import java.time.DayOfWeek;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.time.temporal.TemporalAdjusters;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.context.annotation.Primary;
import org.springframework.jdbc.core.JdbcTemplate;

/**
 * Auto-Storno nach zwei verpassten Check-ins im Freigabe-Job (INT-93, Kriterium 4, docs/serienbuchungen.md 2.8):
 * zwei Freigaben in Folge stornieren die noch nicht begonnenen Termine, die Serie wird {@code AUTO_CANCELLED}, die
 * Person bekommt genau einen Hinweis; ein Check-in dazwischen unterbricht die Folge (auch wenn der Termin danach
 * storniert wurde), ein stornierter Termin ohne Check-in nicht; die Freigabe beim Buchen desselben Zeitraums zählt;
 * ohne künftige Termine und bei einer schon stornierten Serie passiert nichts; ein zweiter Lauf ändert nichts. Die Uhr
 * stellt der Test, den Job ruft er selbst auf (Profil {@code test}).
 */
@SpringBootTest
@ExtendWith(OutputCaptureExtension.class)
@Import({TestcontainersConfiguration.class, SeriesAutoCancelIntegrationTest.Config.class})
class SeriesAutoCancelIntegrationTest {

    private static final ZoneId VIENNA = ZoneId.of("Europe/Vienna");
    /** Ein Montag in der Zukunft; die Serien liegen dienstags 10:00 bis 11:00 ab dem Tag danach. */
    private static final LocalDate MONDAY = LocalDate.now(VIENNA).plusDays(7)
            .with(TemporalAdjusters.next(DayOfWeek.MONDAY));
    private static final DateTimeFormatter NOTICE_DAY = DateTimeFormatter.ofPattern("EEEE, d. MMMM", Locale.GERMAN);

    static class MutableClock extends Clock {

        volatile Instant now = at(MONDAY, 8, 0);

        @Override
        public ZoneId getZone() {
            return ZoneOffset.UTC;
        }

        @Override
        public Clock withZone(ZoneId zone) {
            return this;
        }

        @Override
        public Instant instant() {
            return now;
        }
    }

    @TestConfiguration(proxyBeanMethods = false)
    static class Config {

        @Bean
        @Primary
        MutableClock autoCancelClock() {
            return new MutableClock();
        }
    }

    @Autowired JdbcTemplate jdbc;
    @Autowired UserRepository users;
    @Autowired BuildingRepository buildings;
    @Autowired FloorRepository floors;
    @Autowired RoomRepository rooms;
    @Autowired OpeningHoursRepository openingHours;
    @Autowired BookingSeriesService seriesService;
    @Autowired BookingService bookingService;
    @Autowired CheckInService checkInService;
    @Autowired BookingReleaseService releases;
    @Autowired BookingSeriesRepository seriesRepository;
    @Autowired MutableClock clock;

    private User uwe;
    private User anna;
    private Building building;
    private Room room;

    @BeforeEach
    void setUp() {
        clearDatabase();
        clock.now = at(MONDAY, 8, 0);
        uwe = users.save(new User("Uwe User", "uwe@test.local", "{noop}x", Role.USER));
        anna = users.save(new User("Anna Admin", "anna@test.local", "{noop}x", Role.ADMIN));
        building = buildings.save(new Building("MCI I", "Universitätsstraße 15"));
        for (DayOfWeek day : DayOfWeek.values()) {
            openingHours.save(OpeningHours.forBuilding(building, day, LocalTime.of(7, 0), LocalTime.of(22, 0)));
        }
        Floor floor = floors.save(new Floor(building, 1, "1. OG"));
        Room digital = new Room(floor, "1.01 Besprechung", 6, AccessType.DIGITAL);
        digital.setWalkMinutes(0);
        room = rooms.save(digital);
    }

    @AfterEach
    void tearDown() {
        clearDatabase();
    }

    private void clearDatabase() {
        jdbc.execute("TRUNCATE notification, push_subscription, room_state_event, device_event, room_device_state, "
                + "booking, booking_series, opening_hours, room, floor, building, app_user RESTART IDENTITY CASCADE");
    }

    private static Instant at(LocalDate day, int hour, int minute) {
        return day.atTime(hour, minute).atZone(VIENNA).toInstant();
    }

    /** Termin {@code number} der Serie (Dienstag der Woche), Uhrzeit in Wien. */
    private static Instant week(int number, int hour, int minute) {
        return at(MONDAY.plusDays(1).plusWeeks(number - 1), hour, minute);
    }

    private static LocalDate dayOf(int number) {
        return MONDAY.plusDays(1).plusWeeks(number - 1);
    }

    /** Uwe legt dienstags 10:00 bis 11:00 eine Serie mit {@code weeks} Terminen an; alle sind frei. */
    private BookingSeriesResponse series(int weeks) {
        BookingSeriesResponse series = seriesService.create(uwe.getId(), new BookingSeriesRequest(room.getId(),
                week(1, 10, 0), week(1, 11, 0), SeriesRhythm.WEEKLY, dayOf(weeks)),
                SimulatedLocation.inBuilding(building.getId())).series();
        assertThat(series.occurrences()).extracting(SeriesOccurrence::bookingId).doesNotContainNull();
        return series;
    }

    private long bookingOf(BookingSeriesResponse series, int number) {
        return series.occurrences().get(number - 1).bookingId();
    }

    private BookingReleaseService.Result runJobAt(Instant now) {
        clock.now = now;
        return releases.run();
    }

    private List<String> statuses(BookingSeriesResponse series) {
        return jdbc.queryForList("SELECT status FROM booking WHERE series_id = ? ORDER BY start_ts", String.class,
                series.id());
    }

    private Map<String, Object> seriesRow(BookingSeriesResponse series) {
        return jdbc.queryForMap("SELECT status, ended_at FROM booking_series WHERE id = ?", series.id());
    }

    private List<String> noticeKinds() {
        return jdbc.queryForList("SELECT kind FROM notification WHERE user_id = ? ORDER BY id", String.class,
                uwe.getId());
    }

    private Map<String, Object> seriesNotice() {
        return jdbc.queryForMap("SELECT booking_id, title, body, url FROM notification WHERE kind = "
                + "'SERIES_CANCELLED'");
    }

    @Test
    void twoMissedCheckInsInARowCancelTheRestAndNotifyOnce(CapturedOutput output) {
        BookingSeriesResponse series = series(6);

        BookingReleaseService.Result first = runJobAt(week(1, 10, 5));
        assertThat(first.released()).isEqualTo(1);
        assertThat(first.seriesCancelled()).isZero();
        assertThat(statuses(series)).containsExactly("RELEASED", "RESERVED", "RESERVED", "RESERVED", "RESERVED",
                "RESERVED");

        BookingReleaseService.Result second = runJobAt(week(2, 10, 5));

        assertThat(second.released()).isEqualTo(1);
        assertThat(second.seriesCancelled()).isEqualTo(1);
        assertThat(statuses(series)).containsExactly("RELEASED", "RELEASED", "CANCELLED", "CANCELLED", "CANCELLED",
                "CANCELLED");
        assertThat(seriesRow(series).get("status")).isEqualTo("AUTO_CANCELLED");
        assertThat(((Timestamp) seriesRow(series).get("ended_at")).toInstant()).isEqualTo(week(2, 10, 5));
        // Kein gültiger Tür-PIN mehr (setStatus, nicht ein Massen-UPDATE)
        assertThat(jdbc.queryForObject("SELECT count(*) FROM booking WHERE series_id = ? AND door_pin_valid",
                Integer.class, series.id())).isZero();
        assertThat(output.getOut()).contains("1 freigegeben, 0 abgeschlossen, 1 Serien storniert");

        // Genau ein Hinweis für die Serie, keiner je Termin; die Freigaben melden sich wie immer
        assertThat(noticeKinds()).containsExactly("RELEASED", "RELEASED", "SERIES_CANCELLED");
        Map<String, Object> notice = seriesNotice();
        assertThat(notice.get("booking_id")).isNull();
        assertThat(notice.get("title")).isEqualTo("Serie storniert");
        assertThat(notice.get("body")).isEqualTo("Zweimal hintereinander kein Check-in: Deine Serie in "
                + "1.01 Besprechung (dienstags, 10:00–11:00) ist ab " + NOTICE_DAY.format(dayOf(3))
                + " storniert, 4 Termine sind wieder frei.");
        assertThat(notice.get("url")).isEqualTo("/buchungen?ansicht=vergangen");

        BookingSeriesResponse after = seriesService.get(series.id(), uwe.getId());
        assertThat(after.status()).isEqualTo(SeriesStatus.AUTO_CANCELLED);
        assertThat(after.endedAt()).isEqualTo(week(2, 10, 5));
        assertThat(after.remaining()).isZero();

        // Ein zweiter Lauf (oder eine zweite Instanz) ändert nichts
        BookingReleaseService.Result third = releases.run();
        assertThat(third.released()).isZero();
        assertThat(third.seriesCancelled()).isZero();
        assertThat(noticeKinds()).containsExactly("RELEASED", "RELEASED", "SERIES_CANCELLED");
        assertThat(seriesRow(series).get("status")).isEqualTo("AUTO_CANCELLED");
    }

    @Test
    void aCheckInInBetweenBreaksTheStreak() {
        BookingSeriesResponse series = series(5);
        runJobAt(week(1, 10, 5));
        clock.now = week(2, 10, 1);
        checkInService.checkInAsOwner(bookingOf(series, 2), uwe.getId());
        runJobAt(week(2, 11, 0));

        BookingReleaseService.Result third = runJobAt(week(3, 10, 5));

        // Entschieden: freigegeben, abgeschlossen (mit Check-in), freigegeben – keine zwei in Folge
        assertThat(third.seriesCancelled()).isZero();
        assertThat(statuses(series)).containsExactly("RELEASED", "COMPLETED", "RELEASED", "RESERVED", "RESERVED");
        assertThat(seriesRow(series).get("status")).isEqualTo("ACTIVE");

        BookingReleaseService.Result fourth = runJobAt(week(4, 10, 5));

        assertThat(fourth.seriesCancelled()).isEqualTo(1);
        assertThat(statuses(series)).containsExactly("RELEASED", "COMPLETED", "RELEASED", "RELEASED", "CANCELLED");
        assertThat((String) seriesNotice().get("body")).endsWith("ist ab " + NOTICE_DAY.format(dayOf(5))
                + " storniert, 1 Termin ist wieder frei.");
    }

    @Test
    void aCheckInBreaksTheStreakEvenIfTheOccurrenceIsCancelledAfterwards() {
        BookingSeriesResponse series = series(5);
        runJobAt(week(1, 10, 5));
        // Termin 2: Uwe checkt ein, danach storniert die Verwaltung den laufenden Termin (INT-26, Admin-Liste)
        clock.now = week(2, 10, 1);
        checkInService.checkInAsOwner(bookingOf(series, 2), uwe.getId());
        clock.now = week(2, 10, 20);
        bookingService.cancel(bookingOf(series, 2), anna.getId());

        BookingReleaseService.Result third = runJobAt(week(3, 10, 5));

        // Freigegeben, mit Check-in storniert, freigegeben: keine zwei verpassten Check-ins in Folge
        assertThat(seriesRepository.findAutoCancelCandidateIds(week(3, 10, 5))).doesNotContain(series.id());
        assertThat(third.released()).isEqualTo(1);
        assertThat(third.seriesCancelled()).isZero();
        assertThat(statuses(series)).containsExactly("RELEASED", "CANCELLED", "RELEASED", "RESERVED", "RESERVED");
        assertThat(seriesRow(series).get("status")).isEqualTo("ACTIVE");
        assertThat(noticeKinds()).doesNotContain("SERIES_CANCELLED");

        // Erst die nächste Freigabe ergibt zwei in Folge (Termine 3 und 4)
        BookingReleaseService.Result fourth = runJobAt(week(4, 10, 5));

        assertThat(fourth.seriesCancelled()).isEqualTo(1);
        assertThat(statuses(series)).containsExactly("RELEASED", "CANCELLED", "RELEASED", "RELEASED", "CANCELLED");
    }

    @Test
    void aCancelledOccurrenceInBetweenNeitherCountsNorInterrupts() {
        BookingSeriesResponse series = series(5);
        runJobAt(week(1, 10, 5));
        clock.now = week(1, 12, 0);
        bookingService.cancel(bookingOf(series, 2), uwe.getId());

        BookingReleaseService.Result third = runJobAt(week(3, 10, 5));

        assertThat(third.seriesCancelled()).isEqualTo(1);
        assertThat(statuses(series)).containsExactly("RELEASED", "CANCELLED", "RELEASED", "CANCELLED", "CANCELLED");
        // Die eigene Stornierung des zweiten Termins meldet sich nicht; die Serie einmal
        assertThat(noticeKinds()).containsExactly("RELEASED", "RELEASED", "SERIES_CANCELLED");
        assertThat((String) seriesNotice().get("body")).endsWith("storniert, 2 Termine sind wieder frei.");
    }

    @Test
    void aReleaseWhileSomeoneElseBooksTheRoomCountsToo() {
        BookingSeriesResponse series = series(4);
        runJobAt(week(1, 10, 5));
        // Frist von Termin 2 abgelaufen, der Job war noch nicht da: Anna bucht den Raum ab 10:15
        clock.now = week(2, 10, 10);
        bookingService.create(anna.getId(), new CreateBookingRequest(room.getId(), week(2, 10, 15), week(2, 11, 0),
                null), SimulatedLocation.inBuilding(building.getId()));
        assertThat(statuses(series)).containsExactly("RELEASED", "RELEASED", "RESERVED", "RESERVED");

        BookingReleaseService.Result result = releases.run();

        assertThat(result.released()).isZero();
        assertThat(result.seriesCancelled()).isEqualTo(1);
        assertThat(statuses(series)).containsExactly("RELEASED", "RELEASED", "CANCELLED", "CANCELLED");
        // Annas Buchung bleibt
        assertThat(jdbc.queryForObject("SELECT status FROM booking WHERE user_id = ?", String.class, anna.getId()))
                .isEqualTo("RESERVED");
    }

    @Test
    void theOccurrenceRunningNowKeepsItsCheckInWindow() {
        BookingSeriesResponse series = series(5);
        runJobAt(week(1, 10, 5));

        // Der Job läuft erst wieder während Termin 3 (10:02, Frist bis 10:05): Termin 2 wird jetzt freigegeben, die Folge
        // ist voll; storniert werden nur die noch nicht begonnenen Termine 4 und 5, Termin 3 kann noch einchecken
        BookingReleaseService.Result result = runJobAt(week(3, 10, 2));

        assertThat(result.released()).isEqualTo(1);
        assertThat(result.seriesCancelled()).isEqualTo(1);
        assertThat(statuses(series)).containsExactly("RELEASED", "RELEASED", "RESERVED", "CANCELLED", "CANCELLED");
        assertThat(seriesService.get(series.id(), uwe.getId()).remaining()).isEqualTo(1);
        assertThat((String) seriesNotice().get("body")).contains("ist ab " + NOTICE_DAY.format(dayOf(4))
                + " storniert, 2 Termine sind wieder frei.");
    }

    @Test
    void withoutFutureOccurrencesNothingHappens() {
        BookingSeriesResponse series = series(2);

        assertThat(runJobAt(week(1, 10, 5)).seriesCancelled()).isZero();
        assertThat(runJobAt(week(2, 10, 5)).seriesCancelled()).isZero();

        assertThat(statuses(series)).containsExactly("RELEASED", "RELEASED");
        assertThat(seriesRow(series).get("status")).isEqualTo("ACTIVE");
        assertThat(seriesRow(series).get("ended_at")).isNull();
        assertThat(noticeKinds()).containsExactly("RELEASED", "RELEASED");
    }

    @Test
    void aSeriesTheOwnerAlreadyCancelledIsLeftAlone() {
        BookingSeriesResponse series = series(4);
        runJobAt(week(1, 10, 5));
        // Termin 2 ohne Check-in, Frist vorbei; Uwe storniert die Serie, bevor der Job läuft
        clock.now = week(2, 10, 10);
        assertThat(seriesService.cancel(series.id(), uwe.getId(), null).cancelledBookingIds())
                .containsExactly(bookingOf(series, 3), bookingOf(series, 4));
        assertThat(seriesRow(series).get("status")).isEqualTo("CANCELLED");

        BookingReleaseService.Result result = releases.run();

        assertThat(result.released()).isEqualTo(1);
        assertThat(result.seriesCancelled()).isZero();
        assertThat(statuses(series)).containsExactly("RELEASED", "RELEASED", "CANCELLED", "CANCELLED");
        assertThat(seriesRow(series).get("status")).isEqualTo("CANCELLED");
        assertThat(noticeKinds()).containsExactly("RELEASED", "RELEASED");
    }
}
