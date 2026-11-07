package at.mci.meetingroombooking.identity;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

/**
 * Stand eines Kontos für die Prüfung jedes Tokens ({@link AccountTokenValidator}, INT-14): Rolle, aktiv und der
 * Fingerabdruck des Passworts. Ein gelesener Stand gilt höchstens {@link #MAX_AGE}; so kostet nicht jede Anfrage
 * eine Abfrage (die App fragt alle 10 bis 30 s nach). Ändert ein Admin oder die Person selbst das Konto, vergisst
 * diese Instanz den Stand nach dem Commit ({@link AccountChanged}). Andere Instanzen merken es spätestens nach
 * {@link #MAX_AGE}; ein Token, das nicht zum gemerkten Stand passt, prüft der Validator vor dem Ablehnen noch einmal
 * gegen die Datenbank ({@link #fresh}), damit ein neues Token nach einer Änderung nie an einem alten Stand scheitert.
 */
@Component
public class AccountLookup {

    /** So lange gilt ein gelesener Stand, bevor er neu gelesen wird. */
    public static final Duration MAX_AGE = Duration.ofSeconds(30);
    /** Obergrenze für den Speicher; ist sie erreicht, beginnt er leer (das MCI hat einige tausend Konten). */
    static final int MAX_ENTRIES = 10_000;

    /** Was an einem Konto für das Token zählt. */
    public record Account(Role role, boolean active, String passwordStamp) {

        static Account of(User user) {
            return new Account(user.getRole(), user.isActive(), PasswordStamp.of(user.getPasswordHash()));
        }
    }

    private record Entry(Account account, Instant readAt) {
    }

    private final UserRepository users;
    private final Clock clock;
    private final Map<Long, Entry> entries = new ConcurrentHashMap<>();

    public AccountLookup(UserRepository users, Clock clock) {
        this.users = users;
        this.clock = clock;
    }

    /** Gemerkter Stand, wenn er jünger als {@link #MAX_AGE} ist, sonst {@link #fresh}. Leer: kein solches Konto. */
    public Optional<Account> cached(Long userId) {
        Entry entry = entries.get(userId);
        if (entry != null && entry.readAt().plus(MAX_AGE).isAfter(clock.instant())) {
            return Optional.of(entry.account());
        }
        return fresh(userId);
    }

    /** Liest den Stand aus der Datenbank und merkt ihn sich. */
    public Optional<Account> fresh(Long userId) {
        Optional<Account> account = users.findById(userId).map(Account::of);
        if (account.isPresent()) {
            if (entries.size() >= MAX_ENTRIES) {
                entries.clear();
            }
            entries.put(userId, new Entry(account.get(), clock.instant()));
        } else {
            entries.remove(userId);
        }
        return account;
    }

    /** Nach dem Commit (ohne Transaktion sofort): der gemerkte Stand ist veraltet. */
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT, fallbackExecution = true)
    void on(AccountChanged event) {
        entries.remove(event.userId());
    }
}
