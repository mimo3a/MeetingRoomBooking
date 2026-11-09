package at.mci.meetingroombooking;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.head;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import at.mci.meetingroombooking.booking.Booking;
import at.mci.meetingroombooking.booking.BookingAlternativesService;
import at.mci.meetingroombooking.booking.BookingCalendar;
import at.mci.meetingroombooking.booking.BookingController;
import at.mci.meetingroombooking.booking.BookingListService;
import at.mci.meetingroombooking.booking.BookingRepository;
import at.mci.meetingroombooking.booking.BookingService;
import at.mci.meetingroombooking.booking.BookingStatus;
import at.mci.meetingroombooking.booking.CalendarController;
import at.mci.meetingroombooking.booking.CalendarFeed;
import at.mci.meetingroombooking.booking.CalendarFeedRepository;
import at.mci.meetingroombooking.booking.CalendarFeedService;
import at.mci.meetingroombooking.booking.CalendarProperties;
import at.mci.meetingroombooking.booking.CheckInService;
import at.mci.meetingroombooking.booking.MyBookingResponse;
import at.mci.meetingroombooking.config.JwtConfig;
import at.mci.meetingroombooking.config.SecurityConfig;
import at.mci.meetingroombooking.facility.AccessType;
import at.mci.meetingroombooking.facility.Building;
import at.mci.meetingroombooking.facility.Floor;
import at.mci.meetingroombooking.facility.Room;
import at.mci.meetingroombooking.identity.AccountLookup;
import at.mci.meetingroombooking.identity.AccountTokenValidator;
import at.mci.meetingroombooking.identity.JwtProperties;
import at.mci.meetingroombooking.identity.Role;
import at.mci.meetingroombooking.identity.User;
import at.mci.meetingroombooking.identity.UserRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.net.URI;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Objects;
import java.util.Optional;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.RequestPostProcessor;

/**
 * Kalenderexport über HTTP (INT-41) mit der echten {@code SecurityConfig}, dem echten {@link CalendarFeedService} und
 * {@link BookingCalendar}; nur die Repositorys sind ersetzt (die Tabelle des Abos ist ein Feld im Speicher). Läuft
 * deshalb ohne Docker. Geprüft: wer eine Buchung exportieren darf, dass der Abo-Link ohne Anmeldung genau das Abo
 * öffnet und nichts sonst, ersetzte und gelöschte Links, und dass {@code me.ics} nicht als Buchungs-ID gilt.
 */
@WebMvcTest(controllers = {CalendarController.class, BookingController.class})
@Import({SecurityConfig.class, JwtConfig.class, AccountTokenValidator.class, CalendarFeedService.class, BookingCalendar.class,
        CalendarControllerTest.Beans.class})
@EnableConfigurationProperties(JwtProperties.class)
class CalendarControllerTest {

    /** Montag, 9. November 2026, 08:50 UTC (09:50 in Wien). */
    static final Instant NOW = Instant.parse("2026-11-09T08:50:00Z");

    @TestConfiguration
    static class Beans {
        @Bean
        Clock clock() {
            return Clock.fixed(NOW, ZoneOffset.UTC);
        }

        @Bean
        CalendarProperties calendarProperties() {
            return new CalendarProperties(URI.create("https://raumbuchung.example.org"), 30);
        }
    }

    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @MockitoBean BookingRepository bookings;
    @MockitoBean UserRepository users;
    @MockitoBean CalendarFeedRepository feeds;
    @MockitoBean BookingService bookingService;
    @MockitoBean BookingListService bookingListService;
    @MockitoBean BookingAlternativesService alternativesService;
    /** Kontostand für die Token-Prüfung (INT-14). */
    @MockitoBean AccountLookup accountLookup;
    @MockitoBean CheckInService checkInService;

    private final User admin = user(1L, Role.ADMIN);
    private final User lena = user(2L, Role.USER);
    private final User max = user(3L, Role.USER);
    private final AtomicReference<CalendarFeed> lenasFeed = new AtomicReference<>();
    private Booking booking;

    private static User user(long id, Role role) {
        User user = new User("Person " + id, "p" + id + "@demo.mci.local", "hash", role);
        ReflectionTestUtils.setField(user, "id", id);
        return user;
    }

    private static RequestPostProcessor as(User user) {
        return jwt().jwt(token -> token.subject(String.valueOf(user.getId())))
                .authorities(new SimpleGrantedAuthority("ROLE_" + user.getRole()));
    }

    @BeforeEach
    void setUp() {
        for (User user : List.of(admin, lena, max)) {
            when(users.findById(user.getId())).thenReturn(Optional.of(user));
            when(users.findByIdForUpdate(user.getId())).thenReturn(Optional.of(user));
        }
        Room room = new Room(new Floor(new Building("MCI I", "Universitätsstraße 15"), 0, "Erdgeschoss"),
                "I-0.15 Projektraum", 10, AccessType.DIGITAL);
        Instant start = Instant.parse("2026-11-09T09:00:00Z");
        booking = new Booking(room, lena, start, start.plusSeconds(3600), start.plusSeconds(300));
        ReflectionTestUtils.setField(booking, "id", 42L);
        when(bookings.findWithRoomById(42L)).thenReturn(Optional.of(booking));
        // Nur Lenas Buchungen ab 30 Tagen vor jetzt; jede andere Abfrage bliebe leer
        when(bookings.findForCalendarFeed(2L, NOW.minus(Duration.ofDays(30)))).thenReturn(List.of(booking));

        when(feeds.findByUserId(2L)).thenAnswer(invocation -> Optional.ofNullable(lenasFeed.get()));
        when(feeds.save(any(CalendarFeed.class))).thenAnswer(invocation -> {
            CalendarFeed feed = invocation.getArgument(0);
            ReflectionTestUtils.setField(feed, "id", 7L);
            lenasFeed.set(feed);
            return feed;
        });
        // UPDATE … WHERE id = ? AND token_hash = ?
        when(feeds.markUsed(any(), anyString(), any())).thenAnswer(invocation -> {
            CalendarFeed feed = lenasFeed.get();
            if (feed == null || !Objects.equals(feed.getId(), invocation.getArgument(0))
                    || !feed.getTokenHash().equals(invocation.getArgument(1))) {
                return 0;
            }
            ReflectionTestUtils.setField(feed, "lastUsedAt", invocation.getArgument(2));
            return 1;
        });
        when(feeds.findByTokenHash(anyString())).thenAnswer(invocation -> Optional.ofNullable(lenasFeed.get())
                .filter(feed -> feed.getTokenHash().equals(invocation.getArgument(0))));
        when(feeds.deleteByUserId(2L)).thenAnswer(invocation -> lenasFeed.getAndSet(null) == null ? 0 : 1);
    }

    // ---------- Eine Buchung als Datei ----------

    @Test
    void singleExportNeedsLogin() throws Exception {
        mvc.perform(get("/api/v1/bookings/42.ics")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/v1/bookings/42.ics").header(HttpHeaders.AUTHORIZATION, "Bearer kaputt"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void ownerDownloadsTheBookingAsIcsFile() throws Exception {
        String body = mvc.perform(get("/api/v1/bookings/42.ics").with(as(lena))
                        .accept(MediaType.parseMediaType("text/calendar"), MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(status().isOk())
                .andExpect(content().contentType("text/calendar;charset=UTF-8"))
                .andExpect(header().string(HttpHeaders.CONTENT_DISPOSITION,
                        "attachment; filename=\"raumbuchung-2026-11-09-I-0.15-Projektraum.ics\""))
                .andExpect(header().string(HttpHeaders.CACHE_CONTROL, org.hamcrest.Matchers.containsString("no-store")))
                .andReturn().getResponse().getContentAsString(java.nio.charset.StandardCharsets.UTF_8);

        assertThat(body).startsWith("BEGIN:VCALENDAR\r\nVERSION:2.0\r\n")
                .contains("UID:buchung-42@raumbuchung.mci.edu", "DTSTART;TZID=Europe/Vienna:20261109T100000",
                        "SUMMARY:Raumbuchung I-0.15 Projektraum")
                .doesNotContain("X-WR-CALNAME");
    }

    @Test
    void adminMayExportSomeoneElsesBooking() throws Exception {
        mvc.perform(get("/api/v1/bookings/42.ics").with(as(admin)))
                .andExpect(status().isOk())
                .andExpect(content().contentType("text/calendar;charset=UTF-8"));
    }

    @Test
    void someoneElseIsForbiddenAndUnknownIsNotFound() throws Exception {
        mvc.perform(get("/api/v1/bookings/42.ics").with(as(max)))
                .andExpect(status().isForbidden())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON));
        mvc.perform(get("/api/v1/bookings/77.ics").with(as(lena)))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.detail").value("Buchung 77 existiert nicht."));
    }

    /** {@code {id}.ics} nimmt nur Ziffern; {@code GET /bookings/{id}} und {@code /bookings/me} bleiben JSON. */
    @Test
    void icsMappingsDoNotTakeOverTheJsonEndpoints() throws Exception {
        MyBookingResponse mine = new MyBookingResponse(42L, 15L, "I-0.15 Projektraum", "Erdgeschoss", "MCI I", 3,
                booking.getStart(), booking.getEnd(), BookingStatus.RESERVED, booking.getCheckinDeadline(), null,
                new MyBookingResponse.Access(AccessType.DIGITAL, null, null), null);
        when(bookingListService.one(42L, 2L)).thenReturn(mine);
        when(bookingListService.mine(eq(2L), isNull(), isNull())).thenReturn(List.of(mine));

        mvc.perform(get("/api/v1/bookings/42").with(as(lena)))
                .andExpect(status().isOk())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_JSON))
                .andExpect(jsonPath("$.id").value(42));
        mvc.perform(get("/api/v1/bookings/me").with(as(lena)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].id").value(42));
        // Kein Ziffern-ID vor „.ics“: das ist keine Kalenderdatei, sondern eine ungültige Buchungs-ID
        mvc.perform(get("/api/v1/bookings/abc.ics").with(as(lena))).andExpect(status().isBadRequest());
    }

    // ---------- Abo-Link ----------

    private String createLink(User user) throws Exception {
        String response = mvc.perform(post("/api/v1/me/calendar-feed").with(as(user)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.createdAt").value("2026-11-09T08:50:00Z"))
                .andReturn().getResponse().getContentAsString();
        String url = json.readTree(response).get("url").asText();
        assertThat(url).startsWith("https://raumbuchung.example.org/api/v1/bookings/me.ics?token=");
        return url.substring(url.indexOf("token=") + "token=".length());
    }

    private org.springframework.test.web.servlet.ResultActions feed(String token) throws Exception {
        return mvc.perform(get("/api/v1/bookings/me.ics").param("token", token));
    }

    @Test
    void feedLinkWorksWithoutLoginAndIsReplacedAndRevoked() throws Exception {
        String first = createLink(lena);

        String body = feed(first)
                .andExpect(status().isOk())
                .andExpect(content().contentType("text/calendar;charset=UTF-8"))
                .andExpect(header().string(HttpHeaders.CONTENT_DISPOSITION, "inline; filename=\"raumbuchung.ics\""))
                .andReturn().getResponse().getContentAsString(java.nio.charset.StandardCharsets.UTF_8);
        assertThat(body).contains("X-WR-CALNAME:MCI Raumbuchung", "UID:buchung-42@raumbuchung.mci.edu");
        verify(bookings).findForCalendarFeed(2L, NOW.minus(Duration.ofDays(30)));
        mvc.perform(get("/api/v1/me/calendar-feed").with(as(lena)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.active").value(true))
                .andExpect(jsonPath("$.lastUsedAt").value("2026-11-09T08:50:00Z"));

        // Neuer Link: der alte gilt sofort nicht mehr
        String second = createLink(lena);
        assertThat(second).isNotEqualTo(first);
        feed(first).andExpect(status().isNotFound())
                .andExpect(jsonPath("$.detail").value(org.hamcrest.Matchers.startsWith("Dieser Kalender-Link gilt nicht mehr.")));
        feed(second).andExpect(status().isOk());

        // Abo beenden: auch der neue gilt nicht mehr
        mvc.perform(delete("/api/v1/me/calendar-feed").with(as(lena))).andExpect(status().isNoContent());
        feed(second).andExpect(status().isNotFound());
        mvc.perform(get("/api/v1/me/calendar-feed").with(as(lena)))
                .andExpect(jsonPath("$.active").value(false))
                .andExpect(jsonPath("$.createdAt").doesNotExist());
    }

    /** Kalender-Apps schicken nur {@code Accept: text/calendar} oder gar keinen: auch der Fehler kommt an. */
    @Test
    void calendarAppsGetTheFeedAndTheErrorWhateverTheyAccept() throws Exception {
        String token = createLink(lena);

        mvc.perform(get("/api/v1/bookings/me.ics").param("token", token).accept("text/calendar"))
                .andExpect(status().isOk());
        mvc.perform(get("/api/v1/bookings/me.ics").param("token", token).accept("*/*"))
                .andExpect(status().isOk());
        mvc.perform(get("/api/v1/bookings/me.ics").param("token", "A".repeat(43)).accept("text/calendar"))
                .andExpect(status().isNotFound());
    }

    @Test
    void badTokensAreNotFoundAndAMissingTokenIsABadRequest() throws Exception {
        createLink(lena);

        feed("A".repeat(43)).andExpect(status().isNotFound());
        feed("kaputt").andExpect(status().isNotFound());
        feed("").andExpect(status().isNotFound());
        mvc.perform(get("/api/v1/bookings/me.ics")).andExpect(status().isBadRequest());
    }

    /** Deaktiviert ruht das Abo (404); nach dem Reaktivieren gilt derselbe Link wieder (Offene Frage, INT-14). */
    @Test
    void deactivatedAccountPausesTheFeed() throws Exception {
        String token = createLink(lena);
        lena.setActive(false);

        feed(token).andExpect(status().isNotFound());

        lena.setActive(true);
        feed(token).andExpect(status().isOk());
    }

    /** HEAD wie GET ohne Inhalt, auch ohne Anmeldung; ein ungültiger Link 404, keine Aufforderung zur Anmeldung. */
    @Test
    void headOnTheFeedWorksWithoutLoginLikeGet() throws Exception {
        String token = createLink(lena);

        mvc.perform(head("/api/v1/bookings/me.ics").param("token", token))
                .andExpect(status().isOk())
                .andExpect(content().contentType("text/calendar;charset=UTF-8"))
                .andExpect(header().doesNotExist(HttpHeaders.WWW_AUTHENTICATE));
        mvc.perform(head("/api/v1/bookings/me.ics").param("token", "A".repeat(43)))
                .andExpect(status().isNotFound())
                .andExpect(header().doesNotExist(HttpHeaders.WWW_AUTHENTICATE));
    }

    /** Der Schlüssel ersetzt das Bearer-Token nur für das Abo: sonst öffnet er nichts. */
    @Test
    void theTokenOpensNothingElse() throws Exception {
        String token = createLink(lena);

        mvc.perform(get("/api/v1/bookings/me").param("token", token)).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/v1/bookings/42").param("token", token)).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/v1/bookings/42.ics").param("token", token)).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/v1/me/calendar-feed").param("token", token)).andExpect(status().isUnauthorized());
        mvc.perform(post("/api/v1/me/calendar-feed").param("token", token)).andExpect(status().isUnauthorized());
        mvc.perform(post("/api/v1/bookings/me.ics").param("token", token)).andExpect(status().isUnauthorized());
        mvc.perform(delete("/api/v1/bookings/me.ics").param("token", token)).andExpect(status().isUnauthorized());
        mvc.perform(head("/api/v1/bookings/42.ics").param("token", token)).andExpect(status().isUnauthorized());
        mvc.perform(head("/api/v1/me/calendar-feed").param("token", token)).andExpect(status().isUnauthorized());
        verify(bookingListService, never()).mine(any(), any(), any());
    }

    @Test
    void managingTheLinkNeedsLogin() throws Exception {
        mvc.perform(get("/api/v1/me/calendar-feed")).andExpect(status().isUnauthorized());
        mvc.perform(post("/api/v1/me/calendar-feed")).andExpect(status().isUnauthorized());
        mvc.perform(delete("/api/v1/me/calendar-feed")).andExpect(status().isUnauthorized());
    }

    /** Ein mitgeschicktes ungültiges Bearer-Token lehnt der Resource Server auch beim Abo ab (wie bei der Türanzeige). */
    @Test
    void invalidBearerTokenIsRejectedEvenOnTheFeed() throws Exception {
        String token = createLink(lena);

        mvc.perform(get("/api/v1/bookings/me.ics").param("token", token)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer kaputt"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void eachPersonManagesOnlyTheirOwnLink() throws Exception {
        String token = createLink(lena);

        // Max beendet „sein“ Abo: Lenas Link bleibt gültig
        mvc.perform(delete("/api/v1/me/calendar-feed").with(as(max))).andExpect(status().isNoContent());
        feed(token).andExpect(status().isOk());
        verify(feeds).deleteByUserId(3L);
    }
}
