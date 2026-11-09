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

/**
 * Buchung eines Raums. Überschneidungen aktiver Buchungen verhindert der Exclusion Constraint
 * {@code ex_booking_no_overlap} in der Datenbank.
 */
@Entity
@Table(name = "booking")
public class Booking {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "room_id", nullable = false)
    private Room room;

    /** Leer nach der Anonymisierung (12 Monate). */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id")
    private User user;

    @Column(name = "start_ts", nullable = false)
    private Instant start;

    @Column(name = "end_ts", nullable = false)
    private Instant end;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 12)
    private BookingStatus status = BookingStatus.RESERVED;

    /** Nur DIGITAL; bleibt nach dem Ende gespeichert, gilt dann aber nicht mehr ({@link #doorPinValid}). */
    @Column(name = "door_pin_encrypted")
    private String doorPinEncrypted;

    /** Das Türsystem nimmt den PIN an; false ab CANCELLED, RELEASED, COMPLETED ({@link #setStatus}). */
    @Column(name = "door_pin_valid", nullable = false)
    private boolean doorPinValid;

    @Column(name = "checkin_deadline", nullable = false)
    private Instant checkinDeadline;

    @Column(name = "checked_in_at")
    private Instant checkedInAt;

    @Enumerated(EnumType.STRING)
    @Column(name = "checkin_source", length = 12)
    private CheckinSource checkinSource;

    @Column(name = "created_at", nullable = false, insertable = false, updatable = false)
    private Instant createdAt;

    /** Serie, zu der dieser Termin gehört (INT-93); leer bei einer einzelnen Buchung. */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "series_id")
    private BookingSeries series;

    protected Booking() {
    }

    public Booking(Room room, User user, Instant start, Instant end, Instant checkinDeadline) {
        this.room = room;
        this.user = user;
        this.start = start;
        this.end = end;
        this.checkinDeadline = checkinDeadline;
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

    public Instant getStart() {
        return start;
    }

    public Instant getEnd() {
        return end;
    }

    public void setEnd(Instant end) {
        this.end = end;
    }

    public BookingStatus getStatus() {
        return status;
    }

    /** Ein beendeter Status macht den Tür-PIN ungültig, in derselben Transaktion (Constraint ck_booking_door_pin_valid). */
    public void setStatus(BookingStatus status) {
        this.status = status;
        if (status != BookingStatus.RESERVED && status != BookingStatus.CHECKED_IN) {
            this.doorPinValid = false;
        }
    }

    public String getDoorPinEncrypted() {
        return doorPinEncrypted;
    }

    public boolean isDoorPinValid() {
        return doorPinValid;
    }

    /** Neuer, gültiger Tür-PIN (verschlüsselt), siehe {@link DoorPins}. */
    void assignDoorPin(String encrypted) {
        this.doorPinEncrypted = encrypted;
        this.doorPinValid = true;
    }

    /**
     * Der Raum hat kein Türsystem mehr (Zugangsart geändert, INT-96): Der PIN gilt nicht mehr, bleibt aber
     * gespeichert, damit das Türsystem ihn nach dem Commit löschen kann.
     */
    void invalidateDoorPin() {
        this.doorPinValid = false;
    }

    public Instant getCheckinDeadline() {
        return checkinDeadline;
    }

    public Instant getCheckedInAt() {
        return checkedInAt;
    }

    public CheckinSource getCheckinSource() {
        return checkinSource;
    }

    public void checkIn(Instant at, CheckinSource source) {
        this.checkedInAt = at;
        this.checkinSource = source;
        this.status = BookingStatus.CHECKED_IN;
    }

    /**
     * Blockiert den Raum zum Zeitpunkt {@code now}: CHECKED_IN oder RESERVED mit laufender Check-in-Frist, jeweils
     * vor dem Ende. Abgelaufene Reservierungen gelten wie in der Statusberechnung als frei, auch wenn der
     * Freigabe-Job noch nicht gelaufen ist.
     */
    public boolean isActiveAt(Instant now) {
        return end.isAfter(now) && (status == BookingStatus.CHECKED_IN
                || status == BookingStatus.RESERVED && checkinDeadline.isAfter(now));
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public BookingSeries getSeries() {
        return series;
    }

    /** Nur beim Anlegen eines Termins einer Serie ({@link BookingSeriesService}). */
    void setSeries(BookingSeries series) {
        this.series = series;
    }

    /** ID der Serie ohne die Serie zu laden; {@code null} bei einer einzelnen Buchung. */
    Long seriesId() {
        return series == null ? null : series.getId();
    }
}
