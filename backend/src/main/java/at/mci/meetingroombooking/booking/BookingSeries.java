package at.mci.meetingroombooking.booking;

import at.mci.meetingroombooking.facility.Room;
import at.mci.meetingroombooking.identity.User;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.time.Instant;
import java.time.LocalDate;
import org.hibernate.annotations.Generated;

/**
 * Serienbuchung (INT-93, ADR-020): der Plan aus Raum, Person, erstem Termin, Rhythmus und Enddatum. Jeder gebuchte
 * Termin ist eine normale {@link Booking} mit dieser Serie ({@code booking.series_id}); übersprungene Termine haben
 * keine Zeile, sie folgen aus dem Plan ({@link SeriesPlan}). Raum und Person der Termine sind die der Serie; das
 * sichert {@link BookingSeriesService}, nicht die Datenbank.
 */
@Entity
@Table(name = "booking_series")
public class BookingSeries {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "room_id", nullable = false)
    private Room room;

    /**
     * Leer nach der Anonymisierung (12 Monate), wie bei {@link Booking}, und zwar in jedem Status: Eine Serie, die von
     * selbst zu Ende geht, bleibt {@link SeriesStatus#ACTIVE}, also kann auch eine aktive Serie ohne Person sein (V9
     * erlaubt {@code NULL} deshalb immer). Beim Anlegen setzt {@link BookingSeriesService} die Person; die Datenbank
     * verlangt das nicht.
     */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id")
    private User user;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10)
    private SeriesRhythm rhythm;

    /** Beginn des ersten Termins; alle Termine haben seine Wanduhrzeit in Wien. */
    @Column(name = "first_start", nullable = false)
    private Instant firstStart;

    @Column(name = "duration_minutes", nullable = false)
    private int durationMinutes;

    /** Letzter möglicher Tag (Wiener Kalendertag, einschließlich). */
    @Column(name = "until_date", nullable = false)
    private LocalDate untilDate;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 16)
    private SeriesStatus status = SeriesStatus.ACTIVE;

    /** Setzt die Datenbank beim Einfügen; Hibernate liest den Wert danach zurück. */
    @Generated
    @Column(name = "created_at", nullable = false, insertable = false, updatable = false)
    private Instant createdAt;

    /** Wann die Serie storniert wurde; leer, solange sie {@link SeriesStatus#ACTIVE} ist. */
    @Column(name = "ended_at")
    private Instant endedAt;

    protected BookingSeries() {
    }

    public BookingSeries(Room room, User user, SeriesRhythm rhythm, Instant firstStart, int durationMinutes,
            LocalDate untilDate) {
        this.room = room;
        this.user = user;
        this.rhythm = rhythm;
        this.firstStart = firstStart;
        this.durationMinutes = durationMinutes;
        this.untilDate = untilDate;
    }

    public Long getId() {
        return id;
    }

    public Room getRoom() {
        return room;
    }

    public User getUser() {
        return user;
    }

    public SeriesRhythm getRhythm() {
        return rhythm;
    }

    public Instant getFirstStart() {
        return firstStart;
    }

    public int getDurationMinutes() {
        return durationMinutes;
    }

    public LocalDate getUntilDate() {
        return untilDate;
    }

    public SeriesStatus getStatus() {
        return status;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public Instant getEndedAt() {
        return endedAt;
    }

    /**
     * Beendet die Serie mit {@link SeriesStatus#CANCELLED} oder {@link SeriesStatus#AUTO_CANCELLED}; zurück nach
     * {@link SeriesStatus#ACTIVE} geht es nie (Constraint {@code ck_booking_series_ended}: beendet heißt mit
     * {@code ended_at}).
     */
    void end(SeriesStatus ended, Instant at) {
        if (ended == SeriesStatus.ACTIVE) {
            throw new IllegalArgumentException("Eine Serie wird nicht wieder aktiv.");
        }
        this.status = ended;
        this.endedAt = at;
    }
}
