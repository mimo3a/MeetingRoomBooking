package at.mci.meetingroombooking.identity;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.doAnswer;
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
import org.springframework.context.annotation.AnnotationConfigApplicationContext;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.annotation.EnableTransactionManagement;
import org.springframework.transaction.support.AbstractPlatformTransactionManager;
import org.springframework.transaction.support.DefaultTransactionStatus;
import org.springframework.transaction.support.TransactionTemplate;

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
        assertThat(lookup.cached(2L)).contains(new Account(Role.USER, true, PasswordStamp.of("$2a$10$hash"), 0));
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
    void sessionVersionIsPartOfTheState() {
        lena.endSessions();
        lena.endSessions();

        assertThat(lookup.cached(2L)).map(Account::sessionVersion).contains(2);
    }

    /**
     * Eine Abfrage beginnt vor dem Commit des Deaktivierens und liefert noch „aktiv“; das Vergessen nach dem Commit
     * läuft, bevor sie fertig ist. Dieser alte Stand darf nicht 30 s gemerkt bleiben.
     */
    @Test
    void aStateReadWhileTheAccountChangesIsNotRemembered() {
        User before = new User("Lena Lehrende", "lena@test.local", "$2a$10$hash", Role.USER);
        doAnswer(call -> {
            lena.setActive(false);
            lena.endSessions();
            lookup.on(new AccountChanged(2L));
            return Optional.of(before);
        }).doAnswer(call -> Optional.of(lena)).when(users).findById(2L);

        assertThat(lookup.cached(2L)).map(Account::active).contains(true);
        clock.now = clock.now.plusSeconds(20);

        assertThat(lookup.cached(2L)).map(Account::active).contains(false);
        verify(users, times(2)).findById(2L);
    }

    /**
     * Vergessen wird erst nach dem Commit: Liest eine andere Anfrage vorher, sieht sie noch den alten Stand in der
     * Datenbank und würde ihn sonst für 30 s merken. Mit echter Ereignis- und Transaktionssteuerung von Spring.
     */
    @Test
    void theStateIsForgottenOnlyAfterTheCommit() {
        try (AnnotationConfigApplicationContext context = new AnnotationConfigApplicationContext()) {
            context.registerBean(UserRepository.class, () -> users);
            context.registerBean(Clock.class, () -> clock);
            context.register(CommitConfig.class, AccountLookup.class);
            context.refresh();
            AccountLookup spring = context.getBean(AccountLookup.class);
            spring.cached(2L);
            TransactionTemplate transaction = new TransactionTemplate(context.getBean(CommitConfig.Manager.class));

            transaction.executeWithoutResult(status -> {
                lena.setActive(false);
                context.publishEvent(new AccountChanged(2L));
                // Noch nicht committet: der gemerkte Stand gilt weiter, gefragt wird nicht
                assertThat(spring.cached(2L)).map(Account::active).contains(true);
                verify(users, times(1)).findById(2L);
            });

            assertThat(spring.cached(2L)).map(Account::active).contains(false);
            verify(users, times(2)).findById(2L);
        }
    }

    @Configuration
    @EnableTransactionManagement
    static class CommitConfig {

        /** Transaktion ohne Datenbank: nur Beginn, Commit und die Synchronisation von Spring. */
        static final class Manager extends AbstractPlatformTransactionManager {

            @Override
            protected Object doGetTransaction() {
                return new Object();
            }

            @Override
            protected void doBegin(Object transaction, TransactionDefinition definition) {
            }

            @Override
            protected void doCommit(DefaultTransactionStatus status) {
            }

            @Override
            protected void doRollback(DefaultTransactionStatus status) {
            }
        }

        @Bean
        Manager transactionManager() {
            return new Manager();
        }
    }

    @Test
    void unknownAccountIsEmptyAndNotRemembered() {
        when(users.findById(99L)).thenReturn(Optional.empty());

        assertThat(lookup.cached(99L)).isEmpty();
        assertThat(lookup.cached(99L)).isEmpty();
        verify(users, times(2)).findById(99L);
    }
}
