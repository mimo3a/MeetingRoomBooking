package at.mci.meetingroombooking.booking;

import at.mci.meetingroombooking.identity.User;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.time.Instant;

/**
 * Kalender-Abo einer Person (INT-41, Tabelle {@code calendar_feed}, V7): nur der SHA-256-Hash des geheimen Schlüssels
 * aus dem Link, nie der Schlüssel selbst. Höchstens eines pro Person; ein neuer Link ersetzt den Hash.
 */
@Entity
@Table(name = "calendar_feed")
public class CalendarFeed {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    /** SHA-256 des Schlüssels als 64 Hex-Zeichen (klein). */
    @Column(name = "token_hash", nullable = false, length = 64)
    private String tokenHash;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    @Column(name = "last_used_at")
    private Instant lastUsedAt;

    protected CalendarFeed() {
    }

    CalendarFeed(User user, String tokenHash, Instant createdAt) {
        this.user = user;
        this.tokenHash = tokenHash;
        this.createdAt = createdAt;
    }

    /** Neuer Link: der alte Schlüssel gilt ab sofort nicht mehr, „zuletzt abgerufen“ beginnt von vorn. */
    void replace(String tokenHash, Instant createdAt) {
        this.tokenHash = tokenHash;
        this.createdAt = createdAt;
        this.lastUsedAt = null;
    }

    /** Eine Kalender-App hat das Abo abgeholt. */
    void used(Instant at) {
        this.lastUsedAt = at;
    }

    public Long getId() {
        return id;
    }

    public User getUser() {
        return user;
    }

    public String getTokenHash() {
        return tokenHash;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public Instant getLastUsedAt() {
        return lastUsedAt;
    }
}
