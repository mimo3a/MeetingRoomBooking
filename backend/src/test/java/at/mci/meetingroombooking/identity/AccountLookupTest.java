package at.mci.meetingroombooking.identity;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import at.mci.meetingroombooking.identity.AccountLookup.Account;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/** Gemerkter Stand eines Kontos für die Token-Prüfung (INT-14); Datenbank ersetzt. */
class AccountLookupTest {

    /** Uhr, die der Test weiterstellt. */
    static final class MovableClock extends Clock {
        Instant now = Instant.parse("2026-11-09T08:50:00Z");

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

    private final UserRepository users = mock(UserRepository.class);
    private final MovableClock clock = new MovableClock();
    private AccountLookup lookup;
    private User lena;

    @BeforeEach
    void setUp() {
        lookup = new AccountLookup(users, clock);
        lena = new User("Lena Lehrende", "lena@test.local", "$2a$10$hash", Role.USER);
        when(users.findById(2L)).thenReturn(Optional.of(lena));
    }

    @Test
    void readsOnceAndThenUsesTheRememberedStateForThirtySeconds() {
        assertThat(lookup.cached(2L)).contains(new Account(Role.USER, true, PasswordStamp.of("$2a$10$hash")));
        lena.setRole(Role.STUDENT);
        clock.now = clock.now.plusSeconds(29);

        assertThat(lookup.cached(2L)).map(Account::role).contains(Role.USER);
        verify(users, times(1)).findById(2L);

        clock.now = clock.now.plusSeconds(1);
        assertThat(lookup.cached(2L)).map(Account::role).contains(Role.STUDENT);
        verify(users, times(2)).findById(2L);
    }

    @Test
    void afterAnAccountChangeTheStateIsReadAgain() {
        lookup.cached(2L);
        lena.setActive(false);

        lookup.on(new AccountChanged(2L));

        assertThat(lookup.cached(2L)).map(Account::active).contains(false);
        verify(users, times(2)).findById(2L);
    }

    @Test
    void freshAlwaysAsksTheDatabaseAndRemembersTheAnswer() {
        lookup.cached(2L);
        lena.setPasswordHash("$2a$10$neu");

        assertThat(lookup.fresh(2L)).map(Account::passwordStamp).contains(PasswordStamp.of("$2a$10$neu"));
        assertThat(lookup.cached(2L)).map(Account::passwordStamp).contains(PasswordStamp.of("$2a$10$neu"));
        verify(users, times(2)).findById(2L);
    }

    @Test
    void unknownAccountIsEmptyAndNotRemembered() {
        when(users.findById(99L)).thenReturn(Optional.empty());

        assertThat(lookup.cached(99L)).isEmpty();
        assertThat(lookup.cached(99L)).isEmpty();
        verify(users, times(2)).findById(99L);
    }
}
