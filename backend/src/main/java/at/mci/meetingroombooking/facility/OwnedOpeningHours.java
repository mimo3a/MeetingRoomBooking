package at.mci.meetingroombooking.facility;

import java.time.DayOfWeek;
import java.time.LocalTime;

/** Öffnungszeit mit der ID des Gebäudes bzw. Raums, zu dem sie gehört (Abfrage-Projektion). */
public record OwnedOpeningHours(Long ownerId, DayOfWeek weekday, LocalTime openTime, LocalTime closeTime) {

    OpeningHoursDto toDto() {
        return new OpeningHoursDto(weekday, openTime, closeTime);
    }
}
