package at.mci.meetingroombooking.identity;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicLong;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

/**
 * Stand eines Kontos für die Prüfung jedes Tokens ({@link AccountTokenValidator}, INT-14): Rolle, aktiv, der
 * Fingerabdruck des Passworts und der Sitzungsstand. Ein gelesener Stand gilt höchstens {@link #MAX_AGE}; so kostet
 * nicht jede Anfrage eine Abfrage (die App fragt alle 10 bis 30 s nach). Ändert ein Admin oder die Person selbst das
 * Konto, vergisst diese Instanz den Stand nach dem Commit ({@link AccountChanged}). Andere Instanzen merken es
 * spätestens nach {@link #MAX_AGE}; ein Token, das nicht zum gemerkten Stand passt, prüft der Validator vor dem
 * Ablehnen noch einmal gegen die Datenbank ({@link #fresh}), damit ein neues Token nach einer Änderung nie an einem
 * alten Stand scheitert.
 *
 * <p>Eine Abfrage, die vor dem Commit einer Änderung begann, kann nach dem Vergessen noch den alten Stand liefern.
 * Den merkt sich {@link #fresh} dann nicht: Jedes Vergessen zählt {@code changes} hoch, und ein Stand, während dessen
 * Abfrage etwas vergessen wurde, bleibt nicht gemerkt.
 */
@Component
public class AccountLookup {

    /** So lange gilt ein gelesener Stand, bevor er neu gelesen wird. */
    public static final Duration MAX_AGE = Duration.ofSeconds(30);
    /** Obergrenze für den Speicher; ist sie erreicht, beginnt er leer (das MCI hat einige tausend Konten). */
    static final int MAX_ENTRIES = 10_000;

    /** Was an einem Konto für das Token zählt. */
    public record Account(Role role, boolean active, String passwordStamp, int sessionVersion) {

        static Account of(User user) {
            return new Account(user.getRole(), user.isActive(), PasswordStamp.of(user.getPasswordHash()),
                    user.getSessionVersion());
        }
    }

    private record Entry(Account account, Instant readAt) {
    }

    private final UserRepository users;
    private final Clock clock;
    private final Map<Long, Entry> entries = new ConcurrentHashMap<>();
    /** Zählt jedes Vergessen ({@link #on}); daran erkennt {@link #fresh} eine Änderung während seiner Abfrage. */
    private final AtomicLong changes = new AtomicLong();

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

    /** Liest den Stand aus der Datenbank und merkt ihn sich, wenn währenddessen nichts vergessen wurde. */
    public Optional<Account> fresh(Long userId) {
        long before = changes.get();
        Optional<Account> account = users.findById(userId).map(Account::of);
        if (account.isEmpty()) {
            entries.remove(userId);
            return account;
        }
        if (entries.size() >= MAX_ENTRIES) {
            entries.clear();
        }
        Entry entry = new Entry(account.get(), clock.instant());
        entries.put(userId, entry);
        // Erst merken, dann prüfen: Vergisst on() vorher, sieht diese Prüfung den neuen Zähler und nimmt den eigenen,
        // vielleicht alten Eintrag wieder heraus; vergisst on() danach, entfernt es ihn selbst
        if (changes.get() != before) {
            entries.remove(userId, entry);
        }
        return account;
    }

    /** Nach dem Commit (ohne Transaktion sofort): der gemerkte Stand ist veraltet. */
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT, fallbackExecution = true)
    void on(AccountChanged event) {
        changes.incrementAndGet();
        entries.remove(event.userId());
    }
}
