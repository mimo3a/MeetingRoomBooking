package at.mci.meetingroombooking.devices;

import at.mci.meetingroombooking.facility.Room;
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

/** Eintrag im Geräte-Ereignislog (Simulation). */
@Entity
@Table(name = "device_event")
public class DeviceEvent {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "room_id", nullable = false)
    private Room room;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 12)
    private Device device;

    @Column(nullable = false, length = 30)
    private String action;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 6)
    private Actor actor;

    @Column(nullable = false)
    private Instant at;

    protected DeviceEvent() {
    }

    public DeviceEvent(Room room, Device device, String action, Actor actor, Instant at) {
        this.room = room;
        this.device = device;
        this.action = action;
        this.actor = actor;
        this.at = at;
    }

    public Long getId() {
        return id;
    }

    public Room getRoom() {
        return room;
    }

    public Device getDevice() {
        return device;
    }

    public String getAction() {
        return action;
    }

    public Actor getActor() {
        return actor;
    }

    public Instant getAt() {
        return at;
    }
}
