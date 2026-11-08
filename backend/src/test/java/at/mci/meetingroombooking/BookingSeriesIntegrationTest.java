package at.mci.meetingroombooking;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import at.mci.meetingroombooking.booking.Booking;
import at.mci.meetingroombooking.booking.BookingRepository;
import at.mci.meetingroombooking.booking.BookingSeriesRepository;
import at.mci.meetingroombooking.config.DemoDataSeeder;
import at.mci.meetingroombooking.facility.Room;
import at.mci.meetingroombooking.facility.RoomRepository;
import at.mci.meetingroombooking.identity.LoginResponse;
import at.mci.meetingroombooking.identity.User;
import at.mci.meetingroombooking.identity.UserRepository;
import com.fasterxml.jackson.databind.JsonNode;
import java.sql.Timestamp;
import java.time.Clock;
import java.time.DayOfWeek;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.time.temporal.TemporalAdjusters;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.Callable;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.test.web.client.TestRestTemplate;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.context.annotation.Primary;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Serienbuchungen gegen PostgreSQL mit den Demo-Daten (INT-93, Kriterien 1 bis 3; Profil {@code dev} für den Seed,
 * {@code test} hält die Jobs an): Vorschau und Anlegen mit teilweise belegten Terminen samt Vorschlägen (höchstens einer
 * je Gruppe), ein Termin, der zwischen Vorschau und Anlegen belegt wird, der Exclusion Constraint als Netz, 409 ohne
 * Serie, der doppelte Klick, zwei Personen mit sich überschneidenden Serien zugleich (Sperre des Raums), 403 für
 * Students, die Zeitumstellung, Tür-PIN je Termin, {@code series} unter
 * „Meine Buchungen“, Lesen und Stornieren mit Rechten und die Dauer des Anlegens.
 *
 * <p>Die Uhr des Dienstes steht auf einem Montag mindestens eine Woche voraus um 08:00 (Wien); der Seeder legt seine
 * Buchungen rund um den echten heutigen Tag an, die Dienstage danach sind also frei, bis ein Test etwas bucht.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@ActiveProfiles({"test", "dev"})
@Import({TestcontainersConfiguration.class, BookingSeriesIntegrationTest.Config.class})
class BookingSeriesIntegrationTest {

    private static final Logger log = LoggerFactory.getLogger(BookingSeriesIntegrationTest.class);
    private static final ZoneId VIENNA = ZoneId.of("Europe/Vienna");
    private static final LocalDate MONDAY = LocalDate.now(VIENNA).plusDays(7)
            .with(TemporalAdjusters.next(DayOfWeek.MONDAY));
    private static final LocalDate TUESDAY = MONDAY.plusDays(1);
    private static final Instant NOW = at(MONDAY, 8, 0);
    private static final String LENA = "lena@demo.mci.local";
    private static final String MAX = "max@demo.mci.local";
    private static final String SARA = "sara@demo.mci.local";
    private static final String ADMIN = "admin@demo.mci.local";
    private static final String SERIES = "/api/v1/booking-series";
    /** Tag wie in den Hinweisen („Dienstag, 24. November“, {@code NotificationTexts.day}). */
    private static final DateTimeFormatter NOTICE_DAY = DateTimeFormatter.ofPattern("EEEE, d. MMMM", Locale.GERMAN);

    /** Uhr, die ein Test vorstellen kann (Zeitumstellung im März). */
    static class MutableClock extends Clock {

        volatile Instant now = NOW;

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
        MutableClock seriesClock() {
            return new MutableClock();
        }
    }

    @Autowired TestRestTemplate rest;
    @Autowired RoomRepository rooms;
    @Autowired UserRepository users;
    @Autowired BookingRepository bookings;
    @Autowired BookingSeriesRepository seriesRepository;
    @Autowired JdbcTemplate jdbc;
    @Autowired PlatformTransactionManager transactionManager;
    @Autowired MutableClock clock;

    private final List<Long> createdBookings = new ArrayList<>();

    @AfterEach
    void removeWhatTheTestAdded() {
        clock.now = NOW;
        // Der Seed hat keine Hinweise und keine Serien; die Termine verweisen auf ihre Serie (RESTRICT)
        jdbc.update("DELETE FROM notification");
        jdbc.update("DELETE FROM booking WHERE series_id IS NOT NULL");
        bookings.deleteAllById(createdBookings);
        jdbc.update("DELETE FROM booking_series");
        createdBookings.clear();
    }

    // ---------- Hilfen ----------

    private static Instant at(LocalDate day, int hour, int minute) {
        return day.atTime(hour, minute).atZone(VIENNA).toInstant();
    }

    private static LocalDate week(int number) {
        return TUESDAY.plusWeeks(number - 1);
    }

    private Room room(String name) {
        return rooms.findAllWithDetails().stream().filter(room -> room.getName().equals(name)).findFirst()
                .orElseThrow(() -> new AssertionError("Raum aus dem Seed fehlt: " + name));
    }

    private User user(String email) {
        return users.findByEmailIgnoreCase(email).orElseThrow();
    }

    private String token(String email) {
        return rest.postForEntity("/api/v1/auth/login", Map.of("email", email, "password",
                DemoDataSeeder.DEMO_PASSWORD), LoginResponse.class).getBody().accessToken();
    }

    private static String inBuildingOf(Room room) {
        return "building:" + room.getFloor().getBuilding().getId();
    }

    /** Reservierung ohne Regelprüfung, wie eine Buchung, die schon da ist. */
    private long reserved(Room room, String email, Instant start, Instant end) {
        Booking booking = bookings.save(new Booking(room, user(email), start, end, start.plus(Duration.ofMinutes(5))));
        createdBookings.add(booking.getId());
        return booking.getId();
    }

    /** Dienstags {@code fromHour} bis {@code toHour} ab dem ersten Dienstag bis zum Dienstag von Woche {@code weeks}. */
    private static Map<String, Object> weekly(Room room, int fromHour, int toHour, int weeks) {
        return request(room, at(TUESDAY, fromHour, 0), at(TUESDAY, toHour, 0), "WEEKLY", week(weeks));
    }

    private static Map<String, Object> request(Room room, Instant start, Instant end, String rhythm,
            LocalDate until) {
        Map<String, Object> body = new HashMap<>();
        body.put("roomId", room.getId());
        body.put("start", start.toString());
        body.put("end", end.toString());
        body.put("rhythm", rhythm);
        body.put("until", until.toString());
        return body;
    }

    private ResponseEntity<JsonNode> call(HttpMethod method, String path, String token, Object body,
            String location) {
        HttpHeaders headers = new HttpHeaders();
        headers.setBearerAuth(token);
        if (location != null) {
            headers.set("X-Simulated-Location", location);
        }
        return rest.exchange(path, method, new HttpEntity<>(body, headers), JsonNode.class);
    }

    private ResponseEntity<JsonNode> preview(String token, Map<String, Object> body, String location) {
        return call(HttpMethod.POST, SERIES + "/preview", token, body, location);
    }

    private ResponseEntity<JsonNode> create(String token, Map<String, Object> body, String location) {
        return call(HttpMethod.POST, SERIES, token, body, location);
    }

    /** „1 FREE“, „2 TAKEN ROOM_TAKEN“: Nummer, Status und Grund je Termin. */
    private static List<String> statuses(JsonNode occurrences) {
        List<String> statuses = new ArrayList<>();
        occurrences.forEach(occurrence -> statuses.add((occurrence.path("number").asInt() + " "
                + occurrence.path("status").asText() + " " + occurrence.path("reason").asText("")).trim()));
        return statuses;
    }

    private static List<String> times(JsonNode options) {
        List<String> times = new ArrayList<>();
        options.forEach(option -> times.add(option.path("start").asText() + "/" + option.path("end").asText()));
        return times;
    }

    private static List<String> names(JsonNode options) {
        List<String> names = new ArrayList<>();
        options.forEach(option -> names.add(option.path("roomName").asText()));
        return names;
    }

    private int seriesCount() {
        return jdbc.queryForObject("SELECT count(*) FROM booking_series", Integer.class);
    }

    private int occurrenceCount() {
        return jdbc.queryForObject("SELECT count(*) FROM booking WHERE series_id IS NOT NULL", Integer.class);
    }

    // ---------- Kriterium 3: Vorschau und Anlegen mit teilweise belegten Terminen ----------

    /**
     * Woche 2 belegt (Max), Woche 3 nur angrenzend belegt, Woche 4 am Limit (Lena hat dann schon zwei Buchungen):
     * Status und Gründe wie in den gemeinsamen Fällen, Vorschläge nur für belegt und Limit, je Gruppe höchstens einer.
     */
    private void partlyTakenWeeks(Room room) {
        reserved(room, MAX, at(week(2), 10, 0), at(week(2), 11, 0));
        reserved(room, MAX, at(week(3), 11, 0), at(week(3), 12, 0));
        reserved(room("I-0.15 Projektraum"), LENA, at(week(4), 10, 0), at(week(4), 11, 0));
        reserved(room("I-1.04 Meeting"), LENA, at(week(4), 10, 0), at(week(4), 11, 0));
    }

    @Test
    void previewNamesEveryOccurrenceWithReasonAndAtMostOneSuggestionPerGroup() {
        Room room = room("I-0.12 Besprechung");
        partlyTakenWeeks(room);

        ResponseEntity<JsonNode> response = preview(token(LENA), weekly(room, 10, 11, 5), inBuildingOf(room));

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.OK);
        JsonNode body = response.getBody();
        assertThat(body.path("roomId").asLong()).isEqualTo(room.getId());
        assertThat(body.path("roomName").asText()).isEqualTo("I-0.12 Besprechung");
        assertThat(body.path("rhythm").asText()).isEqualTo("WEEKLY");
        assertThat(body.path("until").asText()).isEqualTo(week(5).toString());
        JsonNode occurrences = body.path("occurrences");
        assertThat(statuses(occurrences)).containsExactly("1 FREE", "2 TAKEN ROOM_TAKEN", "3 FREE",
                "4 NOT_POSSIBLE LIMIT_REACHED", "5 FREE");
        assertThat(occurrences.get(1).path("message").asText())
                .isEqualTo("Der Raum ist in diesem Zeitraum bereits gebucht.");
        assertThat(occurrences.get(3).path("message").asText())
                .isEqualTo("In diesem Zeitraum sind höchstens 2 Buchungen gleichzeitig möglich.");
        assertThat(occurrences.get(1).path("start").asText()).isEqualTo(at(week(2), 10, 0).toString());
        assertThat(occurrences.get(0).has("reason")).isFalse();
        assertThat(occurrences.get(0).has("alternatives")).isFalse();

        // Belegt: der nächste freie Platz davor und der kleinste größere Raum (INT-25 nennt hier drei)
        JsonNode taken = occurrences.get(1).path("alternatives");
        assertThat(times(taken.path("sameRoom"))).containsExactly(at(week(2), 9, 0) + "/" + at(week(2), 10, 0));
        assertThat(taken.path("otherRooms")).isEmpty();
        assertThat(names(taken.path("largerRooms"))).containsExactly("I-1.04 Meeting");
        // Limit: nur andere Zeiten im Raum, keine anderen Räume
        JsonNode limit = occurrences.get(3).path("alternatives");
        assertThat(times(limit.path("sameRoom"))).containsExactly(at(week(4), 9, 0) + "/" + at(week(4), 10, 0));
        assertThat(limit.path("otherRooms")).isEmpty();
        assertThat(limit.path("largerRooms")).isEmpty();

        // Nichts gebucht
        assertThat(seriesCount()).isZero();
        assertThat(occurrenceCount()).isZero();
    }

    @Test
    void createBooksTheFreeOccurrencesAndSkipsOneTakenSinceThePreview() {
        Room room = room("I-0.12 Besprechung");
        partlyTakenWeeks(room);
        String token = token(LENA);
        assertThat(statuses(preview(token, weekly(room, 10, 11, 5), inBuildingOf(room)).getBody()
                .path("occurrences"))).contains("3 FREE");
        // Zwischen Vorschau und Anlegen bucht jemand Woche 3
        reserved(room, MAX, at(week(3), 10, 0), at(week(3), 11, 0));

        ResponseEntity<JsonNode> response = create(token, weekly(room, 10, 11, 5), inBuildingOf(room));

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.CREATED);
        assertThat(response.getHeaders().getLocation()).isNull();
        JsonNode body = response.getBody();
        assertThat(statuses(body.path("skipped"))).containsExactly("2 TAKEN ROOM_TAKEN", "3 TAKEN ROOM_TAKEN",
                "4 NOT_POSSIBLE LIMIT_REACHED");
        body.path("skipped").forEach(skipped -> assertThat(skipped.has("alternatives")).isFalse());

        JsonNode series = body.path("series");
        long seriesId = series.path("id").asLong();
        assertThat(series.path("status").asText()).isEqualTo("ACTIVE");
        assertThat(series.has("endedAt")).isFalse();
        assertThat(series.path("createdAt").asText()).matches("\\d{4}-\\d\\d-\\d\\dT\\d\\d:\\d\\d:\\d\\dZ");
        assertThat(series.path("userName").asText()).isEqualTo("Lena Lehrende");
        assertThat(series.path("buildingName").asText()).isEqualTo("MCI I");
        assertThat(series.path("start").asText()).isEqualTo(at(TUESDAY, 10, 0).toString());
        assertThat(series.path("end").asText()).isEqualTo(at(TUESDAY, 11, 0).toString());
        assertThat(series.path("remaining").asInt()).isEqualTo(2);
        JsonNode occurrences = series.path("occurrences");
        assertThat(occurrences).hasSize(5);
        List<String> booked = new ArrayList<>();
        occurrences.forEach(occurrence -> booked.add(occurrence.path("number").asInt() + " "
                + (occurrence.path("bookingId").isNull() ? "-" : occurrence.path("status").asText())));
        assertThat(booked).containsExactly("1 RESERVED", "2 -", "3 -", "4 -", "5 RESERVED");
        assertThat(occurrences.get(1).has("bookingId")).isTrue();
        assertThat(occurrences.get(1).path("status").isNull()).isTrue();

        // In der Datenbank: zwei normale Buchungen der Serie, jede mit gültigem Tür-PIN (DIGITAL)
        List<Map<String, Object>> rows = jdbc.queryForList("SELECT id, user_id, room_id, status, start_ts, "
                + "checkin_deadline, door_pin_valid, door_pin_encrypted FROM booking WHERE series_id = ? ORDER BY "
                + "start_ts", seriesId);
        assertThat(rows).hasSize(2);
        for (Map<String, Object> row : rows) {
            assertThat(row.get("user_id")).isEqualTo(user(LENA).getId());
            assertThat(row.get("room_id")).isEqualTo(room.getId());
            assertThat(row.get("status")).isEqualTo("RESERVED");
            assertThat(row.get("door_pin_valid")).isEqualTo(true);
            assertThat(row.get("door_pin_encrypted")).isNotNull();
            Instant start = ((Timestamp) row.get("start_ts")).toInstant();
            assertThat(((Timestamp) row.get("checkin_deadline")).toInstant()).isEqualTo(start.plusSeconds(300));
        }
        assertThat(rows).extracting(row -> row.get("id"))
                .containsExactly(occurrences.get(0).path("bookingId").asLong(),
                        occurrences.get(4).path("bookingId").asLong());

        // Der Doppelbuchungsschutz gilt für Termine wie für jede Buchung
        assertThatThrownBy(() -> reserved(room, MAX, at(week(1), 10, 30), at(week(1), 11, 30)))
                .isInstanceOf(DataIntegrityViolationException.class)
                .hasMessageContaining("ex_booking_no_overlap");
    }

    @Test
    void myBookingsNameTheSeriesWithNumberAndCountAndTheirOwnPin() {
        Room room = room("I-0.12 Besprechung");
        reserved(room, MAX, at(week(2), 10, 0), at(week(2), 11, 0));
        String token = token(LENA);
        long seriesId = create(token, weekly(room, 10, 11, 3), inBuildingOf(room)).getBody().path("series")
                .path("id").asLong();
        long single = reserved(room("I-1.10 Fokus"), LENA, at(week(1), 14, 0), at(week(1), 15, 0));

        JsonNode mine = call(HttpMethod.GET, "/api/v1/bookings/me?from=" + at(MONDAY, 0, 0), token, null, null)
                .getBody();

        List<String> refs = new ArrayList<>();
        mine.forEach(booking -> {
            if (booking.has("series")) {
                JsonNode ref = booking.path("series");
                refs.add(ref.path("id").asLong() + " " + ref.path("rhythm").asText() + " " + ref.path("number")
                        .asInt() + "/" + ref.path("count").asInt() + " " + ref.path("status").asText());
                assertThat(booking.path("access").path("code").asText()).matches("\\d{6}");
            } else {
                assertThat(booking.path("id").asLong()).isEqualTo(single);
            }
        });
        // Übersprungene zählen mit: Termin 3 von 3, obwohl Termin 2 fehlt
        assertThat(refs).containsExactly(seriesId + " WEEKLY 1/3 ACTIVE", seriesId + " WEEKLY 3/3 ACTIVE");

        long third = seriesRepository.findOccurrences(seriesId).get(1).getId();
        JsonNode one = call(HttpMethod.GET, "/api/v1/bookings/" + third, token, null, null).getBody();
        assertThat(one.path("series").path("number").asInt()).isEqualTo(3);
        // Die Verwaltung sieht die Serie in der Liste aller Buchungen
        JsonNode admin = call(HttpMethod.GET, "/api/v1/admin/bookings?room=" + room.getId() + "&from="
                + at(MONDAY, 0, 0), token(ADMIN), null, null).getBody();
        List<String> adminRows = new ArrayList<>();
        admin.path("content").forEach(row -> adminRows.add(row.path("id").asLong() + " "
                + row.path("seriesId").asText("-")));
        assertThat(adminRows).contains(third + " " + seriesId);
        assertThat(adminRows).anyMatch(row -> row.endsWith(" -"));
    }

    @Test
    void theLocationHeaderDecidesTheLeadTimeOfTheFirstOccurrence() {
        // Montag 08:30: von außerhalb des MCI-Netzes frühestens 09:00, im Netz von MCI I nach 2 Minuten Gehzeit
        Room room = room("I-0.12 Besprechung");
        Map<String, Object> body = request(room, at(MONDAY, 8, 30), at(MONDAY, 9, 30), "WEEKLY", MONDAY.plusWeeks(1));
        String token = token(LENA);

        JsonNode remote = preview(token, body, null).getBody().path("occurrences");
        assertThat(statuses(remote)).containsExactly("1 NOT_POSSIBLE LEAD_TIME", "2 FREE");
        assertThat(remote.get(0).path("message").asText())
                .isEqualTo("Nicht im MCI-Netz frühestens ab 09:00 buchbar (60 Minuten Vorlauf).");
        assertThat(remote.get(0).has("alternatives")).isFalse();
        assertThat(statuses(preview(token, body, inBuildingOf(room)).getBody().path("occurrences")))
                .containsExactly("1 FREE", "2 FREE");
    }

    @Test
    void anExpiredReservationOfSomeoneElseIsReleasedInsteadOfBlockingTheFirstOccurrence() {
        // Max hat heute 07:00 bis 09:00 reserviert und nicht eingecheckt (Frist 07:05 vorbei, Job noch nicht da)
        Room room = room("I-1.10 Fokus");
        long expired = reserved(room, MAX, at(MONDAY, 7, 0), at(MONDAY, 9, 0));
        Map<String, Object> body = request(room, at(MONDAY, 8, 30), at(MONDAY, 9, 30), "WEEKLY", MONDAY.plusWeeks(1));

        ResponseEntity<JsonNode> response = create(token(LENA), body, inBuildingOf(room));

        // Wie bei POST /bookings: frei, und die abgelaufene Reservierung wird dafür freigegeben (zählt als No-Show)
        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.CREATED);
        assertThat(response.getBody().path("skipped")).isEmpty();
        assertThat(jdbc.queryForObject("SELECT status FROM booking WHERE id = ?", String.class, expired))
                .isEqualTo("RELEASED");
    }

    @Test
    void timeChangeInSpringKeepsTheWallClockTimeOfTheFirstOccurrence() {
        // Montag, 15. März 2027; am 28. März beginnt die Sommerzeit
        clock.now = at(LocalDate.of(2027, 3, 15), 8, 0);
        Room room = room("I-0.12 Besprechung");
        Map<String, Object> body = request(room, at(LocalDate.of(2027, 3, 16), 10, 0),
                at(LocalDate.of(2027, 3, 16), 11, 0), "WEEKLY", LocalDate.of(2027, 3, 30));

        JsonNode series = create(token(LENA), body, inBuildingOf(room)).getBody().path("series");

        assertThat(times(series.path("occurrences"))).containsExactly(
                "2027-03-16T09:00:00Z/2027-03-16T10:00:00Z", "2027-03-23T09:00:00Z/2027-03-23T10:00:00Z",
                "2027-03-30T08:00:00Z/2027-03-30T09:00:00Z");
        assertThat(jdbc.queryForList("SELECT start_ts FROM booking WHERE series_id = ? ORDER BY start_ts",
                Timestamp.class, series.path("id").asLong())).extracting(Timestamp::toInstant)
                .containsExactly(Instant.parse("2027-03-16T09:00:00Z"), Instant.parse("2027-03-23T09:00:00Z"),
                        Instant.parse("2027-03-30T08:00:00Z"));
    }

    // ---------- 409 und der doppelte Klick ----------

    @Test
    void nothingFreeIsAConflictWithoutSeriesAndTheSameRequestAgainToo() {
        Room room = room("I-1.10 Fokus");
        String token = token(LENA);
        assertThat(create(token, weekly(room, 13, 14, 3), inBuildingOf(room)).getStatusCode())
                .isEqualTo(HttpStatus.CREATED);

        // Dieselbe Anfrage noch einmal: jeder Termin ist jetzt (von ihr selbst) belegt
        ResponseEntity<JsonNode> again = create(token, weekly(room, 13, 14, 3), inBuildingOf(room));

        assertThat(again.getStatusCode()).isEqualTo(HttpStatus.CONFLICT);
        JsonNode problem = again.getBody();
        assertThat(problem.path("title").asText()).isEqualTo("Kein Termin frei");
        assertThat(problem.path("detail").asText()).isEqualTo("Kein Termin der Serie ist frei. Es wurde nichts gebucht.");
        assertThat(problem.path("instance").asText()).isEqualTo(SERIES);
        assertThat(problem.path("code").asText()).isEqualTo("SERIES_NOTHING_FREE");
        assertThat(statuses(problem.path("occurrences"))).containsExactly("1 TAKEN ROOM_TAKEN", "2 TAKEN ROOM_TAKEN",
                "3 TAKEN ROOM_TAKEN");
        problem.path("occurrences").forEach(occurrence -> assertThat(occurrence.has("alternatives")).isFalse());
        assertThat(seriesCount()).isEqualTo(1);
        assertThat(occurrenceCount()).isEqualTo(3);
    }

    @Test
    void aDoubleClickCreatesOneSeries() throws Exception {
        Room room = room("I-2.01 Konferenz");
        String token = token(LENA);
        Map<String, Object> body = weekly(room, 15, 16, 4);
        ExecutorService executor = Executors.newFixedThreadPool(2);
        CountDownLatch go = new CountDownLatch(1);
        try {
            Callable<ResponseEntity<JsonNode>> click = () -> {
                go.await();
                return create(token, body, inBuildingOf(room));
            };
            Future<ResponseEntity<JsonNode>> first = executor.submit(click);
            Future<ResponseEntity<JsonNode>> second = executor.submit(click);
            go.countDown();

            // Der zweite Klick wartet an der Sperre der Person und findet danach jeden Termin (eigen) belegt: 409
            // SERIES_NOTHING_FREE, nicht ROOM_TAKEN vom Constraint (das hieße, er kam an den Sperren vorbei)
            List<String> outcomes = new ArrayList<>();
            JsonNode conflict = null;
            for (Future<ResponseEntity<JsonNode>> response : List.of(first, second)) {
                ResponseEntity<JsonNode> done = response.get(30, TimeUnit.SECONDS);
                outcomes.add(done.getStatusCode().value() + " " + done.getBody().path("code").asText(""));
                if (done.getStatusCode().value() == HttpStatus.CONFLICT.value()) {
                    conflict = done.getBody();
                }
            }
            assertThat(outcomes).containsExactlyInAnyOrder("201 ", "409 SERIES_NOTHING_FREE");
            assertThat(statuses(conflict.path("occurrences"))).containsExactly("1 TAKEN ROOM_TAKEN",
                    "2 TAKEN ROOM_TAKEN", "3 TAKEN ROOM_TAKEN", "4 TAKEN ROOM_TAKEN");
        } finally {
            executor.shutdownNow();
        }
        assertThat(seriesCount()).isEqualTo(1);
        assertThat(occurrenceCount()).isEqualTo(4);
    }

    @Test
    void twoPeopleWithOverlappingSeriesAtOnceBothGetASeries() throws Exception {
        // Lena dienstags 10 bis 11 in Woche 1 bis 6, Max 10:30 bis 11:30 in Woche 3 bis 8: Wochen 3 bis 6 überschneiden
        // sich. Wer die Sperre des Raums zuerst hat, bucht alles; der andere wartet, liest danach die Belegung und
        // überspringt die vier gemeinsamen Wochen, statt am Constraint mit 409 ROOM_TAKEN die ganze Serie zu verlieren
        Room room = room("I-1.04 Meeting");
        String lena = token(LENA);
        String max = token(MAX);
        Map<String, Object> lenaSeries = weekly(room, 10, 11, 6);
        Map<String, Object> maxSeries = request(room, at(week(3), 10, 30), at(week(3), 11, 30), "WEEKLY", week(8));

        for (int round = 1; round <= 3; round++) {
            ExecutorService executor = Executors.newFixedThreadPool(2);
            CountDownLatch go = new CountDownLatch(1);
            try {
                Future<ResponseEntity<JsonNode>> forLena = executor.submit(() -> {
                    go.await();
                    return create(lena, lenaSeries, inBuildingOf(room));
                });
                Future<ResponseEntity<JsonNode>> forMax = executor.submit(() -> {
                    go.await();
                    return create(max, maxSeries, inBuildingOf(room));
                });
                go.countDown();

                List<String> outcomes = new ArrayList<>();
                List<String> skipped = new ArrayList<>();
                for (Future<ResponseEntity<JsonNode>> response : List.of(forLena, forMax)) {
                    ResponseEntity<JsonNode> done = response.get(30, TimeUnit.SECONDS);
                    outcomes.add(done.getStatusCode().value() + " " + done.getBody().path("code").asText(""));
                    skipped.addAll(statuses(done.getBody().path("skipped")));
                }
                assertThat(outcomes).as("Runde " + round).containsExactly("201 ", "201 ");
                assertThat(skipped).as("Runde " + round).hasSize(4)
                        .allSatisfy(entry -> assertThat(entry).endsWith(" TAKEN ROOM_TAKEN"));
                assertThat(seriesCount()).isEqualTo(2);
                assertThat(occurrenceCount()).isEqualTo(6 + 6 - 4);
            } finally {
                executor.shutdownNow();
            }
            jdbc.update("DELETE FROM booking WHERE series_id IS NOT NULL");
            jdbc.update("DELETE FROM booking_series");
        }
    }

    @Test
    void aBookingPastTheLocksStillHitsTheConstraintAndNothingIsStored() throws Exception {
        Room room = room("I-1.10 Fokus");
        String token = token(LENA);
        TransactionTemplate transaction = new TransactionTemplate(transactionManager);
        CountDownLatch inserted = new CountDownLatch(1);
        CountDownLatch commit = new CountDownLatch(1);
        ExecutorService executor = Executors.newFixedThreadPool(2);
        try {
            // Eine Buchung an RoomBookingLock vorbei: eingefügt, aber noch nicht committet, also für die Prüfung
            // „belegt“ unsichtbar; der Constraint lässt das Einfügen des Termins darauf warten
            Future<?> intruder = executor.submit(() -> transaction.executeWithoutResult(status -> {
                jdbc.update("INSERT INTO booking (room_id, user_id, start_ts, end_ts, checkin_deadline) "
                        + "VALUES (?, ?, ?, ?, ?)", room.getId(), user(MAX).getId(),
                        Timestamp.from(at(week(2), 13, 0)), Timestamp.from(at(week(2), 14, 0)),
                        Timestamp.from(at(week(2), 13, 5)));
                inserted.countDown();
                try {
                    commit.await(30, TimeUnit.SECONDS);
                } catch (InterruptedException e) {
                    Thread.currentThread().interrupt();
                }
            }));
            assertThat(inserted.await(30, TimeUnit.SECONDS)).isTrue();
            Future<ResponseEntity<JsonNode>> series = executor.submit(
                    () -> create(token, weekly(room, 13, 14, 3), inBuildingOf(room)));
            waitUntilASessionWaitsForALock();
            commit.countDown();
            intruder.get(30, TimeUnit.SECONDS);

            ResponseEntity<JsonNode> response = series.get(30, TimeUnit.SECONDS);
            assertThat(response.getStatusCode()).isEqualTo(HttpStatus.CONFLICT);
            assertThat(response.getBody().path("code").asText()).isEqualTo("ROOM_TAKEN");
            assertThat(response.getBody().has("alternatives")).isFalse();
            assertThat(response.getBody().has("occurrences")).isFalse();
        } finally {
            commit.countDown();
            executor.shutdownNow();
            jdbc.update("DELETE FROM booking WHERE room_id = ? AND start_ts = ?", room.getId(),
                    Timestamp.from(at(week(2), 13, 0)));
        }
        // Auch Termin 1, der schon eingefügt war, ist zurückgerollt
        assertThat(seriesCount()).isZero();
        assertThat(occurrenceCount()).isZero();
    }

    private void waitUntilASessionWaitsForALock() throws InterruptedException {
        for (int i = 0; i < 300; i++) {
            Integer waiting = jdbc.queryForObject("SELECT count(*) FROM pg_stat_activity WHERE datname = "
                    + "current_database() AND wait_event_type = 'Lock'", Integer.class);
            if (waiting != null && waiting > 0) {
                return;
            }
            Thread.sleep(100);
        }
        throw new AssertionError("Das Anlegen wartet nicht am Constraint");
    }

    // ---------- Kriterium 2: Students ----------

    @Test
    void studentsMayNotPreviewOrCreateSeriesEvenInStudentRooms() {
        Room room = room("I-0.12 Besprechung");
        assertThat(room.isStudentBookable()).isTrue();
        String token = token(SARA);

        for (ResponseEntity<JsonNode> response : List.of(preview(token, weekly(room, 10, 11, 3), null),
                create(token, weekly(room, 10, 11, 3), null))) {
            assertThat(response.getStatusCode()).isEqualTo(HttpStatus.FORBIDDEN);
            assertThat(response.getBody().path("detail").asText())
                    .isEqualTo("Serienbuchungen sind für Studierende nicht möglich.");
        }
        assertThat(seriesCount()).isZero();
        // Eine einzelne Buchung im selben Raum geht für Sara weiter (Student-Flag)
        HttpHeaders headers = new HttpHeaders();
        headers.setBearerAuth(token);
        ResponseEntity<JsonNode> single = rest.exchange("/api/v1/bookings", HttpMethod.POST, new HttpEntity<>(Map.of(
                "roomId", room.getId(), "start", at(TUESDAY, 10, 0).toString(), "end", at(TUESDAY, 11, 0).toString()),
                headers), JsonNode.class);
        assertThat(single.getStatusCode()).isEqualTo(HttpStatus.CREATED);
        assertThat(single.getBody().has("seriesId")).isFalse();
        createdBookings.add(single.getBody().path("id").asLong());
    }

    @Test
    void adminsCreateSeriesForThemselvesAndUnknownRoomsAreNotFound() {
        Room room = room("I-2.01 Konferenz");
        String token = token(ADMIN);

        ResponseEntity<JsonNode> created = create(token, weekly(room, 8, 9, 2), inBuildingOf(room));
        assertThat(created.getStatusCode()).isEqualTo(HttpStatus.CREATED);
        assertThat(created.getBody().path("series").path("userName").asText()).isEqualTo("Admin Demo");

        Map<String, Object> unknown = weekly(room, 8, 9, 2);
        unknown.put("roomId", 999_999);
        ResponseEntity<JsonNode> missing = preview(token, unknown, null);
        assertThat(missing.getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);
        assertThat(missing.getBody().path("detail").asText()).isEqualTo("Raum 999999 existiert nicht.");
    }

    // ---------- Lesen und Stornieren ----------

    @Test
    void ownerAndAdministrationReadTheSeriesOthersDoNot() {
        Room room = room("I-1.04 Meeting");
        long id = create(token(LENA), weekly(room, 10, 11, 3), inBuildingOf(room)).getBody().path("series")
                .path("id").asLong();

        ResponseEntity<JsonNode> own = call(HttpMethod.GET, SERIES + "/" + id, token(LENA), null, null);
        assertThat(own.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(own.getBody().path("occurrences")).hasSize(3);
        assertThat(own.getBody().path("remaining").asInt()).isEqualTo(3);
        assertThat(call(HttpMethod.GET, SERIES + "/" + id, token(ADMIN), null, null).getStatusCode())
                .isEqualTo(HttpStatus.OK);
        ResponseEntity<JsonNode> other = call(HttpMethod.GET, SERIES + "/" + id, token(MAX), null, null);
        assertThat(other.getStatusCode()).isEqualTo(HttpStatus.FORBIDDEN);
        assertThat(other.getBody().path("detail").asText())
                .isEqualTo("Nur die buchende Person und die Verwaltung sehen diese Serie.");
        assertThat(call(HttpMethod.GET, SERIES + "/" + (id + 1000), token(LENA), null, null).getBody()
                .path("detail").asText()).isEqualTo("Serie " + (id + 1000) + " existiert nicht.");
    }

    @Test
    void cancellingFromAnOccurrenceThenTheRestEndsTheSeriesAndIsIdempotent() {
        Room room = room("I-1.04 Meeting");
        String token = token(LENA);
        JsonNode created = create(token, weekly(room, 10, 11, 4), inBuildingOf(room)).getBody().path("series");
        long id = created.path("id").asLong();
        List<Long> ids = new ArrayList<>();
        created.path("occurrences").forEach(occurrence -> ids.add(occurrence.path("bookingId").asLong()));

        ResponseEntity<JsonNode> other = call(HttpMethod.DELETE, SERIES + "/" + id, token(MAX), null, null);
        assertThat(other.getStatusCode()).isEqualTo(HttpStatus.FORBIDDEN);
        assertThat(other.getBody().path("detail").asText()).isEqualTo("Nur eigene Serien können storniert werden.");

        // Diesen und alle folgenden: ab Termin 3
        JsonNode fromThird = call(HttpMethod.DELETE, SERIES + "/" + id + "?from=" + at(week(3), 10, 0), token, null,
                null).getBody();
        assertThat(fromThird.path("cancelledBookingIds")).extracting(JsonNode::asLong)
                .containsExactly(ids.get(2), ids.get(3));
        assertThat(fromThird.path("series").path("status").asText()).isEqualTo("ACTIVE");
        assertThat(fromThird.path("series").path("remaining").asInt()).isEqualTo(2);
        assertThat(jdbc.queryForList("SELECT status || ' ' || door_pin_valid FROM booking WHERE series_id = ? "
                + "ORDER BY start_ts", String.class, id))
                .containsExactly("RESERVED true", "RESERVED true", "CANCELLED false", "CANCELLED false");

        // Ganze Serie: der Rest, danach ist sie storniert
        JsonNode rest = call(HttpMethod.DELETE, SERIES + "/" + id, token, null, null).getBody();
        assertThat(rest.path("cancelledBookingIds")).extracting(JsonNode::asLong)
                .containsExactly(ids.get(0), ids.get(1));
        assertThat(rest.path("series").path("status").asText()).isEqualTo("CANCELLED");
        assertThat(rest.path("series").path("endedAt").asText()).isEqualTo(NOW.toString());
        assertThat(rest.path("series").path("remaining").asInt()).isZero();

        // Ein zweiter Klick: nichts mehr zu tun, kein Fehler
        ResponseEntity<JsonNode> again = call(HttpMethod.DELETE, SERIES + "/" + id, token, null, null);
        assertThat(again.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(again.getBody().path("cancelledBookingIds")).isEmpty();
        assertThat(again.getBody().path("series").path("status").asText()).isEqualTo("CANCELLED");
        // Die eigene Stornierung bekommt keinen Hinweis, weder je Termin noch für die Serie
        assertThat(jdbc.queryForObject("SELECT count(*) FROM notification", Integer.class)).isZero();
    }

    @Test
    void cancellingOneOccurrenceKeepsTheSeriesActive() {
        Room room = room("I-1.04 Meeting");
        String token = token(LENA);
        JsonNode created = create(token, weekly(room, 10, 11, 2), inBuildingOf(room)).getBody().path("series");
        long first = created.path("occurrences").get(0).path("bookingId").asLong();
        long last = created.path("occurrences").get(1).path("bookingId").asLong();

        assertThat(call(HttpMethod.DELETE, "/api/v1/bookings/" + first, token, null, null).getStatusCode())
                .isEqualTo(HttpStatus.NO_CONTENT);
        assertThat(call(HttpMethod.DELETE, "/api/v1/bookings/" + last, token, null, null).getStatusCode())
                .isEqualTo(HttpStatus.NO_CONTENT);

        // Einzeln storniert: Die Serie bleibt ACTIVE, nur ohne aktive Termine
        JsonNode series = call(HttpMethod.GET, SERIES + "/" + created.path("id").asLong(), token, null, null)
                .getBody();
        assertThat(series.path("status").asText()).isEqualTo("ACTIVE");
        assertThat(series.path("remaining").asInt()).isZero();
    }

    @Test
    void theAdministrationCancellingSomeoneElsesSeriesNotifiesThePersonOnce() {
        Room room = room("I-1.04 Meeting");
        JsonNode created = create(token(LENA), weekly(room, 10, 11, 3), inBuildingOf(room)).getBody()
                .path("series");

        JsonNode cancelled = call(HttpMethod.DELETE, SERIES + "/" + created.path("id").asLong(), token(ADMIN), null,
                null).getBody();

        assertThat(cancelled.path("cancelledBookingIds")).hasSize(3);
        assertThat(cancelled.path("series").path("status").asText()).isEqualTo("CANCELLED");
        List<Map<String, Object>> notices = jdbc.queryForList("SELECT user_id, booking_id, kind, title, body, url "
                + "FROM notification");
        assertThat(notices).hasSize(1);
        Map<String, Object> notice = notices.get(0);
        assertThat(notice.get("user_id")).isEqualTo(user(LENA).getId());
        assertThat(notice.get("booking_id")).isNull();
        assertThat(notice.get("kind")).isEqualTo("SERIES_CANCELLED");
        assertThat(notice.get("title")).isEqualTo("Serie storniert");
        assertThat(notice.get("body")).isEqualTo("Die Verwaltung hat deine Serie in I-1.04 Meeting (dienstags, "
                + "10:00–11:00) ab " + NOTICE_DAY.format(TUESDAY) + " storniert (3 Termine).");
        assertThat(notice.get("url")).isEqualTo("/buchungen?ansicht=vergangen");
    }

    // ---------- Dauer ----------

    @Test
    void sixteenOccurrencesAreBookedWellWithinASecond() {
        Room room = room("I-2.01 Konferenz");
        String token = token(LENA);
        // Einmal warm laufen lassen (Klassen laden, Verbindungen, Abfragepläne), dann wieder weg
        long warm = create(token, weekly(room, 17, 18, 2), inBuildingOf(room)).getBody().path("series").path("id")
                .asLong();
        call(HttpMethod.DELETE, SERIES + "/" + warm, token, null, null);

        LocalDate latest = TUESDAY.plusDays(111);
        Map<String, Object> body = request(room, at(TUESDAY, 9, 0), at(TUESDAY, 11, 0), "WEEKLY", latest);
        long previewStarted = System.nanoTime();
        ResponseEntity<JsonNode> preview = preview(token, body, inBuildingOf(room));
        long previewMillis = (System.nanoTime() - previewStarted) / 1_000_000;
        long started = System.nanoTime();
        ResponseEntity<JsonNode> response = create(token, body, inBuildingOf(room));
        long millis = (System.nanoTime() - started) / 1_000_000;
        log.info("Serie mit 16 Terminen: Vorschau {} ms, Anlegen {} ms", previewMillis, millis);

        assertThat(preview.getBody().path("occurrences")).hasSize(16);
        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.CREATED);
        assertThat(response.getBody().path("skipped")).isEmpty();
        assertThat(jdbc.queryForObject("SELECT count(*) FROM booking WHERE series_id = ? AND door_pin_valid",
                Integer.class, response.getBody().path("series").path("id").asLong())).isEqualTo(16);
        assertThat(millis).as("Anlegen in ms").isLessThan(1000);
    }
}
