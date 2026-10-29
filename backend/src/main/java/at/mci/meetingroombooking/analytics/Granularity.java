package at.mci.meetingroombooking.analytics;

import at.mci.meetingroombooking.config.InvalidFieldException;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.temporal.TemporalAdjusters;
import java.util.Locale;

/** Zeiteinheit der Zeitreihe. Wochen beginnen am Montag (ISO), Monate am Ersten; Kalendertage in Europe/Vienna. */
public enum Granularity {
    DAY,
    WEEK,
    MONTH;

    /** Einheit für {@code date_trunc} in PostgreSQL. */
    String sqlUnit() {
        return name().toLowerCase(Locale.ROOT);
    }

    /** Erster Tag der Einheit, in der {@code day} liegt. */
    LocalDate startOf(LocalDate day) {
        return switch (this) {
            case DAY -> day;
            case WEEK -> day.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
            case MONTH -> day.withDayOfMonth(1);
        };
    }

    LocalDate next(LocalDate start) {
        return switch (this) {
            case DAY -> start.plusDays(1);
            case WEEK -> start.plusWeeks(1);
            case MONTH -> start.plusMonths(1);
        };
    }

    /** {@code day}, {@code week} oder {@code month}, Groß-/Kleinschreibung egal. */
    static Granularity parse(String value) {
        for (Granularity granularity : values()) {
            if (granularity.name().equalsIgnoreCase(value)) {
                return granularity;
            }
        }
        throw new InvalidFieldException("granularity", "granularity muss day, week oder month sein.");
    }
}
