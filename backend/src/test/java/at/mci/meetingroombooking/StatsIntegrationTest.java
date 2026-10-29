package at.mci.meetingroombooking;

import static org.assertj.core.api.Assertions.assertThat;

import at.mci.meetingroombooking.identity.LoginResponse;
import at.mci.meetingroombooking.identity.Role;
import at.mci.meetingroombooking.identity.User;
import at.mci.meetingroombooking.identity.UserRepository;
import com.fasterxml.jackson.databind.JsonNode;
import java.nio.charset.StandardCharsets;
import java.sql.Timestamp;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.test.web.client.TestRestTemplate;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.context.annotation.Primary;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;

/**
 * INT-39: Statistik-API und CSV-Export. Die Testdaten sind so gewählt, dass sich jede Zahl von Hand nachrechnen
 * lässt (Rechnung in den Kommentaren); Buchungen und Status-Events schreibt der Test direkt per SQL.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@Import({TestcontainersConfiguration.class, StatsIntegrationTest.Config.class})
class StatsIntegrationTest {

    private static final String PASSWORD = "geheim123";
    private static final ZoneId VIENNA = ZoneId.of("Europe/Vienna");
    private static final LocalDate MONDAY = LocalDate.of(2026, 10, 12);
    private static final LocalDate TUESDAY = MONDAY.plusDays(1);
    private static final LocalDate WEDNESDAY = MONDAY.plusDays(2);
    /** Mittwoch 18:00 Ortszeit: Montag und Dienstag liegen ganz in der Vergangenheit. */
    private static final Instant NOW = WEDNESDAY.atTime(18, 0).atZone(VIENNA).toInstant();

    @TestConfiguration(proxyBeanMethods = false)
    static class Config {

        @Bean
        @Primary
        Clock statsClock() {
            return Clock.fixed(NOW, ZoneOffset.UTC);
        }
    }

    @Autowired TestRestTemplate rest;
    @Autowired JdbcTemplate jdbc;
    @Autowired UserRepository users;
    @Autowired PasswordEncoder passwordEncoder;

    private User uwe;
    private long buildingA;
    private long r1;
    private long r2;
    private long r3;
    private long r5;

    @BeforeEach
    void setUp() {
        clearDatabase();
        String hash = passwordEncoder.encode(PASSWORD);
        uwe = users.save(new User("Uwe User", "uwe@test.local", hash, Role.USER));
        users.save(new User("Anna Admin", "anna@test.local", hash, Role.ADMIN));
    }

    @AfterEach
    void tearDown() {
        clearDatabase();
    }

    private void clearDatabase() {
        jdbc.execute("TRUNCATE room_state_event, device_event, room_device_state, booking, opening_hours, room, "
                + "floor, building, app_user RESTART IDENTITY CASCADE");
    }

    /**
     * Gebäude A (Mo–Fr 08–18): R1, R2 (Montag nur 08–12) und R6 (deaktiviert, ohne Buchungen). Gebäude B (Mo–Fr
     * 08–18): R3. Gebäude C ohne Öffnungszeiten: R5. Öffnungsstunden Mo+Di: R1 20, R2 14, R3 20, R5 0.
     */
    private void scenario() {
        buildingA = building("A");
        long buildingB = building("B");
        long buildingC = building("C");
        for (long building : List.of(buildingA, buildingB)) {
            for (int weekday = 1; weekday <= 5; weekday++) {
                jdbc.update("INSERT INTO opening_hours (building_id, weekday, open_time, close_time) "
                        + "VALUES (?, ?, '08:00', '18:00')", building, weekday);
            }
        }
        long floorA = floor(buildingA);
        r1 = room(floorA, "R1", true);
        r2 = room(floorA, "R2", true);
        room(floorA, "R6", false);
        r3 = room(floor(buildingB), "R3", true);
        r5 = room(floor(buildingC), "R5", true);
        jdbc.update("INSERT INTO opening_hours (room_id, weekday, open_time, close_time) VALUES (?, 1, '08:00', '12:00')",
                r2);

        // R1: belegt Mo 09:02–11:00 (1 h 58 min) und Di 17:00–18:00 in der Öffnungszeit → 2,9667 h / 20 h = 14,8 %
        booking(r1, at(MONDAY, 9, 0), at(MONDAY, 11, 0), "COMPLETED", at(MONDAY, 9, 2));
        event(r1, "RESERVED", at(MONDAY, 9, 0));
        event(r1, "OCCUPIED", at(MONDAY, 9, 2));
        event(r1, "FREE", at(MONDAY, 11, 0));
        booking(r1, at(MONDAY, 13, 0), at(MONDAY, 14, 0), "RELEASED", null);
        event(r1, "RESERVED", at(MONDAY, 13, 0));
        event(r1, "FREE", at(MONDAY, 13, 5));
        booking(r1, at(TUESDAY, 10, 0), at(TUESDAY, 12, 0), "CANCELLED", null);
        booking(r1, at(TUESDAY, 17, 0), at(TUESDAY, 19, 0), "COMPLETED", at(TUESDAY, 17, 0));
        event(r1, "OCCUPIED", at(TUESDAY, 17, 0));
        event(r1, "FREE", at(TUESDAY, 19, 0));

        // R2: belegt Mo 11:00–12:00 in der Öffnungszeit (Raum schließt montags um 12) → 1 h / 14 h = 7,1 %;
        // dazu eine Reservierung, deren Frist abgelaufen ist, ohne dass der Freigabe-Job lief (No-Show)
        booking(r2, at(MONDAY, 11, 0), at(MONDAY, 13, 0), "COMPLETED", at(MONDAY, 11, 0));
        event(r2, "OCCUPIED", at(MONDAY, 11, 0));
        event(r2, "FREE", at(MONDAY, 13, 0));
        booking(r2, at(TUESDAY, 8, 0), at(TUESDAY, 9, 0), "RESERVED", null);

        // R3: belegt seit Sonntag 22:00 bis Montag 08:30 → 0,5 h / 20 h = 2,5 %; Beginn vor dem Zeitraum, zählt
        // nicht als Buchung. Am Mittwoch (nach dem Zeitraum) eine weitere Buchung, die nirgends zählt.
        booking(r3, at(MONDAY.minusDays(1), 22, 0), at(MONDAY, 8, 30), "COMPLETED", at(MONDAY.minusDays(1), 22, 0));
        event(r3, "OCCUPIED", at(MONDAY.minusDays(1), 22, 0));
        event(r3, "FREE", at(MONDAY, 8, 30));
        booking(r3, at(WEDNESDAY, 9, 0), at(WEDNESDAY, 10, 0), "COMPLETED", at(WEDNESDAY, 9, 0));
        event(r3, "OCCUPIED", at(WEDNESDAY, 9, 0));
        event(r3, "FREE", at(WEDNESDAY, 10, 0));
    }

    // ---------- Kennzahlen ----------

    @Test
    void summaryRoomsAndTopFlopForAllBuildings() {
        scenario();
        JsonNode body = stats("from=" + MONDAY + "&to=" + TUESDAY).getBody();

        assertThat(body.get("from").asText()).isEqualTo(MONDAY.atStartOfDay(VIENNA).toInstant().toString());
        assertThat(body.get("to").asText()).isEqualTo(WEDNESDAY.atStartOfDay(VIENNA).toInstant().toString());

        JsonNode summary = body.get("summary");
        assertThat(summary.get("rooms").asInt()).isEqualTo(4); // R1, R2, R3, R5; R6 ist deaktiviert ohne Buchungen
        assertThat(summary.get("bookings").asLong()).isEqualTo(5); // R1: 3 (ohne Storno), R2: 2
        assertThat(summary.get("bookedHours").asDouble()).isEqualTo(8.0); // 2 + 1 + 2 + 2 + 1
        assertThat(summary.get("averageDurationMinutes").asDouble()).isEqualTo(96.0); // 480 min / 5
        assertThat(summary.get("noShows").asLong()).isEqualTo(2);
        assertThat(summary.get("decided").asLong()).isEqualTo(5);
        assertThat(summary.get("ghostRatePercent").asDouble()).isEqualTo(40.0);
        assertThat(summary.get("openHours").asDouble()).isEqualTo(54.0);
        assertThat(summary.get("occupiedHours").asDouble()).isEqualTo(4.47); // 2,9667 + 1 + 0,5
        assertThat(summary.get("utilizationPercent").asDouble()).isEqualTo(8.3); // 4,4667 / 54
        // gebucht in der Öffnungszeit: R1 2 + 1 + 1, R2 1 + 1, R3 0,5 = 6,5 h / 54 h
        assertThat(summary.get("bookedPercent").asDouble()).isEqualTo(12.0);

        JsonNode rooms = body.get("rooms");
        assertThat(names(rooms)).containsExactly("R1", "R2", "R3", "R5");
        JsonNode room1 = rooms.get(0);
        assertThat(room1.get("openHours").asDouble()).isEqualTo(20.0);
        assertThat(room1.get("occupiedHours").asDouble()).isEqualTo(2.97);
        assertThat(room1.get("utilizationPercent").asDouble()).isEqualTo(14.8);
        assertThat(room1.get("bookedPercent").asDouble()).isEqualTo(20.0);
        assertThat(room1.get("bookings").asLong()).isEqualTo(3);
        assertThat(room1.get("bookedHours").asDouble()).isEqualTo(5.0);
        assertThat(room1.get("ghostRatePercent").asDouble()).isEqualTo(33.3);
        JsonNode room2 = rooms.get(1);
        assertThat(room2.get("openHours").asDouble()).isEqualTo(14.0);
        assertThat(room2.get("utilizationPercent").asDouble()).isEqualTo(7.1);
        assertThat(room2.get("noShows").asLong()).isEqualTo(1);
        assertThat(room2.get("ghostRatePercent").asDouble()).isEqualTo(50.0);
        JsonNode room3 = rooms.get(2);
        assertThat(room3.get("utilizationPercent").asDouble()).isEqualTo(2.5);
        assertThat(room3.get("bookings").asLong()).isZero();
        assertThat(room3.get("ghostRatePercent").isNull()).isTrue();
        JsonNode room5 = rooms.get(3);
        assertThat(room5.get("openHours").asDouble()).isZero();
        assertThat(room5.get("utilizationPercent").isNull()).isTrue();

        // R5 ohne Öffnungszeit hat keine Auslastung und fehlt in der Rangliste
        assertThat(names(body.get("top"))).containsExactly("R1", "R2", "R3");
        assertThat(names(body.get("flop"))).containsExactly("R3", "R2", "R1");
    }

    @Test
    void buildingFilterLimitsRooms() {
        scenario();
        JsonNode body = stats("from=" + MONDAY + "&to=" + TUESDAY + "&building=" + buildingA).getBody();

        assertThat(body.get("buildingName").asText()).isEqualTo("A");
        assertThat(names(body.get("rooms"))).containsExactly("R1", "R2");
        assertThat(body.at("/summary/bookings").asLong()).isEqualTo(5);
        assertThat(body.at("/summary/openHours").asDouble()).isEqualTo(34.0);
    }

    @Test
    void deactivatedRoomWithBookingsInPeriodStaysInStatistics() {
        scenario();
        jdbc.update("UPDATE room SET active = false WHERE id = ?", r1);

        JsonNode rooms = stats("from=" + MONDAY + "&to=" + TUESDAY).getBody().get("rooms");

        assertThat(names(rooms)).containsExactly("R1", "R2", "R3", "R5");
        assertThat(rooms.get(0).get("active").asBoolean()).isFalse();
    }

    @Test
    void seriesPerDayAndPerWeek() {
        scenario();
        JsonNode days = stats("from=" + MONDAY + "&to=" + TUESDAY + "&granularity=day").getBody().get("series");
        assertThat(days).hasSize(2);
        assertThat(days.get(0).get("start").asText()).isEqualTo(MONDAY.toString());
        assertThat(days.get(0).get("bookings").asLong()).isEqualTo(3); // R1 09:00, R1 13:00, R2 11:00
        assertThat(days.get(0).get("bookedHours").asDouble()).isEqualTo(5.0);
        assertThat(days.get(1).get("bookings").asLong()).isEqualTo(2); // R1 17:00, R2 08:00
        assertThat(days.get(1).get("bookedHours").asDouble()).isEqualTo(3.0);

        JsonNode weeks = stats("from=" + TUESDAY + "&to=" + TUESDAY + "&granularity=WEEK").getBody().get("series");
        assertThat(weeks).hasSize(1);
        assertThat(weeks.get(0).get("start").asText()).isEqualTo(MONDAY.toString()); // Woche beginnt am Montag
        assertThat(weeks.get(0).get("bookings").asLong()).isEqualTo(2);

        JsonNode months = stats("from=" + MONDAY + "&to=" + TUESDAY + "&granularity=month").getBody().get("series");
        assertThat(months).hasSize(1);
        assertThat(months.get(0).get("start").asText()).isEqualTo("2026-10-01");
        assertThat(months.get(0).get("bookings").asLong()).isEqualTo(5);
    }

    @Test
    void heatmapCountsOccupiedTimePerWeekdayAndLocalHour() {
        scenario();
        JsonNode heatmap = stats("from=" + MONDAY + "&to=" + TUESDAY).getBody().get("heatmap");

        assertThat(heatmap).hasSize(7 * 24);
        assertThat(cell(heatmap, 1, 0)).isEqualTo(1.0); // R3 über Nacht
        assertThat(cell(heatmap, 1, 8)).isEqualTo(0.5); // R3 bis 08:30
        assertThat(cell(heatmap, 1, 9)).isEqualTo(0.97); // R1 ab 09:02
        assertThat(cell(heatmap, 1, 10)).isEqualTo(1.0);
        assertThat(cell(heatmap, 1, 11)).isEqualTo(1.0); // R2
        assertThat(cell(heatmap, 1, 13)).isEqualTo(0.0); // R1 nur reserviert, nie belegt
        assertThat(cell(heatmap, 2, 18)).isEqualTo(1.0); // R1 nach Schließung, zählt bei Stoßzeiten mit
        assertThat(cell(heatmap, 3, 9)).isEqualTo(0.0); // Mittwoch liegt außerhalb des Zeitraums
        JsonNode monday0 = heatmap.get(0);
        assertThat(monday0.get("averageOccupiedRooms").asDouble()).isEqualTo(1.0); // ein Montag im Zeitraum
    }

    @Test
    void periodEndsNowAndDefaultsToLast30Days() {
        scenario();
        JsonNode today = stats("from=" + WEDNESDAY + "&to=" + WEDNESDAY).getBody();
        assertThat(today.get("to").asText()).isEqualTo(NOW.toString());
        assertThat(today.at("/summary/bookings").asLong()).isEqualTo(1); // R3 Mittwoch 09:00
        assertThat(today.at("/summary/openHours").asDouble()).isEqualTo(30.0); // R1, R2, R3 je 08–18, bis jetzt

        // eine künftige Buchung (heute 19:00) liegt nach „jetzt“ und zählt nicht
        booking(r3, at(WEDNESDAY, 19, 0), at(WEDNESDAY, 20, 0), "RESERVED", null);
        assertThat(stats("from=" + WEDNESDAY + "&to=" + WEDNESDAY).getBody().at("/summary/bookings").asLong())
                .isEqualTo(1);

        JsonNode defaults = stats("").getBody();
        assertThat(defaults.get("toDate").asText()).isEqualTo(WEDNESDAY.toString());
        assertThat(defaults.get("fromDate").asText()).isEqualTo(WEDNESDAY.minusDays(29).toString());
        assertThat(defaults.get("granularity").asText()).isEqualTo("DAY");
    }

    // ---------- Rechte und Fehler ----------

    @Test
    void onlyAdminsSeeStatistics() {
        assertThat(call("/api/v1/admin/stats", null).getStatusCode()).isEqualTo(HttpStatus.UNAUTHORIZED);
        assertThat(call("/api/v1/admin/stats", tokenFor("uwe@test.local")).getStatusCode())
                .isEqualTo(HttpStatus.FORBIDDEN);
        assertThat(call("/api/v1/admin/stats/export.csv", tokenFor("uwe@test.local")).getStatusCode())
                .isEqualTo(HttpStatus.FORBIDDEN);
        assertThat(call("/api/v1/admin/stats", tokenFor("anna@test.local")).getStatusCode()).isEqualTo(HttpStatus.OK);
    }

    @Test
    void invalidParametersGive400AndUnknownBuilding404() {
        assertBadRequest("granularity=year", "granularity");
        assertBadRequest("from=" + TUESDAY + "&to=" + MONDAY, "to");
        assertBadRequest("from=" + WEDNESDAY.plusDays(1) + "&to=" + WEDNESDAY.plusDays(2), "from");
        assertBadRequest("from=" + WEDNESDAY.minusDays(366) + "&to=" + WEDNESDAY, "to");
        assertThat(stats("from=" + WEDNESDAY.minusDays(365) + "&to=" + WEDNESDAY).getStatusCode())
                .isEqualTo(HttpStatus.OK);
        assertThat(stats("from=kein-datum").getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(stats("building=999").getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);
    }

    // ---------- CSV ----------

    @Test
    void csvExportContainsTheSameNumbersForExcel() {
        scenario();
        jdbc.update("UPDATE room SET name = '=SUMME(A1)' WHERE id = ?", r5);
        HttpHeaders headers = new HttpHeaders();
        headers.setBearerAuth(tokenFor("anna@test.local"));
        ResponseEntity<byte[]> response = rest.exchange(
                "/api/v1/admin/stats/export.csv?from=" + MONDAY + "&to=" + TUESDAY + "&granularity=week",
                HttpMethod.GET, new HttpEntity<>(headers), byte[].class);

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(response.getHeaders().getContentType().toString()).isEqualTo("text/csv;charset=UTF-8");
        assertThat(response.getHeaders().getContentDisposition().getFilename())
                .isEqualTo("statistik_2026-10-12_2026-10-13.csv");
        String csv = new String(response.getBody(), StandardCharsets.UTF_8);
        assertThat(csv).startsWith("﻿Statistik Meetingräume\r\n");
        List<String> lines = Arrays.asList(csv.substring(1).split("\r\n", -1));
        assertThat(lines).contains("Von;2026-10-12;Bis;2026-10-13;Zeiteinheit;Woche;Gebäude;alle",
                "Buchungen (ohne Stornos);5",
                "Ghost-Rate %;40",
                "Auslastung %;8,3",
                "Ø Buchungsdauer (Minuten);96",
                "1;R1;A;6;ja;20;2,97;14,8;20;3;5;1;3;33,3",
                "5;'=SUMME(A1);C;6;ja;0;0;;;0;0;0;0;",
                "2026-10-12;5;8",
                "Montag;09:00;0,97;0,97");
        assertThat(lines.indexOf("Top 5 (höchste Auslastung)")).isLessThan(lines.indexOf("Flop 5 (niedrigste Auslastung)"));
    }

    // ---------- Lasttest ----------

    /**
     * Abnahmekriterium: unter 500 ms bei 10.000 Buchungen. 50 Räume in zwei Gebäuden, je 200 Buchungen über
     * 300 Tage (10 % No-Show, 10 % storniert, sonst eingecheckt) mit passenden Status-Events; abgefragt wird ein
     * ganzes Jahr. Gemessen wird die HTTP-Antwort nach zwei Aufwärmläufen (Median aus fünf).
     */
    @Test
    void answersWithin500msFor10000Bookings() {
        LocalDate firstDay = WEDNESDAY.minusDays(364);
        generateBookings(firstDay, 50, 200);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM booking", Long.class)).isEqualTo(10_000);
        String token = tokenFor("anna@test.local");
        String url = "/api/v1/admin/stats?from=" + firstDay + "&to=" + WEDNESDAY + "&granularity=week";

        for (int i = 0; i < 2; i++) {
            assertThat(call(url, token).getStatusCode()).isEqualTo(HttpStatus.OK);
        }
        List<Long> millis = new ArrayList<>();
        JsonNode body = null;
        for (int i = 0; i < 5; i++) {
            long start = System.nanoTime();
            ResponseEntity<JsonNode> response = call(url, token);
            millis.add((System.nanoTime() - start) / 1_000_000);
            assertThat(response.getStatusCode()).isEqualTo(HttpStatus.OK);
            body = response.getBody();
        }
        millis.sort(null);
        System.out.println("INT-39 Statistik, 10.000 Buchungen, Antwortzeiten in ms: " + millis);

        assertThat(body.at("/summary/rooms").asInt()).isEqualTo(50);
        assertThat(body.at("/summary/bookings").asLong()).isEqualTo(9_000); // ohne die 1.000 Stornos
        assertThat(body.at("/summary/ghostRatePercent").asDouble()).isEqualTo(11.1); // 1.000 / 9.000
        assertThat(millis.get(2)).as("Median der Antwortzeit in ms").isLessThan(500);
    }

    private void generateBookings(LocalDate firstDay, int roomCount, int perRoom) {
        long buildingX = building("X");
        long buildingY = building("Y");
        for (long building : List.of(buildingX, buildingY)) {
            for (int weekday = 1; weekday <= 6; weekday++) {
                jdbc.update("INSERT INTO opening_hours (building_id, weekday, open_time, close_time) "
                        + "VALUES (?, ?, '07:00', '21:00')", building, weekday);
            }
        }
        long floorX = floor(buildingX);
        long floorY = floor(buildingY);
        for (int i = 0; i < roomCount; i++) {
            room(i % 2 == 0 ? floorX : floorY, "Raum " + i, true);
        }
        // je Raum: Buchung i am Tag (i / 2) * 3 nach firstDay, abwechselnd 09:00–11:00 und 14:00–15:30
        jdbc.update("""
                INSERT INTO booking (room_id, user_id, start_ts, end_ts, status, checkin_deadline, checked_in_at,
                                     checkin_source)
                SELECT r.id, ?, s.start_ts, s.start_ts + s.duration, st.status, s.start_ts + interval '5 minutes',
                       CASE WHEN st.status = 'COMPLETED' THEN s.start_ts + interval '2 minutes' END,
                       CASE WHEN st.status = 'COMPLETED' THEN 'APP' END
                FROM (SELECT id, row_number() OVER (ORDER BY id) AS rn FROM room) r
                CROSS JOIN generate_series(0, ? - 1) AS i
                CROSS JOIN LATERAL (
                    SELECT ((CAST(? AS date) + (i / 2) * 3)
                               + CASE WHEN i % 2 = 0 THEN time '09:00' ELSE time '14:00' END)
                               AT TIME ZONE 'Europe/Vienna' AS start_ts,
                           CASE WHEN i % 2 = 0 THEN interval '2 hours' ELSE interval '90 minutes' END AS duration) s
                CROSS JOIN LATERAL (
                    SELECT CASE (r.rn + i) % 10 WHEN 0 THEN 'RELEASED' WHEN 1 THEN 'CANCELLED'
                                                ELSE 'COMPLETED' END AS status) st
                """, uwe.getId(), perRoom, firstDay.toString());
        jdbc.update("""
                INSERT INTO room_state_event (room_id, state, cause, at)
                SELECT room_id, 'RESERVED', 'BOOKING_STARTED', start_ts FROM booking WHERE status <> 'CANCELLED'
                UNION ALL
                SELECT room_id, 'OCCUPIED', 'CHECKED_IN', checked_in_at FROM booking WHERE status = 'COMPLETED'
                UNION ALL
                SELECT room_id, 'FREE', 'BOOKING_ENDED', end_ts FROM booking WHERE status = 'COMPLETED'
                UNION ALL
                SELECT room_id, 'FREE', 'RELEASED', checkin_deadline FROM booking WHERE status = 'RELEASED'
                """);
        jdbc.execute("ANALYZE");
    }

    // ---------- Hilfen ----------

    private static Instant at(LocalDate day, int hour, int minute) {
        return day.atTime(hour, minute).atZone(VIENNA).toInstant();
    }

    private long building(String name) {
        return jdbc.queryForObject("INSERT INTO building (name) VALUES (?) RETURNING id", Long.class, name);
    }

    private long floor(long buildingId) {
        return jdbc.queryForObject("INSERT INTO floor (building_id, level) VALUES (?, 1) RETURNING id", Long.class,
                buildingId);
    }

    private long room(long floorId, String name, boolean active) {
        return jdbc.queryForObject("INSERT INTO room (floor_id, name, seats, active) VALUES (?, ?, 6, ?) RETURNING id",
                Long.class, floorId, name, active);
    }

    private void booking(long roomId, Instant start, Instant end, String status, Instant checkedInAt) {
        jdbc.update("INSERT INTO booking (room_id, user_id, start_ts, end_ts, status, checkin_deadline, checked_in_at, "
                        + "checkin_source) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
                roomId, uwe.getId(), Timestamp.from(start), Timestamp.from(end), status,
                Timestamp.from(start.plusSeconds(300)), checkedInAt == null ? null : Timestamp.from(checkedInAt),
                checkedInAt == null ? null : "APP");
    }

    private void event(long roomId, String state, Instant at) {
        jdbc.update("INSERT INTO room_state_event (room_id, state, cause, at) VALUES (?, ?, 'TEST', ?)", roomId, state,
                Timestamp.from(at));
    }

    private String tokenFor(String email) {
        return rest.postForEntity("/api/v1/auth/login", Map.of("email", email, "password", PASSWORD),
                LoginResponse.class).getBody().accessToken();
    }

    private ResponseEntity<JsonNode> call(String url, String token) {
        HttpHeaders headers = new HttpHeaders();
        if (token != null) {
            headers.setBearerAuth(token);
        }
        return rest.exchange(url, HttpMethod.GET, new HttpEntity<>(headers), JsonNode.class);
    }

    private ResponseEntity<JsonNode> stats(String query) {
        return call("/api/v1/admin/stats?" + query, tokenFor("anna@test.local"));
    }

    private void assertBadRequest(String query, String field) {
        ResponseEntity<JsonNode> response = stats(query);
        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(response.getBody().path("errors").has(field)).as(query).isTrue();
    }

    private static List<String> names(JsonNode rooms) {
        List<String> result = new ArrayList<>();
        rooms.forEach(room -> result.add(room.get("roomName").asText()));
        return result;
    }

    private static double cell(JsonNode heatmap, int weekday, int hour) {
        return heatmap.get((weekday - 1) * 24 + hour).get("occupiedHours").asDouble();
    }
}
