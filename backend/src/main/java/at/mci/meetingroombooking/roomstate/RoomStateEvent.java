package at.mci.meetingroombooking.roomstate;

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

/** Statuswechsel eines Raums; Quelle für die Statistik. */
@Entity
@Table(name = "room_state_event")
public class RoomStateEvent {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "room_id", nullable = false)
    private Room room;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10)
    private RoomState state;

    @Column(nullable = false, length = 50)
    private String cause;

    @Column(nullable = false)
    private Instant at;

    protected RoomStateEvent() {
    }

    public RoomStateEvent(Room room, RoomState state, String cause, Instant at) {
        this.room = room;
        this.state = state;
        this.cause = cause;
        this.at = at;
    }

    public Long getId() {
        return id;
    }

    public Room getRoom() {
        return room;
    }

    public RoomState getState() {
        return state;
    }

    public String getCause() {
        return cause;
    }

    public Instant getAt() {
        return at;
    }
}
