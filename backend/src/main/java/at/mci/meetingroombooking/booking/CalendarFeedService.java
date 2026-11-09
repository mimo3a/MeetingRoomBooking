package at.mci.meetingroombooking.booking;

import at.mci.meetingroombooking.identity.User;
import at.mci.meetingroombooking.identity.UserRepository;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Clock;
import java.time.Instant;
import java.util.Base64;
import java.util.HexFormat;
import java.util.Optional;
import java.util.regex.Pattern;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

/**
 * Geheimer Link für das Kalender-Abo (INT-41). Kalender-Apps holen {@code GET /api/v1/bookings/me.ics?token=…} ohne
 * Anmeldung ab; der Schlüssel im Link ersetzt das Bearer-Token und öffnet nur dieses eine Abo, sonst nichts.
 *
 * <p>Der Schlüssel sind 32 Zufallsbyte ({@link SecureRandom}) als Base64url (43 Zeichen). Gespeichert wird nur sein
 * SHA-256-Hash: Wer die Datenbank liest, kann den Link nicht nachbauen; deshalb zeigt die App den Link nur einmal,
 * direkt nach dem Erstellen. Gesucht wird über den Hash (eindeutiger Index). Ein Zeitunterschied beim Vergleich in der
 * Datenbank verrät deshalb höchstens etwas über den Hash, nicht über den Schlüssel; der Schutz ist der Zufall von 256
 * Bit, nicht der Vergleich. {@link MessageDigest#isEqual} danach prüft nur noch einmal, dass der gefundene Hash genau
 * dieser ist. Ein neuer Link ersetzt den alten sofort; Löschen beendet das Abo. Solange das Konto deaktiviert ist, gilt
 * der Link nicht; die Zeile bleibt dabei stehen, nach dem Reaktivieren gilt er wieder (Offene Frage in CLAUDE.md).
 */
@Service
public class CalendarFeedService {

    static final int TOKEN_BYTES = 32;
    /** Base64url ohne Auffüllung: 32 Byte werden 43 Zeichen. */
    private static final Pattern TOKEN = Pattern.compile("[A-Za-z0-9_-]{43}");

    private final CalendarFeedRepository feeds;
    private final UserRepository users;
    private final CalendarProperties calendar;
    private final Clock clock;
    private final SecureRandom random = new SecureRandom();

    public CalendarFeedService(CalendarFeedRepository feeds, UserRepository users, CalendarProperties calendar,
            Clock clock) {
        this.feeds = feeds;
        this.users = users;
        this.calendar = calendar;
        this.clock = clock;
    }

    /** Ob es ein Abo gibt, seit wann und wann es zuletzt abgeholt wurde; den Link selbst gibt es nicht mehr. */
    @Transactional(readOnly = true)
    public CalendarFeedResponse status(Long userId) {
        return feeds.findByUserId(userId)
                .map(feed -> new CalendarFeedResponse(true, feed.getCreatedAt(), feed.getLastUsedAt()))
                .orElseGet(() -> new CalendarFeedResponse(false, null, null));
    }

    /**
     * Erstellt den Link oder ersetzt ihn (der alte gilt sofort nicht mehr). Die Zeile der Person ist dabei gesperrt,
     * damit zwei gleichzeitige Anfragen nicht beide ein Abo anlegen (eindeutiger Index auf {@code user_id}).
     */
    @Transactional
    public CalendarFeedCreatedResponse rotate(Long userId) {
        User user = users.findByIdForUpdate(userId)
                .filter(User::isActive)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Konto nicht gefunden."));
        Instant now = clock.instant();
        String token = newToken();
        String hash = hash(token);
        feeds.findByUserId(userId).ifPresentOrElse(feed -> feed.replace(hash, now),
                () -> feeds.save(new CalendarFeed(user, hash, now)));
        return new CalendarFeedCreatedResponse(feedUrl(token), now);
    }

    /** Beendet das Abo; ohne Abo passiert nichts. */
    @Transactional
    public void revoke(Long userId) {
        feeds.deleteByUserId(userId);
    }

    /**
     * Person zum Schlüssel aus dem Link, wenn er gilt (bekannt, nicht ersetzt, Konto aktiv), und merkt sich den
     * Abruf. Alles andere ist leer, ohne zu sagen, warum. Die gelesene Zeile bleibt unverändert; den Abruf schreibt
     * {@link CalendarFeedRepository#markUsed} nur, wenn der Hash beim Schreiben noch drinsteht. Hat die Person den
     * Link zwischen Lesen und Schreiben ersetzt oder beendet, ist der Abruf abgelehnt.
     */
    @Transactional
    public Optional<Long> authenticate(String token) {
        if (token == null || !TOKEN.matcher(token).matches()) {
            return Optional.empty();
        }
        String hash = hash(token);
        return feeds.findByTokenHash(hash)
                .filter(feed -> MessageDigest.isEqual(ascii(feed.getTokenHash()), ascii(hash)))
                .filter(feed -> feed.getUser().isActive())
                .filter(feed -> feeds.markUsed(feed.getId(), hash, clock.instant()) == 1)
                .map(feed -> feed.getUser().getId());
    }

    /** Adresse des Abos: App-Adresse ({@code calendar.app-url}) mit dem Pfad der API. */
    String feedUrl(String token) {
        return calendar.base() + "/api/v1/bookings/me.ics?token=" + token;
    }

    private String newToken() {
        byte[] bytes = new byte[TOKEN_BYTES];
        random.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    /** SHA-256 des Schlüssels (als Text, wie er im Link steht), 64 Hex-Zeichen. */
    static String hash(String token) {
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256").digest(ascii(token));
            return HexFormat.of().formatHex(digest);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("SHA-256 fehlt in der JVM", e);
        }
    }

    private static byte[] ascii(String value) {
        return value.getBytes(StandardCharsets.US_ASCII);
    }
}
