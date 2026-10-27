package at.mci.meetingroombooking.devices;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.IdClass;
import jakarta.persistence.Table;
import java.io.Serializable;
import java.time.Instant;
import java.util.Objects;

/**
 * Soll- und Ist-Zustand eines Geräts in einem Raum (Erklärung der Spalten in {@code V3__room_device_state.sql}).
 * Tür: {@code true} = entriegelt.
 */
@Entity
@Table(name = "room_device_state")
@IdClass(RoomDeviceState.Key.class)
public class RoomDeviceState {

    @Id
    @Column(name = "room_id")
    private Long roomId;

    @Id
    @Enumerated(EnumType.STRING)
    @Column(length = 12)
    private Device device;

    @Column(nullable = false)
    private boolean desired;

    @Enumerated(EnumType.STRING)
    @Column(name = "desired_by", nullable = false, length = 6)
    private Actor desiredBy = Actor.SYSTEM;

    private Boolean confirmed;

    private Boolean reported;

    @Column(name = "reported_at")
    private Instant reportedAt;

    @Column(name = "off_at")
    private Instant offAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected RoomDeviceState() {
    }

    public RoomDeviceState(Long roomId, Device device, Instant now) {
        this.roomId = roomId;
        this.device = device;
        this.updatedAt = now;
    }

    /** Neuer Soll-Zustand; ein laufender Nachlauf endet damit. */
    void want(boolean on, Actor by, Instant now) {
        this.desired = on;
        this.desiredBy = by;
        this.offAt = null;
        this.updatedAt = now;
    }

    void scheduleOff(Instant offAt, Instant now) {
        this.offAt = offAt;
        this.desiredBy = Actor.SYSTEM;
        this.updatedAt = now;
    }

    void confirm(boolean sent, Instant now) {
        this.confirmed = sent;
        this.updatedAt = now;
    }

    void report(Boolean actual, Instant now) {
        this.reported = actual;
        this.reportedAt = now;
    }

    /** Befehl noch nicht bestätigt gesendet (nie gesendet, Fehler oder Timeout). */
    public boolean isPending() {
        return confirmed == null || confirmed != desired;
    }

    public Long getRoomId() {
        return roomId;
    }

    public Device getDevice() {
        return device;
    }

    public boolean isDesired() {
        return desired;
    }

    public Actor getDesiredBy() {
        return desiredBy;
    }

    public Boolean getConfirmed() {
        return confirmed;
    }

    public Boolean getReported() {
        return reported;
    }

    public Instant getReportedAt() {
        return reportedAt;
    }

    public Instant getOffAt() {
        return offAt;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }

    /** Zusammengesetzter Schlüssel (Raum, Gerät). */
    public static class Key implements Serializable {

        private Long roomId;
        private Device device;

        protected Key() {
        }

        public Key(Long roomId, Device device) {
            this.roomId = roomId;
            this.device = device;
        }

        @Override
        public boolean equals(Object other) {
            return other instanceof Key key && Objects.equals(roomId, key.roomId) && device == key.device;
        }

        @Override
        public int hashCode() {
            return Objects.hash(roomId, device);
        }
    }
}
