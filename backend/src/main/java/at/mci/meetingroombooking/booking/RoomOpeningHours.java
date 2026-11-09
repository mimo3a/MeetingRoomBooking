package at.mci.meetingroombooking.booking;

import at.mci.meetingroombooking.facility.OpeningHours;
import at.mci.meetingroombooking.facility.OpeningHoursRepository;
import at.mci.meetingroombooking.facility.Room;
import java.time.DayOfWeek;
import java.util.List;

/**
 * Öffnungszeit eines Raums an einem Wochentag, wie sie beim Buchen gilt: Ein Eintrag des Raums überschreibt den des
 * Gebäudes, kein Eintrag heißt geschlossen. Eine Stelle für {@link BookingService#create} und die Serien
 * ({@link BookingSeriesService}, INT-93), damit beide dieselbe Öffnungszeit sehen.
 */
final class RoomOpeningHours {

    private RoomOpeningHours() {
    }

    /** Öffnungszeit von {@code room} an {@code day}; {@code null} = an diesem Tag geschlossen. */
    static OpeningHours on(OpeningHoursRepository openingHours, Room room, DayOfWeek day) {
        OpeningHours buildingHours = null;
        OpeningHours roomHours = null;
        for (OpeningHours hours : openingHours.findForBuildingAndRooms(room.getFloor().getBuilding().getId(),
                List.of(room.getId()))) {
            if (hours.getWeekday() == day) {
                if (hours.getRoom() == null) {
                    buildingHours = hours;
                } else {
                    roomHours = hours;
                }
            }
        }
        return roomHours != null ? roomHours : buildingHours;
    }
}
