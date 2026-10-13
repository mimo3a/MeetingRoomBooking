package at.mci.meetingroombooking.facility;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.JoinTable;
import jakarta.persistence.ManyToMany;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.HashSet;
import java.util.Set;

@Entity
@Table(name = "room")
public class Room {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "floor_id", nullable = false)
    private Floor floor;

    @Column(nullable = false, length = 100)
    private String name;

    @Column(nullable = false)
    private int seats;

    @Column(nullable = false)
    private int doors = 1;

    @Enumerated(EnumType.STRING)
    @Column(name = "display_type", nullable = false, length = 30)
    private DisplayType displayType = DisplayType.NONE;

    @Column(name = "has_ventilation", nullable = false)
    private boolean hasVentilation;

    @Column(name = "has_shading", nullable = false)
    private boolean hasShading;

    @Enumerated(EnumType.STRING)
    @Column(length = 2)
    private Orientation orientation;

    @Column(nullable = false)
    private boolean accessible;

    @Column(name = "walk_minutes", nullable = false)
    private int walkMinutes;

    @Column(name = "student_bookable", nullable = false)
    private boolean studentBookable;

    @Enumerated(EnumType.STRING)
    @Column(name = "access_type", nullable = false, length = 10)
    private AccessType accessType = AccessType.OPEN;

    @Column(name = "keybox_pin_encrypted")
    private String keyboxPinEncrypted;

    @Column(name = "key_pickup_info", columnDefinition = "text")
    private String keyPickupInfo;

    @Column(nullable = false)
    private boolean active = true;

    @Column(name = "created_at", nullable = false, insertable = false, updatable = false)
    private Instant createdAt;

    @ManyToMany(fetch = FetchType.LAZY)
    @JoinTable(name = "room_tag",
            joinColumns = @JoinColumn(name = "room_id"),
            inverseJoinColumns = @JoinColumn(name = "tag_id"))
    private Set<Tag> tags = new HashSet<>();

    protected Room() {
    }

    public Room(Floor floor, String name, int seats, AccessType accessType) {
        this.floor = floor;
        this.name = name;
        this.seats = seats;
        this.accessType = accessType;
    }

    public Long getId() {
        return id;
    }

    public Floor getFloor() {
        return floor;
    }

    public void setFloor(Floor floor) {
        this.floor = floor;
    }

    public String getName() {
        return name;
    }

    public void setName(String name) {
        this.name = name;
    }

    public int getSeats() {
        return seats;
    }

    public void setSeats(int seats) {
        this.seats = seats;
    }

    public int getDoors() {
        return doors;
    }

    public void setDoors(int doors) {
        this.doors = doors;
    }

    public DisplayType getDisplayType() {
        return displayType;
    }

    public void setDisplayType(DisplayType displayType) {
        this.displayType = displayType;
    }

    public boolean isHasVentilation() {
        return hasVentilation;
    }

    public void setHasVentilation(boolean hasVentilation) {
        this.hasVentilation = hasVentilation;
    }

    public boolean isHasShading() {
        return hasShading;
    }

    public void setHasShading(boolean hasShading) {
        this.hasShading = hasShading;
    }

    public Orientation getOrientation() {
        return orientation;
    }

    public void setOrientation(Orientation orientation) {
        this.orientation = orientation;
    }

    public boolean isAccessible() {
        return accessible;
    }

    public void setAccessible(boolean accessible) {
        this.accessible = accessible;
    }

    public int getWalkMinutes() {
        return walkMinutes;
    }

    public void setWalkMinutes(int walkMinutes) {
        this.walkMinutes = walkMinutes;
    }

    public boolean isStudentBookable() {
        return studentBookable;
    }

    public void setStudentBookable(boolean studentBookable) {
        this.studentBookable = studentBookable;
    }

    public AccessType getAccessType() {
        return accessType;
    }

    public void setAccessType(AccessType accessType) {
        this.accessType = accessType;
    }

    public String getKeyboxPinEncrypted() {
        return keyboxPinEncrypted;
    }

    public void setKeyboxPinEncrypted(String keyboxPinEncrypted) {
        this.keyboxPinEncrypted = keyboxPinEncrypted;
    }

    public String getKeyPickupInfo() {
        return keyPickupInfo;
    }

    public void setKeyPickupInfo(String keyPickupInfo) {
        this.keyPickupInfo = keyPickupInfo;
    }

    public boolean isActive() {
        return active;
    }

    public void setActive(boolean active) {
        this.active = active;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public Set<Tag> getTags() {
        return tags;
    }
}
