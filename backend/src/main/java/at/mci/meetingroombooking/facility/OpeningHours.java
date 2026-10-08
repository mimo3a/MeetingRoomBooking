package at.mci.meetingroombooking.facility;

import jakarta.persistence.Column;
import jakarta.persistence.Convert;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.time.DayOfWeek;
import java.time.LocalTime;

/**
 * Öffnungszeit eines Gebäudes an einem Wochentag, oder Überschreibung für einen einzelnen Raum.
 * Genau eines von {@code building} und {@code room} ist gesetzt (DB-Constraint).
 */
@Entity
@Table(name = "opening_hours")
public class OpeningHours {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "building_id")
    private Building building;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "room_id")
    private Room room;

    @Convert(converter = WeekdayConverter.class)
    @Column(nullable = false)
    private DayOfWeek weekday;

    @Column(name = "open_time", nullable = false)
    private LocalTime openTime;

    @Column(name = "close_time", nullable = false)
    private LocalTime closeTime;

    protected OpeningHours() {
    }

    public static OpeningHours forBuilding(Building building, DayOfWeek weekday, LocalTime open, LocalTime close) {
        OpeningHours hours = new OpeningHours();
        hours.building = building;
        hours.weekday = weekday;
        hours.openTime = open;
        hours.closeTime = close;
        return hours;
    }

    public static OpeningHours forRoom(Room room, DayOfWeek weekday, LocalTime open, LocalTime close) {
        OpeningHours hours = new OpeningHours();
        hours.room = room;
        hours.weekday = weekday;
        hours.openTime = open;
        hours.closeTime = close;
        return hours;
    }

    public Long getId() {
        return id;
    }

    public Building getBuilding() {
        return building;
    }

    public Room getRoom() {
        return room;
    }

    public DayOfWeek getWeekday() {
        return weekday;
    }

    public LocalTime getOpenTime() {
        return openTime;
    }

    public void setOpenTime(LocalTime openTime) {
        this.openTime = openTime;
    }

    public LocalTime getCloseTime() {
        return closeTime;
    }

    public void setCloseTime(LocalTime closeTime) {
        this.closeTime = closeTime;
    }
}
