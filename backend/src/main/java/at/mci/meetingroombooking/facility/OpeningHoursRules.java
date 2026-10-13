package at.mci.meetingroombooking.facility;

import at.mci.meetingroombooking.config.InvalidFieldException;
import java.time.DayOfWeek;
import java.util.Collection;
import java.util.Comparator;
import java.util.EnumSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

/** Prüfung und Gruppierung von Öffnungszeiten, gemeinsam für Gebäude und Räume. */
final class OpeningHoursRules {

    static final String FIELD = "openingHours";

    private OpeningHoursRules() {
    }

    /** Ende nach Beginn, höchstens ein Intervall pro Wochentag (laut Datenmodell). */
    static List<OpeningHoursDto> validate(List<OpeningHoursDto> hours) {
        if (hours == null) {
            return List.of();
        }
        Set<DayOfWeek> seen = EnumSet.noneOf(DayOfWeek.class);
        for (OpeningHoursDto entry : hours) {
            if (!entry.close().isAfter(entry.open())) {
                throw new InvalidFieldException(FIELD, "Ende muss nach dem Beginn liegen (" + entry.weekday() + ").");
            }
            if (!seen.add(entry.weekday())) {
                throw new InvalidFieldException(FIELD, "Pro Wochentag ist nur ein Eintrag erlaubt (" + entry.weekday() + ").");
            }
        }
        return hours;
    }

    static Map<Long, List<OpeningHoursDto>> byOwner(Collection<OwnedOpeningHours> rows) {
        return rows.stream()
                .sorted(Comparator.comparing(OwnedOpeningHours::weekday))
                .collect(Collectors.groupingBy(OwnedOpeningHours::ownerId, LinkedHashMap::new,
                        Collectors.mapping(OwnedOpeningHours::toDto, Collectors.toList())));
    }
}
