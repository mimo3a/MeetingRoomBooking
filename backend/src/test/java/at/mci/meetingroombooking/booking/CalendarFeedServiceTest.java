package at.mci.meetingroombooking.booking;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import at.mci.meetingroombooking.identity.Role;
import at.mci.meetingroombooking.identity.User;
import at.mci.meetingroombooking.identity.UserRepository;
import java.net.URI;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.Base64;
import java.util.HashSet;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.web.server.ResponseStatusException;

/**
 * Geheimer Link für das Kalender-Abo (INT-41): zufällig, nur als Hash gespeichert, ein neuer ersetzt den alten,
 * Löschen beendet ihn. Die Tabelle ist ein Feld im Speicher, das sich wie {@code calendar_feed} verhält; auch
 * {@code markUsed} schreibt nur, solange der Hash in der Zeile steht (wie das {@code UPDATE … WHERE token_hash = ?}).
 */
class CalendarFeedServiceTest {

    private static final Instant NOW = Instant.parse("2026-11-07T09:00:00Z");
    private static final CalendarProperties CALENDAR =
            new CalendarProperties(URI.create("https://raumbuchung.example.org"), 30);

    private final CalendarFeedRepository feeds = mock(CalendarFeedRepository.class);
    private final UserRepository users = mock(UserRepository.class);
    /** Die eine Zeile von Lena in {@code calendar_feed}, leer ohne Abo. */
    private final AtomicReference<CalendarFeed> row = new AtomicReference<>();
    /** Was ein überholter Abruf gelesen hat. */
    private final AtomicReference<CalendarFeed> stalePoll = new AtomicReference<>();
    private final User lena = new User("Lena Lehrende", "lena@demo.mci.local", "hash", Role.USER);
    private CalendarFeedService service;

    @BeforeEach
    void setUp() {
        ReflectionTestUtils.setField(lena, "id", 2L);
        when(users.findByIdForUpdate(2L)).thenReturn(Optional.of(lena));
        when(feeds.findByUserId(2L)).thenAnswer(invocation -> Optional.ofNullable(row.get()));
        when(feeds.save(any(CalendarFeed.class))).thenAnswer(invocation -> {
            CalendarFeed feed = invocation.getArgument(0);
            ReflectionTestUtils.setField(feed, "id", 7L);
            row.set(feed);
            return feed;
        });
        when(feeds.findByTokenHash(anyString())).thenAnswer(invocation -> Optional.ofNullable(row.get())
                .filter(feed -> feed.getTokenHash().equals(invocation.getArgument(0))));
        when(feeds.markUsed(any(), anyString(), any())).thenAnswer(invocation -> {
            CalendarFeed feed = row.get();
            if (feed == null || !Objects.equals(feed.getId(), invocation.getArgument(0))
                    || !feed.getTokenHash().equals(invocation.getArgument(1))) {
                return 0;
            }
            ReflectionTestUtils.setField(feed, "lastUsedAt", invocation.getArgument(2));
            return 1;
        });
        when(feeds.deleteByUserId(2L)).thenAnswer(invocation -> row.getAndSet(null) == null ? 0 : 1);
        service = new CalendarFeedService(feeds, users, CALENDAR, Clock.fixed(NOW, ZoneOffset.UTC));
    }

    private static String tokenOf(String url) {
        assertThat(url).startsWith("https://raumbuchung.example.org/api/v1/bookings/me.ics?token=");
        return url.substring(url.indexOf("token=") + "token=".length());
    }

    @Test
    void newLinkHas32RandomBytesAndOnlyTheHashIsStored() {
        CalendarFeedCreatedResponse created = service.rotate(2L);

        String token = tokenOf(created.url());
        assertThat(created.createdAt()).isEqualTo(NOW);
        assertThat(token).hasSize(43).matches("[A-Za-z0-9_-]+");
        assertThat(Base64.getUrlDecoder().decode(token)).hasSize(32);
        assertThat(row.get().getTokenHash()).hasSize(64).matches("[0-9a-f]+")
                .isEqualTo(CalendarFeedService.hash(token)).isNotEqualTo(token).doesNotContain(token);
        assertThat(service.status(2L)).isEqualTo(new CalendarFeedResponse(true, NOW, null));
    }

    @Test
    void linksAreDifferentEveryTime() {
        Set<String> tokens = new HashSet<>();
        for (int i = 0; i < 20; i++) {
            tokens.add(tokenOf(service.rotate(2L).url()));
        }
        assertThat(tokens).hasSize(20);
    }

    @Test
    void validLinkOpensTheFeedOfItsPersonAndRemembersTheVisit() {
        String token = tokenOf(service.rotate(2L).url());

        assertThat(service.authenticate(token)).contains(2L);
        assertThat(row.get().getLastUsedAt()).isEqualTo(NOW);
        assertThat(service.status(2L).lastUsedAt()).isEqualTo(NOW);
    }

    @Test
    void newLinkReplacesTheOldOne() {
        String old = tokenOf(service.rotate(2L).url());
        service.authenticate(old);
        String fresh = tokenOf(service.rotate(2L).url());

        assertThat(service.authenticate(old)).isEmpty();
        assertThat(row.get().getLastUsedAt()).as("zuletzt abgerufen beginnt von vorn").isNull();
        assertThat(service.authenticate(fresh)).contains(2L);
        verify(feeds).save(any(CalendarFeed.class));
    }

    /**
     * Ein Abruf liest die Zeile, dann erstellt die Person einen neuen Link, dann schreibt der Abruf: Er darf den alten
     * Link nicht wieder gültig machen. Die gelesene Entity bleibt unverändert (sonst schriebe Hibernate beim Commit
     * den alten Hash zurück), und der Abruf gilt nicht mehr.
     */
    @Test
    void pollThatOverlapsANewLinkChangesNothingAndIsRejected() {
        String old = tokenOf(service.rotate(2L).url());
        CalendarFeed readByThePoll = row.get();
        // Die Abfrage des Abrufs kam vor dem neuen Link: sie liefert die Zeile mit dem alten Hash
        when(feeds.findByTokenHash(CalendarFeedService.hash(old))).thenAnswer(invocation -> {
            CalendarFeed stale = new CalendarFeed(lena, readByThePoll.getTokenHash(), readByThePoll.getCreatedAt());
            ReflectionTestUtils.setField(stale, "id", readByThePoll.getId());
            String fresh = tokenOf(service.rotate(2L).url());
            assertThat(row.get().getTokenHash()).isEqualTo(CalendarFeedService.hash(fresh));
            stalePoll.set(stale);
            return Optional.of(stale);
        });

        assertThat(service.authenticate(old)).isEmpty();

        CalendarFeed stale = stalePoll.get();
        assertThat(stale.getTokenHash()).isEqualTo(CalendarFeedService.hash(old));
        assertThat(stale.getCreatedAt()).isEqualTo(NOW);
        assertThat(stale.getLastUsedAt()).as("die gelesene Entity bleibt, wie sie war").isNull();
        assertThat(row.get().getTokenHash()).isNotEqualTo(CalendarFeedService.hash(old));
        assertThat(row.get().getLastUsedAt()).isNull();
        verify(feeds).markUsed(eq(7L), eq(CalendarFeedService.hash(old)), eq(NOW));
    }

    /** Auch ein gültiger Abruf ändert die gelesene Entity nicht, nur die eine Spalte über {@code markUsed}. */
    @Test
    void validPollWritesOnlyTheVisit() {
        String token = tokenOf(service.rotate(2L).url());
        CalendarFeed stored = row.get();
        CalendarFeed copy = new CalendarFeed(lena, stored.getTokenHash(), stored.getCreatedAt());
        ReflectionTestUtils.setField(copy, "id", 7L);
        when(feeds.findByTokenHash(CalendarFeedService.hash(token))).thenReturn(Optional.of(copy));

        assertThat(service.authenticate(token)).contains(2L);

        assertThat(copy.getLastUsedAt()).isNull();
        assertThat(stored.getLastUsedAt()).isEqualTo(NOW);
        verify(feeds).markUsed(7L, CalendarFeedService.hash(token), NOW);
    }

    @Test
    void revokedLinkNoLongerWorks() {
        String token = tokenOf(service.rotate(2L).url());

        service.revoke(2L);

        assertThat(service.authenticate(token)).isEmpty();
        assertThat(service.status(2L)).isEqualTo(new CalendarFeedResponse(false, null, null));
        // Noch einmal löschen schadet nicht
        service.revoke(2L);
    }

    @Test
    void wrongOrMalformedTokensOpenNothing() {
        String token = tokenOf(service.rotate(2L).url());
        String other = (token.charAt(0) == 'A' ? 'B' : 'A') + token.substring(1);

        assertThat(service.authenticate(other)).isEmpty();
        assertThat(service.authenticate(token.substring(1))).isEmpty();
        assertThat(service.authenticate(token + "A")).isEmpty();
        assertThat(service.authenticate(token.replace(token.charAt(5), '+'))).isEmpty();
        assertThat(service.authenticate("")).isEmpty();
        assertThat(service.authenticate(null)).isEmpty();
        assertThat(service.authenticate(" ".repeat(43))).isEmpty();
    }

    @Test
    void malformedTokenDoesNotReachTheDatabase() {
        service.authenticate("kurz");
        service.authenticate("x".repeat(5000));

        verify(feeds, never()).findByTokenHash(anyString());
    }

    /** Deaktiviert ruht das Abo; die Zeile bleibt, nach dem Reaktivieren gilt der Link wieder (Offene Frage). */
    @Test
    void deactivatedAccountPausesTheFeed() {
        String token = tokenOf(service.rotate(2L).url());
        lena.setActive(false);

        assertThat(service.authenticate(token)).isEmpty();
        verify(feeds, never()).markUsed(any(), anyString(), any());

        lena.setActive(true);
        assertThat(service.authenticate(token)).contains(2L);
    }

    @Test
    void deactivatedAccountCannotCreateALink() {
        lena.setActive(false);

        assertThatThrownBy(() -> service.rotate(2L)).isInstanceOfSatisfying(ResponseStatusException.class,
                e -> assertThat(e.getStatusCode()).isEqualTo(HttpStatus.UNAUTHORIZED));
        verify(feeds, never()).save(any());
    }

    @Test
    void hashIsSha256OfTheTokenText() {
        // Prüfwert: echo -n "abc" | sha256sum
        assertThat(CalendarFeedService.hash("abc"))
                .isEqualTo("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
    }

    @Test
    void unknownUserHasNoFeed() {
        when(feeds.findByUserId(anyLong())).thenReturn(Optional.empty());

        assertThat(service.status(99L).active()).isFalse();
    }
}
